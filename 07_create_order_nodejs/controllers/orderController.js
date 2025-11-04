// /controllers/orderController.js
const orderService = require('../services/orderService');
const AppError = require('../utils/AppError');

const createOrder = async (req, res, next) => {
    try {

        const {
            userId,
            cartItemIds,
            paybackPoints,
            displayType,
            utmSource,
            pgMethod,
        } = req.body;

        // Basic validation
        if (!userId || !cartItemIds || paybackPoints == null) {
            return next(new AppError('userId, cartItemIds, and paybackPoints are required.', 400));
        }

        // Package the input for the service layer
        const orderInput = {
            givenUserId: userId,
            givenCartItemIds: cartItemIds,
            givenPaybackPoints: paybackPoints,
            givenDisplayType: displayType || 'WEBSITE',
            givenUtmSource: utmSource || 'WEBSITE',
            givenIpAddress: req.ip,
            givenPgMethod:pgMethod
        };

        const result = await orderService.createOrder(orderInput);

        res.status(201).json({
            status: 'success',
            message: 'Order created successfully!',
            data: result
        });
    } catch (error) {
        // Pass the error to the global error handler
        // programming errorr (bugs)
        next(error);
    }
};

module.exports = {
    createOrder
};