const DB=require("./db");
const db= new DB();


async function findByEmail(email) {
  const rows = await db.query("SELECT * FROM users WHERE email = ?", [email]);
  return rows; 
}


async function findById(id) {
  const rows = await db.query("SELECT * FROM users WHERE id = ?", [id]);
  return rows[0] || null;
}


async function createUser(fullName, email, hash, phoneNo, active, ip, created_at) {
  const result = await db.query(
    `INSERT INTO users (fullName, email, phoneNo, password, active, ip_address, created_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [fullName, email, phoneNo, hash, active, ip, created_at]
  );
  return result 
}


async function setActive(userId) {
  await db.query("UPDATE users SET active = 1 WHERE id = ?", [userId]);
  return true;
}


async function lastLogin(userId, lastLoginTime, ip) {
  await db.query(
    "UPDATE users SET last_login = ?, ip_address = ? WHERE id = ?",
    [lastLoginTime, ip, userId]
  );
  return true;
}

module.exports = { findByEmail, findById, createUser, setActive, lastLogin };
