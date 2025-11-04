const db=require("./db");

function insertOtp(user_id,otp,expiresAt,callback)
{
 const query = 'INSERT INTO otp_verification (user_id, otp, expires_at,last_sent) VALUES (?, ?, ?, NOW())';
  db.query(query, [user_id, otp, expiresAt],callback); 
}

function verifyOtp(user_id,callback)
{
    const query = ' SELECT * FROM otp_verification SELECT * FROM otp_verification WHERE user_id = ? AND used = 0 ORDER BY created_at DESC LIMIT 1';
    db.query(query,[user_id],callback);
}
function getLatestOtp(userId, callback) {
  const query = `
    SELECT * FROM otp_verification WHERE user_id = ? ORDER BY created_at DESC LIMIT 1
  `;
  db.query(query, [userId], callback);
}

function countOtpsLastHour(user_id,callback)
{
  const query=`select count(*) as otp_count from otp_verification where user_id= ? AND last_sent > (NOw()- INTERVAL 1 HOUR)`;
  db.query(query,[user_id],callback);
}

function countOtpsLastMinute(user_id,callback)
{
  const query=`select count(*) as otp_count from otp_verification where user_id = ? AND last_sent > (NOW()- INTERVAL 1 MINUTE)`;
  db.query(query,[user_id],callback);
}

function deleteOtp(otpId,callback)
{
    console.log("o inside delete otp module ______++++",otpId);
    const query= 'DELETE  From otp_verification WHERE id=?'
    db.query(query,[otpId],callback);
}
function markOtpUsed(otpId, callback) {
  const sql = `
    UPDATE otp_verification
    SET used = 1
    WHERE id = ?
  `;
  db.query(sql, [otpId], callback);
}
module.exports={
    insertOtp,verifyOtp,deleteOtp,  markOtpUsed,getLatestOtp,countOtpsLastHour,countOtpsLastMinute
}