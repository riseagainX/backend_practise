// const rateLimit = require("express-rate-limit");

// const limit =rateLimit({
//     max:5,
//     WindowMs:5*60 * 1000 ,
//    message: "Too many requests from this IP, please try again after 5 minutes"
// })
// module.exports=limit;

const fs = require("fs");
const path = require("path");


const time_window = 30 * 1000 ;
const max_attempt = 5;

const filePath = path.join(__dirname, "rateLimit.json");
console.log("this is current filepath", filePath);

function loadData() {
  try {
    if (!fs.existsSync(filePath)) {
      return {};
    }
    const data = fs.readFileSync(filePath, "utf8");
    return JSON.parse(data || "{}");
  } catch (err) {
    console.error("Error reading rate limit file:", err);
    return {};
  }
}

function saveData(data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing rate limit file:", err);
  }
}

//ratelimiter call automatically from the middleware ( /login);
function ratelimiter(req, res, next) {
  const {email} = req.body;
  if (!email) {
    return res.status(400).json({
      message: "email is required for this",
    });
  }
  const now = Date.now();
  const data = loadData();

  if (!data[email]) {
    //if it is first time Login for user - >
    // data[email].count=1;
    // data[email].firstAttempt=now;
    data[email] = {
      count: 1,
      firstAttempt: now,
    };
  } else {
    const diffsecond = now - data[email].firstAttempt;
    if (diffsecond > time_window) {
      data[email].count = 1;
      data[email].firstAttempt = now;
    } else {
      data[email].count++;
    }
  }
  saveData(data);
  console.log("Data - >> ", data);
  if (data[email].count >= max_attempt) {
    const e = now - data[email].firstAttempt;
    console.log("e value =>")
    const waitTime = Math.ceil((time_window - e) / 1000);
    console.log("waittime -> ", waitTime);

    return res.status(400).json({
      message: `Too many requests in a minute, please try again after ${
        waitTime / 60
      } minutes`,
    });
  }
  next();
}

module.exports = ratelimiter;
