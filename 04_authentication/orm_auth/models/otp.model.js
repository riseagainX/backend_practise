const OtpVerification = require('../tables/otp.model.table');

async function insertOtp(user_id, otp, expiresAt) {
  return await OtpVerification.create({ user_id, otp, expires_at: expiresAt });
}

async function verifyOtp(user_id) {
  
  return await OtpVerification.findOne({
    where: { user_id, used: false },
    order: [['created_at', 'DESC']]
  });
}


async function getLatestOtp(user_id) {
  return await OtpVerification.findOne({
    where: { user_id },
    order: [['created_at', 'DESC']]
  });
}

// async function countOtpsLastHour(user_id) {
//   const { count } = await OtpVerification.findAndCountAll({
//     where: sequelize.where(
//       sequelize.literal('user_id = ? AND last_sent > NOW() - INTERVAL 1 HOUR'),
//       user_id
//     )
//   });
//   return count;
// }

const { Op } = require("sequelize");

async function countOtpsLastHour(user_id) {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const { count } = await OtpVerification.findAndCountAll({
    where: {
      user_id: user_id,
      last_sent: { [Op.gt]: oneHourAgo } // last_sent > 1 hour ago
    }
  });
  return count;
}




async function markOtpUsed(otpId) {
  await OtpVerification.update({ used: true }, { where: { id: otpId } });
  return true;
}

async function deleteOtp(otpId) {
  await OtpVerification.destroy({ where: { id: otpId } });
  return true;
}


module.exports = { insertOtp, verifyOtp, getLatestOtp, countOtpsLastHour, markOtpUsed,deleteOtp };
