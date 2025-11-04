import express from "express";
import passport from "passport";
import "./auth.js"; // Load the passport strategy
import dotenv from "dotenv";

dotenv.config();
const app = express();

// ❌ Disable session
app.use(passport.initialize());

// 👉 Home route
app.get("/", (req, res) => {
  res.send(`<h2>Google Login</h2><a href="/auth/google">Login with Google</a>`);
});

// 🔗 Redirect to Google
app.get("/auth/google",
  passport.authenticate("google", { scope: ["profile", "email"], session: false })
);

// 🔄 Google callback
app.get("/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/login-failure", session: false }),
  (req, res) => {
    // Success - profile info available as req.user
    const user = req.user;
    res.send(`
      <h1>✅ Login Successful</h1>
      <p><strong>Name:</strong> ${user.displayName}</p>
      <p><strong>Email:</strong> ${user.emails[0].value}</p>
      <img src="${user.photos[0].value}" width="100" />
    `);
  }
);

// ❌ Failed login
app.get("/login-failure", (req, res) => {
  res.send("❌ Login Failed");
});

// 🟢 Start server
app.listen(5000, () => {
  console.log("🚀 Server started on http://localhost:5000");
});
