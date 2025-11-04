// app.js
const express = require('express');
const orderRoutes = require('./routes/orderRoutes');
const AppError = require('./utils/AppError');

// Initialize Express app
const app = express();
const port = process.env.PORT  || 5000;

// Middleware
app.use(express.json()); // To parse JSON request bodies

// Routes
app.use('/api/orders', orderRoutes);

// Global Error Handling Middleware
// (err, req, res, next), Express will automatically recognize it as an error-handling middleware.

 // The presence of that first err argument is the key. Express knows not to run this function during the normal request-response cycle. It will only run this function when an error has occurred somewhere else in the application.
app.use((err, req, res, next) => {   // middleware fuction have req,res,next ,err parameter
    err.statusCode = err.statusCode || 500;
    err.status = err.status || 'error';

    if (err.isOperational) {
        // Operational, trusted error: send message to client
        res.status(err.statusCode).json({
            status: err.status,
            error: err.message
        });
    } else {
        // Programming or other unknown error: don't leak error details
        console.error('ERROR 💥', err);
        res.status(500).json({
            status: 'error',
            error: 'An unexpected error occurred. Please try again later.'
        });
    }
});

// Start the server
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});