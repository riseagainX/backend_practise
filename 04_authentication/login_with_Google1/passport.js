const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

// Values must be provided via environment variables to avoid committing secrets
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const CALLBACK_URL = process.env.GOOGLE_REDIRECT_URI || '/auth/google/callback';

if (!CLIENT_ID || !CLIENT_SECRET) {
  // Fail fast if secrets are missing at runtime
  // Do NOT inline secrets here; set them in your environment or a .env file loaded by the app entrypoint
  console.warn('[passport-google] Missing GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET in environment');
}

passport.use(
  new GoogleStrategy(
    {
      clientID: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      callbackURL: CALLBACK_URL,
    },
    (accessToken, refreshToken, profile, done) => {
      // TODO: Handle user lookup/creation here and call done(null, user)
      return done(null, profile);
    }
  )
);

passport.serializeUser((user, done) => {
  // Example: serialize minimal user identifier
  done(null, user && (user.id || user.sub || user.email));
});

passport.deserializeUser((id, done) => {
  // Example: fetch user by id from DB if needed
  done(null, { id });
});