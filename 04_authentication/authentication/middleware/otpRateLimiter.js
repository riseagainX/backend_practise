
const otpRateLimitStore = new Map(); 

function otpRateLimiter(req, res, next) {
    console.log("hggag");
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "Email is required for OTP" });
  }

  const now = Date.now();
  let entry = otpRateLimitStore.get(email);

  if (!entry) {
    entry = { count: 1, firstRequestTime: now, blockedUntil: null };
    otpRateLimitStore.set(email, entry);
    return next();
  }

  if (entry.blockedUntil && now < entry.blockedUntil) {
    const waitMinutes = Math.ceil((entry.blockedUntil - now) / 60000);
    console.log("entry when blocked => ",entry);
    return res.status(429).json({
      message: `Too many OTP requests. Try again after ${waitMinutes} minutes >.`,
    });
  }

  
  if (now - entry.firstRequestTime > 60 * 60 * 1000) {
    entry.count = 1;
    entry.firstRequestTime = now;
    entry.blockedUntil = null;
    otpRateLimitStore.set(email, entry);
    return next();
  }

  entry.count++;
  console.log("entry when count is increasing => ",entry);

  if (entry.count >= 5) {
    
    entry.blockedUntil = now + 60 * 60 * 1000;
    otpRateLimitStore.set(email, entry);
    return res.status(429).json({
      message: "Too many OTP requests. You are blocked for 1 hour.",
    });
  }

  otpRateLimitStore.set(email, entry);
  return next();
}



module.exports = otpRateLimiter;
