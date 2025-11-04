const nodemailer = require('nodemailer');
const otpModel = require('../models/otp.model');
const { findByEmail } = require('../models/user.model');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function sendOtp(req, res) {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: 'Email is required' });

  findByEmail(email, (err, users) => {
    if (err) return res.status(500).json({ message: 'DB error (findByEmail)' });
    if (!users || users.length === 0) {
      return res.status(400).json({ message: 'User not found (create user first)' });
    }

    const userId = users[0].id;

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    otpModel.insertOtp(userId, otp, expiresAt, (insErr) => {
      if (insErr) return res.status(500).json({ message: 'DB error inserting OTP' });

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Your OTP Code',
        text: `Your OTP is ${otp}. It expires in 5 minutes.`,
      };

      // transporter.sendMail(mailOptions, (mailErr) => {
      //   if (mailErr) return res.status(500).json({ message: 'Failed to send OTP email' });
      // });
      return res.status(200).json({ message: 'OTP sent successfully' });
    });
  });
}

function verifyOtp(req, res, next) {
  const { email, otp } = req.body;

  if (!email || !otp || String(otp).trim() === '') {
    return res.status(400).json({ message: 'Email and OTP required (verifyOtp)' });
  }

  findByEmail(email, (err, users) => {
    if (err) return res.status(500).json({ message: 'DB error (findByEmail)' });
    if (!users || users.length === 0) {
      return res.status(400).json({ message: 'User not found' });
    }

    const userId = users[0].id;

    otpModel.getLatestOtp(userId, (otpErr, rows) => {
      if (otpErr) return res.status(500).json({ message: 'DB error fetching OTP' });
      if (!rows || rows.length === 0) return res.status(400).json({ message: 'No OTP found' });

      const record = rows[0];

      
      if (record.used && Number(record.used) === 1) {
        return res.status(400).json({ message: 'OTP already used' });
      }

      if (record.otp !== String(otp)) {
        return res.status(400).json({ message: 'Invalid OTP' });
      }

      if (Date.now() > new Date(record.expires_at).getTime()) {
        return res.status(400).json({ message: 'OTP expired' });
      }

      req.user = { userId };

      if (otpModel.markOtpUsed) {
        return otpModel.markOtpUsed(record.id, () => next());
      }

      return next();
    });
  });
}

module.exports = { sendOtp, verifyOtp };
