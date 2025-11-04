// /services/orderService.js
// const pool = require('../config/db');

const AppError = require('../utils/AppError');
const { customRound } = require('../utils/helper');
const pool = require('../config/db');
/**
 * Fetches all necessary details for the cart items specified in the request.
 * It aggregates the data to ensure one row per cart item, even with complex joins.
 */
async function getCartItemDetails(connection, { givenUserId, givenCartItemIds, givenDisplayType }) {
    // This SQL query is the heart of our data fetching. It joins multiple tables
    // (cart_items, products, brands, promotions, etc.) to gather all information
    // needed to process an order in a single database call.
    const sql = `SELECT
        -- Using MAX() on every column not in the GROUP BY to guarantee a single row
        MAX(b.earn_point_ratio) AS brandEarnPointRatio,
        MAX(b.max_earn_point) AS brandMaxEarnPoint,
        ci.id AS cartItemId, -- This is our grouping key
        MAX(ci.quantity) AS cartItemQty,
        MAX(ci.delivery_sender_name) AS cartDeliverySenderName,
        MAX(ci.delivery_name) AS cartDeliveryName,
        MAX(ci.delivery_email) AS cartDeliveryEmail,
        MAX(ci.delivery_phone) AS cartDeliveryPhone,
        MAX(ci.promocode_id) AS cartPromocodeId,
        MAX(ci.delivery_date) AS deliveryDate,
        MAX(ci.template_id) AS templateId,
        MAX(ci.gift) AS gift,
        MAX(b.id) AS brandId,
        MAX(p.id) AS productId,
        MAX(p.price) AS productPrice,
        MAX(p.name) AS productName,
        MAX(offer_brand.id) AS offerBrandId,
        MAX(offer_product.id) AS offerProductId,
        MAX(offer_product.price) AS offerProductPrice,
        MAX(FLOOR(ci.quantity / p_x_p.product_qty) * p_x_p.offer_product_qty) AS offerQty,
        MAX(pc.id) AS promocodeId,
        MAX(pc.user_max_usage) AS promocodeUserMaxUsage,
        MAX(pc.total_max_usage) AS promocodeTotalMaxUsage,
        -- Subqueries are already aggregated (SUM), so they are fine
        (SELECT IFNULL(SUM(od.quantity), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.promocode_id = pc.id) AS promocodeUsedCount,
        MAX(pr.value) AS promotionValue,
        MAX(pr.offer_type) AS promotionOfferType,
        (SELECT IFNULL(SUM(od.quantity), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.promocode_id = pc.id AND o.user_id = ?) AS promocodeUserUsageCount,
        MAX(b.name) AS brandName,
        MAX(b.is_show) AS isShow
    FROM cart_items ci
    INNER JOIN products p ON (p.status = 'A' AND p.expiry_date >= CURDATE() AND p.available_qty > 0 AND p.id = ci.product_id AND p.display_type IN ('ALL', ?))
    LEFT JOIN brands b ON (b.id = p.brand_id AND b.status = 'A' AND b.display_type IN ('ALL', ?))
    LEFT JOIN promocodes pc ON pc.id = ci.promocode_id AND pc.status = 'VALID' AND pc.start_date <= CURDATE() AND pc.expiry_date >= CURDATE() 
    LEFT JOIN promotions pr ON pr.id = pc.promotion_id AND pr.status = 'A'
    LEFT JOIN promotion_x_products p_x_p ON p_x_p.promotion_id = pr.id AND p_x_p.product_id = ci.product_id AND p_x_p.status = 'A'
    LEFT JOIN products offer_product ON offer_product.id = p_x_p.offer_product_id AND offer_product.status = 'A'
    LEFT JOIN brands offer_brand ON offer_brand.id = offer_product.brand_id AND offer_brand.status = 'A'
    WHERE ci.user_id = ? AND find_in_set(ci.id, ?) > 0
    -- We must group by the primary entity to collapse all rows into one.
    GROUP BY ci.id;`;
    const [rows] = await connection.query(sql, [givenUserId, givenDisplayType, givenDisplayType, givenUserId, givenCartItemIds]);
    return rows;
}

const createOrder = async (orderInput) => {
    // Destructure the input object to get individual variables for the order.
    const {
        givenUserId,
        givenCartItemIds,
        givenPaybackPoints,
        givenDisplayType,
        givenUtmSource,
        givenIpAddress
    } = orderInput;

    // Get a connection from the pool to ensure all operations happen on the same connection.
    const connection = await pool.getConnection();
    // Start a database transaction. All queries must succeed, or none will be saved.
    await connection.beginTransaction();

    try {
        // --- Step 1: Initialization of Order-Level Variables ---

        // The order's total value in points, based on the product price (before any discounts).
        let totalPoints = 0;
        // The order's total value in currency (e.g., INR), based on the product price.
        let totalAmount = 0;
        // The total value of all promotional discounts, represented in points.
        let offerPoints = 0;
        // The total number of points from the user's balance that will be spent on this order.
        let totalUsePoints = 0;

        // The total number of new points the user will earn from this order's cash payments.
        let totalEarningPoints = 0;
        // A comma-separated string of product names, used for the final response.
        let productInfo = '';

        // A flag to identify if a special "points-only" promotion is part of the order.
        let isAnyPromocode = 'N';
        // The conversion rate for points to currency (e.g., 1 point = 1 INR).
        const pointsToInrRatio = 1;
        // The user's available points balance, converted to its currency equivalent. This is a running total that decreases as items are processed.
        let totalPointsConvertedCash = givenPaybackPoints / pointsToInrRatio;  // simple given points 

        // --- Step 2: Fetch and Validate Cart Data ---
        const cartItems = await getCartItemDetails(connection, { givenUserId, givenCartItemIds, givenDisplayType });

        if (cartItems.length === 0) {
            throw new AppError('No valid items found in the cart.', 404);
        }

        // --- Step 3: Create the Initial Order Record ---
        // Insert a new row into the `orders` table with an 'I' (Initialized) status.
        const [orderInsertResult] = await connection.query(
            `INSERT INTO orders (
                display_type, user_id, status, created, ip_address, 
                points_to_inr_ratio, inr_to_points_ratio, total_points, 
                total_amount, cash_spent, offer_points, payback_points_spent,
                payback_points_earned, extra_payback_points_earned, total_cashback
            ) VALUES (?, ?, 'I', NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [givenUtmSource, givenUserId, givenIpAddress, pointsToInrRatio, 1, 0, 0, 0, 0, 0, 0, 0, 0]
        );

        // The database-generated primary key for the new order.
        const orderId = orderInsertResult.insertId;
        // A unique, user-friendly ID for the order, constructed using timestamp and IDs.
        const orderGuid = `MAT${Date.now()}${givenUserId}${orderId}`;
        // Update the new order row with its generated GUID.
        await connection.query('UPDATE orders SET guid = ? WHERE id = ?', [orderGuid, orderId]);

        // --- Step 4: Loop Through Each Cart Item to Perform Calculations ---
        for (const item of cartItems) {
            // -- Validation --
            if (!item.brandId || !item.productId) throw new AppError(`Product '${item.productName}' is out of stock.`, 400);
            
            productInfo += `${item.productName},`;


            console.log("Item ->// ✅✅",item);
            // -- Line Item Calculation Variables --
            // The promotional discount value in points for this specific line item.
            let tempPromotionPoints = 0;
            if (item.promotionOfferType === 'DIS') {   // this part of code will not executed for cart item id =1415 (because all the prmotion field of that table are NULL )
                tempPromotionPoints = customRound((pointsToInrRatio * item.productPrice * item.cartItemQty * item.promotionValue) / 100);
            } else if (item.promotionOfferType === 'ABS') {
                tempPromotionPoints = pointsToInrRatio * item.promotionValue;
            }
            // Add the current item's discount to the order's total discount.
            offerPoints += tempPromotionPoints;   

            // The final cost of this line item after the promotional discount has been applied.
            const lineItemAmount = (item.productPrice * item.cartItemQty) - (tempPromotionPoints / pointsToInrRatio);
            // The portion of the `lineItemAmount` that will be paid with cash.(FOR PARTICULAR PRODUCT)
            let lineItemCash = 0;
            // The portion of the `lineItemAmount` that will be paid with the user's points. (FOR PARTICULAT PRODUCT)
            let lineItemPoints = 0;

            // -- Payment Logic --
            if (item.isShow === 'U') { 
                isAnyPromocode = 'Y';
                lineItemCash = 0;
                lineItemPoints = lineItemAmount * pointsToInrRatio;
                totalPointsConvertedCash -= lineItemAmount;

                if (totalPointsConvertedCash < 0) {
                    throw new AppError('Insufficient points to purchase a points-only item.', 400);
                }
            } else {
                if (lineItemAmount >= totalPointsConvertedCash) {
                    lineItemCash = lineItemAmount - totalPointsConvertedCash;
                    lineItemPoints = totalPointsConvertedCash * pointsToInrRatio;
                    totalPointsConvertedCash = 0;
                } else {
                    lineItemCash = 0;
                    lineItemPoints = lineItemAmount * pointsToInrRatio;
                    totalPointsConvertedCash -= lineItemAmount;  // MAINTAIN POINT BALANCE FOR NEXT PRODUCTS
                }
            }
            
            // --- Earning Points Logic ---
            // The new points earned specifically from the cash portion of this line item.
            let variableProductEarning = 0;
            if (lineItemCash > 0 && item.brandEarnPointRatio > 0) {
                variableProductEarning = lineItemCash * item.brandEarnPointRatio;
                if (item.brandMaxEarnPoint > 0) {
                    const totalMonthlyEarning = variableProductEarning + item.cashbackMonthlyBrand;
                    if (totalMonthlyEarning > item.brandMaxEarnPoint) {
                        const cappedEarning = item.brandMaxEarnPoint - item.cashbackMonthlyBrand;
                        variableProductEarning = cappedEarning > 0 ? cappedEarning : 0;
                    }
                }
            }
            // Add the points earned from this item to the order's total earned points.
            totalEarningPoints += variableProductEarning;

            // -- Update Grand Totals for the Order --
            totalUsePoints += lineItemPoints;
            totalAmount += (item.productPrice * item.cartItemQty);
            totalPoints += ((item.productPrice * item.cartItemQty) * pointsToInrRatio);

            // -- Insert a detailed record for this specific item into `order_details` --
            await connection.query(
                `INSERT INTO order_details (order_id, order_guid, cart_item_id, brand_id, product_id, product_price, quantity, point_spent, cash_spent, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [orderId, orderGuid, item.cartItemId, item.brandId, item.productId, item.productPrice, item.cartItemQty, lineItemPoints, lineItemCash]
            );
        }

        // --- Step 5 & 6: Finalize Order and Create Transaction Records ---
        // The final cash amount that needs to be charged to the payment gateway.
        let payuAmount = (totalPoints - offerPoints - givenPaybackPoints) / pointsToInrRatio; //cash spent
        if(payuAmount < 0){
            payuAmount = 0;
        }

        // Update the main order record with the final calculated totals.
        await connection.query(
            'UPDATE orders SET total_points = ?, total_amount = ?, offer_points = ?, cash_spent = ?, payback_points_spent = ? WHERE id = ?',
            [totalPoints, totalAmount, offerPoints, payuAmount, givenPaybackPoints, orderId]
        );

        // If points were spent, create a transaction record for the deduction.
        if (givenPaybackPoints > 0) {
            const paybackGuid = `${orderGuid}P`;
            await connection.query(
                `INSERT INTO transactions (user_id, guid, source, txn_type, amount, order_id, via, status, description, created) VALUES (?, ?, 'MAT', 'DB', ?, ?, 'ORDER', 'I', ?, NOW())`,
                [givenUserId, paybackGuid, givenPaybackPoints, orderId, 'Payment using payback points']
            );
        }

        
        // If cash needs to be paid, create a transaction record for the payment gateway.
        if (payuAmount > 0){
            const payuGuid = `${orderGuid}-U`;
            await connection.query(
                `INSERT INTO transactions (user_id, guid, source, txn_type, amount, order_id, via, status, description, created) VALUES (?, ?, 'SEAMLESSPG', 'DB', ?, ?, 'ORDER', 'I', ?, NOW())`,
                [givenUserId, payuGuid, payuAmount, orderId, 'Payment using payment gateway']
            );
        }

        // If all queries were successful, commit the transaction to save the changes.
        await connection.commit();

        
        // --- Step 7: Return the Final Result ---
        return {
            orderGuid,
            payuAmount,
            totalAmount,
            redeemablePoints: totalUsePoints , //givenPaybackPoints, changed it bcoz redeemable point shouble be usePoints not given points
            productInfo: productInfo.slice(0, -1),
            paybackPointsEarned: 0 // Placeholder - full earning logic is now implemented above.
        };

    } catch (error) {
        // If any error occurred, roll back the transaction to undo all changes.
        await connection.rollback();
        console.error('Transaction rolled back due to error:', error);
        // Re-throw the error so it can be caught by the global error handler.
        throw error;
    } finally {
        // Always release the database connection back to the pool, whether it succeeded or failed.
        connection.release();
    }
};

module.exports = {
    createOrder
};

