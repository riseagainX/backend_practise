const express = require("express");
const { register, login } = require("../controllers/auth.controller");
const RateLimiter = require("../middleware/rateLimiter");
const router = express.Router();
const config =require("../config/config")
const {timeWindow,maxAttempts}=config;

router.get("/", (req, res) => {
  res.send("auth.routes file is working fine");
});
//creating the instance/object of Ratemlimiter class
const rateLimiterInstance = new RateLimiter({
  timeWindow, 
  maxAttempts
});



router.get("/register", register);
router.get("/login", rateLimiterInstance.limiter(), login);

module.exports = router;
