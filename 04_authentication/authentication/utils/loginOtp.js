
const nodemailer = require('nodemailer');
const otpModel   = require('../models/otp.model');
const { findByEmail,lastLogin,markUserBlock } = require('../models/user.model');
require('dotenv').config();
const db=require("../models/db");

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


function sendLoginOtp(req, res) {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: 'Email is required' });
  }

  findByEmail(email, (err, users) => {

    if (err) return res.status(500).json({ message: 'DB error' });
    if (users.length === 0) {
      return res.status(400).json({ message: 'No account with that email' });
    }

const user = users[0];
    // const userid=user.id;
      const userId = users[0].id;
    const block_user = users[0].block_user;
    const block_time = users[0].block_time ? new Date(users[0].block_time) : null;
    const now = new Date();

    // if (block_user === 1 && block_time) {
    //   const diffSeconds = (now - block_time) / 1000;
    //   if (diffSeconds < 3600) {
    //     return res.status(429).json({
    //       message: `You are blocked. Please wait ${(3600 - diffSeconds) / 60} minutes before requesting another OTP.`
    //     });
    //   } else {
    //     db.query("UPDATE users SET block_user = 0, block_time = NULL WHERE id = ?", [userId]);
    //   }
    // }

    otpModel.getLatestOtp(userId, (err, rows) => {
      if (err) return res.status(500).json({ message: 'DB error checking OTP' });

      if (rows.length > 0) {
        const lastSent = new Date(rows[0].last_sent);

        const now = new Date();
        const diffSeconds = (now - lastSent) / 1000;

        // optional: restrict too frequent requests
        // if (diffSeconds < 60) {
        //   return res.status(429).json({ message: `Please wait ${60 - diffSeconds}s before requesting another OTP.` });
        // }

  
    
      otpModel.countOtpsLastHour(userId, (err, result) => {
        if (err) return res.status(500).json({ message: 'DB error counting OTPs' });

        if (result[0].otp_count >= 100) {
          return res.status(429).json({ message: 'Too many OTP requests, please try again after 1 hour.' });
        }
        otpModel.countOtpsLastMinute(userId, (err, result) => {
          if (err) return res.status(500).json({ message: 'DB error counting OTPs' });

      //     if (result[0].otp_count >= 5) {
      //   markUserBlock(userId, () => {
      //     return res.status(429).json({
      //       message: 'Too many OTP requests in 1 minute. You are blocked for 1 hour.'
      //     });
      //   });
      //   return;
      // }

          const otp = generateOTP();
          const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

          otpModel.insertOtp(userId, otp, expiresAt, (err) => {
            if (err) {
              return res.status(500).json({ message: 'DB error inserting OTP' });
            }

            const mailOptions = {
              from: process.env.EMAIL_USER,
              to: email,
              subject: 'Your login OTP',
              text: `Your OTP is ${otp}. It expires in 5 minutes.`,
            };

            // transporter.sendMail(mailOptions, (mailErr) => {
            //   if (mailErr) {
            //     return res.status(500).json({ message: 'Failed to send OTP email' });
            //   }
            //   return res.status(200).json({ message: 'OTP sent successfully' });
            // });

            return res.status(200).json({message:"otp sent successfully"});

          });
        });
      });
    }})
  ;
  });
}


function verifyLoginOtp(req, res, next) {
   const ip_address= req.ip || req.connection.remoteAddress;
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required' });
  }

  findByEmail(email, (err, users) => {
    if (err) return res.status(500).json({ message: 'DB error',    message:err });
    if (users.length === 0) {
      return res.status(400).json({ message: 'No account with that email' });
    }
    const user = users[0];
    const userid=user.id;

    otpModel.getLatestOtp(user.id, (err, rows) => {
      if (err) {
        return res.status(500).json({ message: 'DB error fetching OTP' ,    message:err});
      }
      if (rows.length === 0) {
        return res.status(400).json({ message: 'No OTP found – please request a new one' });
      }

      const record = rows[0];
      const now = new Date();

      if (record.used) {
        return res.status(400).json({ message: 'This OTP has already been used' });
      }
      if (record.otp !== otp) {
        return res.status(400).json({ message: 'Invalid OTP' });
      }
      if (now > new Date(record.expires_at)) {
        return res.status(400).json({ message: 'OTP expired – please request a new one' });
      }

 
      otpModel.markOtpUsed(record.id, (markErr) => {
        if (markErr) console.error('Failed to mark OTP used:', markErr);
        
         const loginTime = new Date();
        //update tehhe last login
       
        lastLogin(userid,ip_address,loginTime,(err)=>{
          if(err)console.log("last logiin update error");

        // return res.status(500).json({ message: 'LastLogin update error' ,    message:err});
        });

        req.authenticatedUser = user;
        next();
      });
    });
  });
}

module.exports = { sendLoginOtp, verifyLoginOtp };
