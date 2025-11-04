const DB = require("./db");
const db=new DB();
async function insertOtp(user_id, otp, expiresAt) {
  const query = `
    INSERT INTO otp_verification (user_id, otp, expires_at, last_sent)
    VALUES (?, ?, ?, NOW())
  `;
  const result = await db.query(query, [user_id, otp, expiresAt]);
  return result;
}

async function verifyOtp(user_id) {
  const query = `
    SELECT * FROM otp_verification
    WHERE user_id = ? AND used = 0
    ORDER BY created_at DESC
    LIMIT 1
  `;
  const rows = await db.query(query, [user_id]);
  return rows;
}

async function getLatestOtp(userId) {
  const query = `
    SELECT * FROM otp_verification
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 1
  `;
  const rows = await db.query(query, [userId]);
  return rows;
}

async function countOtpsLastHour(user_id) {
  const query = `
    SELECT COUNT(*) AS otp_count
    FROM otp_verification
    WHERE user_id = ? AND last_sent > (NOW() - INTERVAL 1 HOUR)
  `;
  const rows = await db.query(query, [user_id]);
  return rows;
}

async function deleteOtp(otpId) {
  const query = `DELETE FROM otp_verification WHERE id = ?`;
  const result = await db.query(query, [otpId]);
  return result;
}

async function markOtpUsed(otpId) {
  const query = `
    UPDATE otp_verification
    SET used = 1
    WHERE id = ?
  `;
  const result = await db.query(query, [otpId]);
  return result;
}

module.exports = {
  insertOtp,
  verifyOtp,
  deleteOtp,
  markOtpUsed,
  getLatestOtp,
  countOtpsLastHour,
};
