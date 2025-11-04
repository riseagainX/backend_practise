
const userModel = require('../models/user.model');
const bcrypt = require('bcrypt');
const jwt    = require('jsonwebtoken');
const validator = require('validator');
const PasswordValidator = require('password-validator');
const { sendOtp, verifyOtp } = require('../utils/RegistersendOtp');
require('dotenv').config();
const connection=require("../models/db");

const { sendLoginOtp, verifyLoginOtp } = require('../utils/loginOtp');
const schema = new PasswordValidator()
  .is().min(8)
  .is().max(100)
  .has().uppercase()
  .has().lowercase()
  .has().digits();

async function register(req, res) {
  const ip_address = req.ip || req.connection.remoteAddress;
  const { fullName, email, password, phoneNo, otp } = req.body;


  if (![fullName, email, password, phoneNo].every(Boolean)) {
    return res.status(400).json({ message: 'All fields are required' });
  }
  if (!validator.isEmail(email)) {
    return res.status(400).json({ message: 'Invalid email' });
  }
  if (!schema.validate(password)) {
    return res.status(400).json({
      message: 'Password must  8–100 chars.. with upper, lower, and digits',
    });
  }
  if (!/^[6-9]\d{9}$/.test(phoneNo)) {
    return res.status(400).json({ message: 'Invalid Indian phone number' });
  }

  userModel.findByEmail(email, async (err, users) => {
    if (err) return res.status(500).json({ message: 'DB error' });

    if (users.length > 0 && users[0].active === 1) {
      return res.status(400).json({ message: 'User already exists' });
    }
     if (users.length > 0 && users[0].active === 0) {
      // send otp in this case

      
  //    userModel.deleteUserByEmail(email, (err, result) => {
  //   if (err) {
  //     console.error("Error deleting user:", err);
  //     return;
  //   }
  //   console.log("User deleted successfully:", result);
  // });

}


    if (!otp || String(otp).trim() === '') {
      const hash = await bcrypt.hash(password, 10);
      const created_at = new Date();

      if (users.length === 0) {
   
        return userModel.createUser(
          fullName,
          email,
          hash,
          phoneNo,
          0,                
          ip_address,
          created_at,
          (createErr) => {
            if (createErr) {
              return res.status(500).json({ message: 'User creation error', error: createErr });
            }
         
            return sendOtp(req, res);
          }
        );
      }

      return sendOtp(req, res); 
    }


    return verifyOtp(req, res, () => {
      const userId = req.user.userId; 
      userModel.setActive(userId, (setErr) => {
        if (setErr) return res.status(500).json({ message: 'DB error setting active' });
        return res.status(201).json({ message: 'Registered successfully' });
      });
    });
  });
}





function login(req, res) {
 
  let resend=req.body.resend;
    const ip_address= req.ip || req.connection.remoteAddress;
    console.log("ip addrss -> ",ip_address);
  let password=req.body.password;
  console.log("password❌❌❌",password);
  let email=req.body.email;
  if(password.length!=0)
  {
     return userModel.findByEmail(email,  (err, users) => {
    if (err) {
      return res.status(500).json({ message: 'DB error' });
    }
    if (users.length == 0) {
      return res.status(400).json({ message: 'User not exists' });
    }
    const user=users[0];
    console.log("👌👌",user);

    const userid=user.id;
    const loginTime=new Date();
    console.log("login time Local",loginTime.toString());
    // console.log("❌👌❤️",user);
            const isMatch= bcrypt.compareSync(password,user.password);
            if(!isMatch)
            {
                return res.status(401).json({message:"invalid credential- password not matched"});
            }

           userModel.lastLogin(userid,loginTime,ip_address,(err)=>{
              //  return res.status(500).json({ message: 'LastLogin update error' ,    message:err});
              if(err)console.log("last login update error");
        });

            const token = jwt.sign(
       { id: user.id, fullName: user.fullName, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.status(200).json({
      message: 'Login successful',
      user: { id: user.id, fullName: user.fullName, email: user.email },
      token,
    });

  });

  
  }


  if (!(req.body.otp) && (resend=="true" || resend=="")) {
    return sendLoginOtp(req, res);
  }

 



  return verifyLoginOtp(req, res, () => {
    const user = req.authenticatedUser;
    const token = jwt.sign(
      { id: user.id, fullName: user.fullName, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.status(200).json({
      message: 'Login successful',
      user: { id: user.id, fullName: user.fullName, email: user.email },
      token,
    });


  });
}












module.exports = { register,login };
