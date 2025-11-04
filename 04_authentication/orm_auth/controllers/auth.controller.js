const userModel = require("../models/user.model");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const validator = require("validator");
const PasswordValidator = require("password-validator");
const { sendOtp, verifyOtp } = require("../utils/RegistersendOtp");
const { sendLoginOtp, verifyLoginOtp } = require("../utils/loginOtp");
require("dotenv").config();

const schema = new PasswordValidator()
  .is()
  .min(8)
  .is()
  .max(100)
  .has()
  .uppercase()
  .has()
  .lowercase()
  .has()
  .digits();

async function register(req, res) {
  try {
    const ip_address = req.ip || req.connection.remoteAddress;
    const { fullName, email, password, phoneNo, otp } = req.body;

    if (![fullName, email, password, phoneNo].every(Boolean)) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const userrs = await userModel.findByEmail(email);
    console.log("user length -: ", userrs?.length);
    if (userrs?.length > 0 && userrs[0]?.active === true) {
      return res.status(400).json({ message: "User already ...exists" });
    }
    //if otp exist then go for vefify otp
    if (otp) {
      try {
        await verifyOtp(req);
        const userId = req.userId;
        await userModel.setActive(userId);
        return res.status(201).json({ message: "Registered successfully" });
      } catch (error) {
        return res.status(400).json({ message: error.message });
      }
    }

    if (!validator.isEmail(email))
      return res.status(400).json({ message: "Invalid email" });

    console.log(email);
    if (!schema.validate(password))
      return res.status(400).json({
        message: "Password must be 8–100 chars with upper, lower, and digits",
      });
    if (!/^[6-9]\d{9}$/.test(phoneNo))
      return res.status(400).json({ message: "Invalid Indian phone number" });

    const users = await userModel.findByEmail(email);

    if (users?.length > 0 && users?.active === 1) {
      return res.status(400).json({ message: "User already ...exists" });
    }

    const hash = await bcrypt.hash(password, 10);
    const created_at = new Date();
    console.log("hash", hash);

    if (!otp || String(otp).trim() === "") {
      // if user is not there , then create the user
      console.log("hello");
      if (users.length === 0) {
        const userId = await userModel.createUser(
          fullName,
          email,
          hash,
          phoneNo,
          0,
          ip_address,
          created_at
        );
    
        req.userId = userId;
       
        return sendOtp(req, res);

      }

          console.log("otp send ");

        // return res.status(200).json({message: "otp sent successfully"});

      //if user is there (setactive =0)
      return sendOtp(req, res);
    }
  } catch (err) {
    console.error("Register Error:", err);
    // return res
    //   .status(500)
    //   .json({ message: "Server error", error: err.message });
  }
}

async function login(req, res) {
  try {
    const { email, password, otp, resend } = req.body;
    const ip_address = req.ip || req.connection.remoteAddress;

    if (password) {
      const users = await userModel.findByEmail(email);
      if (users.length === 0)
        return res.status(400).json({ message: "User does not exist" });

      const user = users[0];
    console.log("User _ > 📝❌",user);

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch)
        return res.status(401).json({ message: "Invalid credentials" });

      await userModel.lastLogin(user.id, new Date(), ip_address);

      const token = jwt.sign(
        { id: user.id, fullName: user.fullName, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      return res.status(200).json({
        message: "Login successful",
        user: { id: user.id, fullName: user.fullName, email: user.email },
        token,
      });
    }

    if (!otp && (resend === "true" || resend === "")) {
      return sendLoginOtp(req, res);
    }

    await verifyLoginOtp(req, res);
    const user = req.authenticatedUser;
    const token = jwt.sign(
      { id: user.id, fullName: user.fullName, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Login successful",
      user: { id: user.id, fullName: user.fullName, email: user.email },
      token,
    });
  } catch (err) {
    console.error("Login Error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
}

module.exports = { register, login };
