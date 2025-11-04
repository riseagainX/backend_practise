 // Connection Pool Logic

// /config/db.js
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'delhi', //  Mettez votre mot de passe ici
    database: process.env.DB_NAME || 'seven_table',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()  // get a connection when needed .. if donte the realease connection
    .then(conn => {
        console.log('MySQL Connection Pool created successfully.');
        conn.release();
    })
    .catch(err => {
        console.error('Error creating MySQL Connection Pool:', err);
    });

module.exports = pool;













// const mysql = require("mysql2");
// const dotenv = require("dotenv");
// const { promisify } = require('util');
// dotenv.config();


// class DB {
//     /**
//      * Executes a single database query.
//      * WARNING: This creates a new connection for every query and does NOT support transactions.
//      * @param {string} queryStr The SQL query string.
//      * @param {Array} replacements The array of values to replace '?' placeholders.
//      * @returns {Promise<any>} The result of the query.
//      */
//     async query(queryStr, replacements = []) {
//         let connection; // Declare connection here to be accessible in finally
//         try {
//             const dbConfigs = {
//                 host: process.env.DB_HOST,
//                 user: process.env.DB_USER,
//                 password: process.env.DB_PASSWORD,
//                 database: process.env.DB_NAME,
//                 port: 3306,
//                 debug: false,
//                 multipleStatements: true,
//             };

//             connection = mysql.createConnection(dbConfigs);

//             // Using promisify to allow async/await on the callback-based query method.
//             const queryPromise = promisify(connection.query).bind(connection);
//             const result = await queryPromise(queryStr, replacements);

//             return result;
//         } catch (err) {
//             console.error("DB_QUERY_ERR", err);
//             throw err; // Re-throw the error to be handled by the service layer
//         } finally {
//             // Ensure the connection is always closed, even if there was an error.
//             if (connection) {
//                 connection.end();
//             }
//         }
//     }
// }