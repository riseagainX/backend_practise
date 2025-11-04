const nodemailer = require("nodemailer");
const otpModel = require("../models/otp.model");
const { findByEmail } = require("../models/user.model");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function  sendOtp(req, res) {
 try {

  console.log("INSiDE SENOTP (REGISTRation)");
   const { email } = req.body;
   if (!email) return res.status(400).json({ message: "Email is required" });
 
 const users = await findByEmail(email);
 console.log("❌❌",users);
  if (users?.length > 0 && users[0]?.active===1) return res.status(400).json({ message: 'Email already registered' });
 
  if(users?.length >0 && users[0]?.active===false)
  {
    const otp = generateOTP();
     const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
     const user_id = users[0].id;
     await otpModel.insertOtp(user_id,otp,expiresAt);
     return res.status(200).json({ message: "OTP sent successfully" });
  }
 } catch (error) {
  console.log("error in sendotp registration");
 }
}


async function verifyOtp(req) {
  const { email, otp } = req.body;

  if (!email || !otp) {
    throw new Error("Email and OTP required");
  }

  const users = await findByEmail(email);
  if (!users || users.length === 0) {
    throw new Error("User not found");
  }

  const user_Id = users[0].id;

  // Assuming otpModel.verifyOtp uses findOne or findAll
  const row = await otpModel.verifyOtp(user_Id);

  if (!row) {
    throw new Error("No OTP found");
  }

  const record = row.get({ plain: true }); // Convert Sequelize instance to plain JS object
  console.log("😊", record);

  if (record.used === true) throw new Error("OTP already used");
  if (record.otp !== otp) throw new Error("Invalid OTP");
  if (Date.now() > new Date(record.expires_at)) throw new Error("OTP expired");

  await otpModel.markOtpUsed(record.id);
  req.userId = record.user_id;
  return true;
}




module.exports = { sendOtp, verifyOtp };
