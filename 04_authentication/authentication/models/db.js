const mysql = require('mysql2');

const dotenv = require("dotenv");
// const { promisify } = require('util');
dotenv.config();




const connection= mysql.createConnection(
    {
        host:process.env.DB_HOST,
        user:process.env.DB_USER,
        password:process.env.DB_PASSWORD,
        database:process.env.DB_NAME
    }
)

module.exports=connection;


// class DB {
//     async query(queryStr,replacements =[]) {
// try {
//   const dbConfigs = {

//     host: process.env.host,

//     port: 3306,

//     user: "root",

//     password: process.env.DB_PASSWORD,

//     database: process.env.DB_NAME,

//     debug: false,

//     multipleStatements: true,

//     connectTimeout: 10000,

//     acquireTimeout: 10008,
//   };

//   var connection = mysql.createConnection(dbConfigs);

//   // TO Log the query for debugging, uncomment the code block below

// //   replacements.forEach((el) => {
// //     queryStr = queryStr.replace("?", `'$(el)'`);
// //   });

// //   console.log(queryStr);

//   // console.log(queryStr);

//   const result = await promisify(connection.query).call(
//     connection,
//     queryStr,
//     replacements
//   );

//   return result;
// } catch (err) {
//   console.log("DB_QUERY_ERR", err);
//   throw err;
// } finally {
//   connection.end();
// }
//     }
// };


// module.exports= DB;



