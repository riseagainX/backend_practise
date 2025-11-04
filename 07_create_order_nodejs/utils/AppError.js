// /utils/AppError.js
class AppError extends Error {

    constructor(message, statusCode) {
        super(message);   //   make a error object // super is use to call the constuctor of parent class (Error) and it passing the message to it , ensure that meesage propertry is correctly set to error class.
        this.statusCode = statusCode;
        this.isOperational = true;

        Error.captureStackTrace(this, this.constructor);
    }
}

module.exports = AppError;