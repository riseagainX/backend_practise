const fs = require("fs");
const path = require("path");


class RateLimiter {

  constructor(options = {}) {
    this.timeWindow = options.timeWindow || 60 * 60 * 1000; 
    this.maxAttempts = options.maxAttempts || 5;
    this.filePath = options.filePath || path.join(__dirname, "rateLimit.json");
  }

  loadData() {
    try {
      if (!fs.existsSync(this.filePath)) {
        return {};
      }
      const data = fs.readFileSync(this.filePath, "utf8");
      return JSON.parse(data || "{}");
    } catch (err) {
      console.error("Error reading rate limit file:", err);
      return {};
    }
  }

  saveData(data) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2));
    } catch (err) {
      console.error("Error writing rate limit file:", err);
    }
  }

  limiter() {
    return (req, res, next) => {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "email is required for this" });
      }

      const now = Date.now();
      const data = this.loadData();

      if (!data[email]) {
        data[email] = { count: 1, firstAttempt: now };
      } else {
        const diff = now - data[email].firstAttempt;
        if (diff > this.timeWindow) {
          data[email].count = 1;
          data[email].firstAttempt = now;
        } else {
          data[email].count++;
        }
      }
    
      this.saveData(data);

      if (data[email].count >= this.maxAttempts) {
        const elapsed = now - data[email].firstAttempt;
        const waitTime = Math.ceil((this.timeWindow - elapsed) / 1000);
        return res.status(400).json({
          message: `Too many requests, please try again after ${(waitTime / 60).toFixed(2)} minutes`,
        });
      }
      next();
    };
  }
}

module.exports = RateLimiter;
