// /services/orderService.js
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { customRound } = require('../utils/helper');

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
        (SELECT IFNULL(SUM(od.cashback_points), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.brand_id = b.id AND o.user_id = ?) AS cashbackMonthlyBrand,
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
   
    GROUP BY ci.id;`;

       // The parameters array must have exactly 6 values to match the 6 placeholders.
    const params = [
        givenUserId,        // For promocodeUserUsageCount subquery
        givenUserId,        // For cashbackMonthlyBrand subquery
        givenDisplayType,   // For products join
        givenDisplayType,   // For brands join
        givenUserId,        // For WHERE ci.user_id
        givenCartItemIds    // For WHERE find_in_set
    ];
    const [rows] = await connection.query(sql, params);
    // const [rows] = await connection.query(sql, [givenUserId, givenUserId, givenDisplayType,givenDisplayType, givenUserId, givenCartItemIds]);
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
        givenIpAddress,
        givenPgMethod // ADDED: The payment method type (e.g., 'CC', 'UPI')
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
        // The conversion rate for points to currency (e.g., 1 point = 1 INR).
        const pointsToInrRatio = 1;
        // The user's available points balance, converted to its currency equivalent. This is a running total that decreases as items are processed.
        let totalPointsConvertedCash = givenPaybackPoints / pointsToInrRatio;  // simple given points

        // --- NEW: Step 1.5: Validate Payment Method ---
        let paymentMethodDiscount = 0;

        if (givenPgMethod) {
            const [paymentMethods] = await connection.query(
                `SELECT * FROM payment_methods WHERE payment_method_type = ? AND status = 'A' AND (from_date IS NULL OR from_date <= NOW()) AND (to_date IS NULL OR to_date >= NOW()) LIMIT 1`,
                [givenPgMethod]
            );

            console.log("Payment Method - Row> 🔁 ",paymentMethods);
            if (paymentMethods.length === 0) {
                throw new AppError('The selected payment method is currently unavailable.', 400);
            }
            paymentMethodDiscount = paymentMethods[0].default_discount;
        }

        // --- Step 2: Fetch and Validate Cart Data ---
        const cartItems = await getCartItemDetails(connection, { givenUserId, givenCartItemIds, givenDisplayType });
        const requestedIds = givenCartItemIds.split(',');
        if (cartItems.length !== requestedIds.length) {
            throw new AppError('One or more items in your cart are invalid or out of stock. Please refresh your cart.', 400);
        }

        // --- Step 3: Create the Initial Order Record ---
       const [orderInsertResult] = await connection.query(
            `INSERT INTO orders (
                display_type, user_id, status, created, ip_address, 
                points_to_inr_ratio, inr_to_points_ratio, total_points, 
                total_amount, cash_spent, offer_points, payback_points_spent,
                payback_points_earned, extra_payback_points_earned, total_cashback
            ) VALUES (?, ?, 'I', NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [givenUtmSource, givenUserId, givenIpAddress, pointsToInrRatio, 1, 0, 0, 0, 0, 0, 0, 0, 0]
        );
        const orderId = orderInsertResult.insertId;
        const orderGuid = `MAT${Date.now()}${givenUserId}${orderId}`;
        await connection.query('UPDATE orders SET guid = ? WHERE id = ?', [orderGuid, orderId]);

        // --- Step 4: Loop Through Each Cart Item to Perform Calculations ---
        for (const item of cartItems) {
            if (!item.brandId || !item.productId) throw new AppError(`Product '${item.productName}' is out of stock.`, 400);
            productInfo += `${item.productName},`;
            

            if (item.promocodeId) {
                // Check Global Usage Limit
                if (item.promocodeTotalMaxUsage !== null && (item.promocodeUsedCount + item.cartItemQty) > item.promocodeTotalMaxUsage) {
                    const remaining = item.promocodeTotalMaxUsage - item.promocodeUsedCount;
                    if (remaining > 0) {
                        throw new AppError(`Promotion limit reached for ${item.productName}. Only ${remaining} remaining.`, 400);
                    } else {
                        throw new AppError(`The promotion for ${item.productName} is no longer available.`, 400);
                    }
                }
                // Check Per-User Usage Limit
                if (item.promocodeUserMaxUsage !== null && (item.promocodeUserUsageCount + item.cartItemQty) > item.promocodeUserMaxUsage) {
                    throw new AppError(`You have exceeded your usage limit for the promotion on ${item.productName}.`, 400);
                }
            }
            
            // discount on promotion 
            let tempPromotionPoints = 0;
            if (item.promotionOfferType === 'DIS') {
                tempPromotionPoints = customRound((pointsToInrRatio * item.productPrice * item.cartItemQty * item.promotionValue) / 100);
            } else if (item.promotionOfferType === 'ABS') {
                tempPromotionPoints = pointsToInrRatio * item.promotionValue;
            }
            offerPoints += tempPromotionPoints; // calculate total offer points so far for all cart items (order detail table)

            const lineItemAmount = (item.productPrice * item.cartItemQty) - (tempPromotionPoints / pointsToInrRatio); // amount after promotion for current product 
            let lineItemCash = 0;
            let lineItemPoints = 0;
            
            if (lineItemAmount >= totalPointsConvertedCash) {
                lineItemCash = lineItemAmount - totalPointsConvertedCash;
                lineItemPoints = totalPointsConvertedCash * pointsToInrRatio;
                totalPointsConvertedCash = 0;
            } else {
                lineItemCash = 0;
                lineItemPoints = lineItemAmount * pointsToInrRatio;
                totalPointsConvertedCash -= lineItemAmount;
            }
            
            // earning through some set of rules ( like spend 100 get 10 points)
            let variableProductEarning = 0;
            if (lineItemCash > 0 && item.brandEarnPointRatio > 0) {  // we have brandEarrPoin ratio (from brand table - 0.03 - means 3 percent  of total amount ) 
                variableProductEarning = lineItemCash * item.brandEarnPointRatio;
                console.log("item.brandEarnPointRatio--> 😶‍🌫️😶‍🌫️😶‍🌫️😶‍🌫️",item.brandEarnPointRatio);
            
                if (item.brandMaxEarnPoint > 0) { // this will not run (bcoz our  table contain NULl value , no montht limiit)
                    const totalMonthlyEarning = variableProductEarning + item.cashbackMonthlyBrand;
                    // console.log("totalMonthlyEarning - > 💕💕", totalMonthlyEarning);
                    if (totalMonthlyEarning > item.brandMaxEarnPoint) {
                        const cappedEarning = item.brandMaxEarnPoint - item.cashbackMonthlyBrand;
                        variableProductEarning = cappedEarning > 0 ? cappedEarning : 0;
                    }
                }

            }
            totalEarningPoints += variableProductEarning;  // example per product earn 3 per of cash

            totalUsePoints += lineItemPoints;
            totalAmount += (item.productPrice * item.cartItemQty);
            totalPoints += ((item.productPrice * item.cartItemQty) * pointsToInrRatio);
            
            await connection.query(
                `INSERT INTO order_details (order_id, order_guid, cart_item_id, brand_id, product_id, product_price, quantity, point_spent, cash_spent, cashback_points, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [orderId, orderGuid, item.cartItemId, item.brandId, item.productId, item.productPrice, item.cartItemQty, lineItemPoints, lineItemCash, variableProductEarning]
            );
        }

        // For loop ENd here

        // --- Step 5 & 6: Finalize Order and Create Transaction Records ---

        // The final cash amount before applying the payment gateway discount.
     // BUG FIX: The cash amount must be calculated based on the points that were ACTUALLY used (`totalUsePoints`)...
const initialCashAmount = totalAmount - (offerPoints / pointsToInrRatio) - (totalUsePoints / pointsToInrRatio);

        console.log("Inital cash amount After Applying Promotion and given Points",initialCashAmount);

        console.log("Payment MEthod DIscount ✅✅✅✅✅",paymentMethodDiscount);
        
        // ADDED: Calculate the payment gateway discount amount.
        const pgDiscountAmount = (initialCashAmount * paymentMethodDiscount) / 100;
        console.log("PG discount amoutn ✅✅",pgDiscountAmount);
        
        // ADDED: Apply the discount to get the final cash amount.
        let payuAmount = initialCashAmount - pgDiscountAmount;

        // let payuAmount = (totalPoints - offerPoints - givenPaybackPoints) / pointsToInrRatio; //cash spent
        if(payuAmount < 0){
            payuAmount = 0;
        }


        // Update the main order record with the final calculated totals.
        await connection.query(
            'UPDATE orders SET total_points = ?, total_amount = ?, offer_points = ?, cash_spent = ?, payback_points_spent = ?, payback_points_earned = ? WHERE id = ?',
            [totalPoints, totalAmount, offerPoints, payuAmount, totalUsePoints, totalEarningPoints, orderId]
        );

        let paybackGuid = '';
        if (givenPaybackPoints > 0) {
            paybackGuid = `${orderGuid}P`;
            await connection.query(
                `INSERT INTO transactions (user_id, guid, source, txn_type, amount, order_id, via, status, description, created) VALUES (?, ?, 'MAT', 'DB', ?, ?, 'ORDER', 'I', ?, NOW())`,
                [givenUserId, paybackGuid, totalUsePoints, orderId, 'Payment using payback points']
            );
        }

        let payuGuid = '';
        if (payuAmount > 0){
            payuGuid = `${orderGuid}-U`;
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
            payuAmount, // payuAmount = totalAmount - total use point  - promotin discoutn - pgdiscount;
            totalAmount, // sticker price 
            redeemablePoints: totalUsePoints , //givenPaybackPoints, changed it bcoz redeemable point shouble be usePoints not given points
            productInfo: productInfo.slice(0, -1),
            paybackPointsEarned: totalEarningPoints, // earned on spend on cash , 3 percent rule in this case 
            pgDiscountAmount: pgDiscountAmount // pg discount apply on the cash after substtact offer point and given payback point - > it is that amount that have a promotion discount and given points.. For Pg - CC, DB, we have 2 percent discount on cash > 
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

