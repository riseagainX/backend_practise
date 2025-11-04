// const mysql = require("mysql2/promise");
// const dotenv = require("dotenv");
// dotenv.config();

// class DB {
//   constructor() {
//     this.pool = mysql.createPool({
//       host: process.env.DB_HOST || "localhost",
//       port: process.env.DB_PORT || 3306,
//       user: process.env.DB_USER || "root",
//       password: process.env.DB_PASSWORD || "",
//       database: process.env.DB_NAME,
//       waitForConnections: true,
//       connectionLimit: 10,
//       queueLimit: 0,
//     });
//   }

//   async query(queryStr, replacements = []) {
//     let connection;
//     try {
//       connection = await this.pool.getConnection();
//       const [rows] = await connection.execute(queryStr, replacements);
//       return rows;
//     } catch (err) {
//       console.error("DB_QUERY_ERR:", err);
//       throw err;
//     } finally {
//       if (connection) connection.release();
//     }
//   }
// }

// module.exports = new DB();







const mysql = require("mysql2");
const dotenv = require("dotenv");
const { promisify } = require('util');
dotenv.config();

// const connection= mysql.createConnection(
//     {
//         host:process.env.DB_HOST,
//         user:process.env.DB_USER,
//         password:process.env.DB_PASSWORD,
//         database:process.env.DB_NAME
//     }
// )

// module.exports=connection;
class DB {
    async query(queryStr,replacements =[]) {
try {
  const dbConfigs = {

    host: process.env.host,

    port: 3306,

    user: "root",

    password: process.env.DB_PASSWORD,

    database: process.env.DB_NAME,

    debug: false,

    multipleStatements: true,

  
  };

  var connection = mysql.createConnection(dbConfigs);

  // TO Log the query for debugging, uncomment the code block below

//   replacements.forEach((el) => {
//     queryStr = queryStr.replace("?", `'$(el)'`);
//   });

//   console.log(queryStr);

  // console.log(queryStr);

  const result = await promisify(connection.query).call(
    connection,
    queryStr,
    replacements
  );

  return result;
} catch (err) {
  console.log("DB_QUERY_ERR", err);
  throw err;
} finally {
  connection.end();
}
    }
};


module.exports= DB;




// const DB = require('../models/db.js');
// const db = new DB();

// async function name() {
//   const data= await db.query("select * from users;")
//   console.log("dataaa",data)
// }
