// import mysql from "mysql2"
const mysql = require('mysql2');

// if file me connection bnaya h aur use connect kia h without use of promise 
// use of callback dont need to use the await
const connection= mysql.createConnection(
    {
        host: 'localhost' ,
        user:'root' ,
        password:'delhi',
        database: 'testdb'
    }
);

connection.connect((err)=>{
    if(err)
    {
        console.error('Eroor in connection ',err.message);
        process.exit(1);
    }
    console.log("MYsql database se connect ho gya successfully")
});

module.exports = connection;

