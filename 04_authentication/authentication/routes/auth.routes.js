const express=require("express")
const {register, login} =require("../controllers/auth.controller")
const rateLimiter= require("../middleware/rateLimiter");

const router= express.Router();
const otpRateLimiter = require("../middleware/otpRateLimiter");
router.get("/",(req,res)=>{
    res.send("auth.routes fiele /// is working fine");
})
router.get("/register",register);
router.get("/login",rateLimiter,login);
module.exports=router;