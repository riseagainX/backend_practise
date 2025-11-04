
// not a good approach because connection will be created and close for every query and can not handle transaxtion( commit ,rollback)

// /services/orderService.js
const DB= require('../config/db'); // Using the new DB class
const db = new DB(); 
const AppError = require('../utils/AppError');
const { customRound } = require('../utils/helper');


async function getCartItemDetails({ givenUserId, givenCartItemIds, givenDisplayType }) {
    // This SQL query is the heart of our data fetching.
    // MODIFICATION: Re-added cashbackMonthlyBrand to support the earning points logic.
    const sql = `SELECT
        -- Using MAX() on every column not in the GROUP BY to guarantee a single row
        MAX(b.earn_point_ratio) AS brandEarnPointRatio, MAX(b.max_earn_point) AS brandMaxEarnPoint,
        ci.id AS cartItemId, MAX(ci.quantity) AS cartItemQty,
        MAX(ci.delivery_sender_name) AS cartDeliverySenderName, MAX(ci.delivery_name) AS cartDeliveryName,
        MAX(ci.delivery_email) AS cartDeliveryEmail, MAX(ci.delivery_phone) AS cartDeliveryPhone,
        MAX(ci.promocode_id) AS cartPromocodeId, MAX(ci.delivery_date) AS deliveryDate,
        MAX(ci.template_id) AS templateId, MAX(ci.gift) AS gift, MAX(b.id) AS brandId,
        MAX(p.id) AS productId, MAX(p.price) AS productPrice, MAX(p.name) AS productName,
        MAX(offer_brand.id) AS offerBrandId, MAX(offer_product.id) AS offerProductId,
        MAX(offer_product.price) AS offerProductPrice, MAX(FLOOR(ci.quantity / p_x_p.product_qty) * p_x_p.offer_product_qty) AS offerQty,
        MAX(pc.id) AS promocodeId, MAX(pc.user_max_usage) AS promocodeUserMaxUsage,
        MAX(pc.total_max_usage) AS promocodeTotalMaxUsage,
        (SELECT IFNULL(SUM(od.quantity), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.promocode_id = pc.id) AS promocodeUsedCount,
        MAX(pr.value) AS promotionValue, MAX(pr.offer_type) AS promotionOfferType,
        (SELECT IFNULL(SUM(od.quantity), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.promocode_id = pc.id AND o.user_id = ?) AS promocodeUserUsageCount,
        (SELECT IFNULL(SUM(od.cashback_points), 0) FROM order_details od INNER JOIN orders o ON o.id = od.order_id AND o.status != 'F' WHERE od.brand_id = b.id AND o.user_id = ?) AS cashbackMonthlyBrand,
        MAX(b.name) AS brandName, MAX(b.is_show) AS isShow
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
    const [rows] = await db.query(sql, [givenUserId, givenUserId, givenDisplayType, givenUserId, givenCartItemIds]);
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

    // NOTE: Transaction logic (beginTransaction, commit, rollback) has been removed
    // because the provided DB class creates a new connection for each query,
    // which does not support transactions. This is a high-risk pattern for
    // multi-step operations like order creation, as a failure mid-process
    // can lead to partial, corrupt data in the database.
    try {
        // --- Step 1: Initialization of Order-Level Variables ---
        let totalPoints = 0, totalAmount = 0, offerPoints = 0, totalUsePoints = 0;
        let totalEarningPoints = 0, productInfo = '';
        const pointsToInrRatio = 1;
        let totalPointsConvertedCash = givenPaybackPoints / pointsToInrRatio;  // simple given points

        // --- Step 2: Fetch and Validate Cart Data ---
        const cartItems = await getCartItemDetails({ givenUserId, givenCartItemIds, givenDisplayType });

        const requestedIds = givenCartItemIds.split(',');
        if (cartItems.length !== requestedIds.length) {
            throw new AppError('One or more items in your cart are invalid or out of stock. Please refresh your cart.', 400);
        }

        // --- Step 3: Create the Initial Order Record ---
        const [orderInsertResult] = await db.query(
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
        await db.query('UPDATE orders SET guid = ? WHERE id = ?', [orderGuid, orderId]);

        // --- Step 4: Loop Through Each Cart Item to Perform Calculations ---
        for (const item of cartItems) {
            if (!item.brandId || !item.productId) throw new AppError(`Product '${item.productName}' is out of stock.`, 400);
            productInfo += `${item.productName},`;

            let tempPromotionPoints = 0;
            if (item.promotionOfferType === 'DIS') {
                tempPromotionPoints = customRound((pointsToInrRatio * item.productPrice * item.cartItemQty * item.promotionValue) / 100);
            } else if (item.promotionOfferType === 'ABS') {
                tempPromotionPoints = pointsToInrRatio * item.promotionValue;
            }
            offerPoints += tempPromotionPoints;

            const lineItemAmount = (item.productPrice * item.cartItemQty) - (tempPromotionPoints / pointsToInrRatio);
            let lineItemCash = 0, lineItemPoints = 0;

            if (lineItemAmount >= totalPointsConvertedCash) {
                lineItemCash = lineItemAmount - totalPointsConvertedCash;
                lineItemPoints = totalPointsConvertedCash * pointsToInrRatio;
                totalPointsConvertedCash = 0;
            } else {
                lineItemCash = 0;
                lineItemPoints = lineItemAmount * pointsToInrRatio;
                totalPointsConvertedCash -= lineItemAmount;
            }
            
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
            totalEarningPoints += variableProductEarning;

            totalUsePoints += lineItemPoints;
            totalAmount += (item.productPrice * item.cartItemQty);
            totalPoints += ((item.productPrice * item.cartItemQty) * pointsToInrRatio);

            await db.query(
                `INSERT INTO order_details (order_id, order_guid, cart_item_id, brand_id, product_id, product_price, quantity, point_spent, cash_spent, cashback_points, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [orderId, orderGuid, item.cartItemId, item.brandId, item.productId, item.productPrice, item.cartItemQty, lineItemPoints, lineItemCash, variableProductEarning]
            );
        }

        // --- Step 5 & 6: Finalize Order and Create Transaction Records ---
        let payuAmount = (totalPoints - offerPoints - givenPaybackPoints) / pointsToInrRatio;
        if(payuAmount < 0){
            payuAmount = 0;
        }

        await db.query(
            'UPDATE orders SET total_points = ?, total_amount = ?, offer_points = ?, cash_spent = ?, payback_points_spent = ?, payback_points_earned = ? WHERE id = ?',
            [totalPoints, totalAmount, offerPoints, payuAmount, givenPaybackPoints, totalEarningPoints, orderId]
        );

        let paybackGuid = '';
        if (givenPaybackPoints > 0) {
            paybackGuid = `${orderGuid}P`;
            await db.query(
                `INSERT INTO transactions (user_id, guid, source, txn_type, amount, order_id, via, status, description, created) VALUES (?, ?, 'MAT', 'DB', ?, ?, 'ORDER', 'I', ?, NOW())`,
                [givenUserId, paybackGuid, givenPaybackPoints, orderId, 'Payment using payback points']
            );
        }
        
        let payuGuid = '';
        if (payuAmount > 0){
            payuGuid = `${orderGuid}-U`;
            await db.query(
                `INSERT INTO transactions (user_id, guid, source, txn_type, amount, order_id, via, status, description, created) VALUES (?, ?, 'SEAMLESSPG', 'DB', ?, ?, 'ORDER', 'I', ?, NOW())`,
                [givenUserId, payuGuid, payuAmount, orderId, 'Payment using payment gateway']
            );
        }

        // --- Step 7: Return the Final Result ---
        return {
            orderGuid,
            payuGuid,
            paybackGuid,
            totalAmount,
            redeemablePoints: totalUsePoints,
            payuAmount,
            productInfo: productInfo.slice(0, -1),
            paybackPointsEarned: totalEarningPoints
        };

    } catch (error) {
        console.error('An error occurred during order creation, cannot roll back.', error);
        throw error;
    }
};

module.exports = {
    createOrder
};

