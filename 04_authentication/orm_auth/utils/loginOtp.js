const nodemailer = require("nodemailer");
const otpModel = require("../models/otp.model");
const { findByEmail, lastLogin } = require("../models/user.model");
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

async function sendLoginOtp(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const users = await findByEmail(email);

    if (users.length === 0)
      return res.status(400).json({ message: "No account with that email" });

    const userId = users[0].id;

    const rows = await otpModel.getLatestOtp(userId);

    //otp cooldown Period ( Resend Otp after 1 minute ) ... for now it is disable
    if (rows.length > 0) {
      const lastSent = new Date(rows[0].last_sent);
      const now = new Date();
      const diffSeconds = (now - lastSent) / 1000;

      // if (diffSeconds < 60) {
      //   return res.status(429).json({ message: `Please wait ${60 - diffSeconds}s before requesting another OTP.` });
      // }
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await otpModel.insertOtp(userId, otp, expiresAt);

    return res.status(200).json({ message: "OTP sent successfully" });
  } catch (error) {
    console.error("Login  send otp Error:", error);
    return res
      .status(500)
      .json({ message: "Login (send)otp error", error: error.message });
  }
}

async function verifyLoginOtp(req, res, next) {
  try {
    const ip_address = req.ip || req.connection.remoteAddress;
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const users = await findByEmail(email);
 

    if (users.length === 0) {
      return res.status(400).json({ message: "No account with that email" });
    }
    const user = users[0];
    console.log("User _ > 📝❌",user);
    const userid = user.id;

    const rows = await otpModel.getLatestOtp(userid);
      const record = rows.get({ plain: true }); 
    if (rows.length === 0) {
      return res
        .status(400)
        .json({ message: "No OTP found – please request a new one" });
    }
    
    // const record = rows[0];
    const now = new Date();
  
    if (record.otp !== otp) {
      return res.status(400).json({ message: "Invalid OTP" });
    }
    if (record.used) {
      return res
        .status(400)
        .json({ message: "This OTP has already been used" });
    }

    if (now > new Date(record.expires_at)) {
      return res
        .status(400)
        .json({ message: "OTP expired – please request a new one" });
    }

    await otpModel.markOtpUsed(record.id);
    const loginTime = new Date();
    await lastLogin(userid, loginTime, ip_address);

    req.authenticatedUser = user;
  
  } catch (error) {
    console.error("Login  verify otp Error:", error);
    return res
      .status(500)
      .json({ message: "Login (verify)otp error", error: error.message });
  }
}

module.exports = { sendLoginOtp, verifyLoginOtp };
