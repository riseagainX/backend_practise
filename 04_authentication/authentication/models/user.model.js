const connection=require("./db");


function createUser(fullName, email,hashedPassword,phoneNo,active,ip_address,created_at,callback)
{
    const sql="insert into users(fullName, email,password,phoneNo,active,ip_address) values (?,?,?,?,?,?)";

    connection.query(sql,[fullName,email,hashedPassword,phoneNo,active,ip_address,created_at],callback);
}
function findByEmail(email,callback)
{
    const sql="select *from users where email=?"
    connection.query(sql,[email],callback);
}

function findById(id,callback)
{
    const sql="select *from users where id=?"
    connection.query(sql,[id],callback);
}

function setActive(userId, callback) {
    const query = `UPDATE users SET active = 1 WHERE id = ?`;
    connection.query(query, [userId], callback);
}


function lastLogin(user_id,last_login,ip_address, callback)
{
  const query= `update users set last_login= ?, ip_address = ? where id=?`;
connection.query(query,[last_login,ip_address,user_id],callback)
}


function deleteUserByEmail(email, callback) {
  const query = "DELETE FROM users WHERE email = ?";
  connection.query(query, [email], callback);
}

function markUserBlock(userId, callback) {
  const query = "UPDATE users SET block_user = 1, block_time = NOW() WHERE id = ?";
  connection.query(query, [userId], callback);
}


module.exports={
    findByEmail,findById,createUser,lastLogin,setActive,deleteUserByEmail,markUserBlock
};