const express = require("express");
const authRoutes = require("./routes/auth.routes");
const sequelize = require('./models/db');   
const app = express();
app.use(express.json());
const User=require('./tables/user.model.table');
const OtpVerification=require('./tables/otp.model.table');
app.use("/api/auth", authRoutes);
app.use(express.urlencoded({ extended: true }));
const dotenv=require('dotenv');
dotenv.config();
(async () => {
  try {
    await sequelize.authenticate();
    console.log('Connection successful!');

    const [result] = await sequelize.query('SELECT DATABASE();');
    console.log('Connected to DB:', result[0]['DATABASE()']);

    if (process.env.NODE_ENV === 'development') {
  // await sequelize.sync({ alter: true });
  await sequelize.sync(); // table changes only on development , not on production
} else {
  await sequelize.sync(); 
}
    console.log('All models were synced (tables created/updated).');
  } catch (err) {
    console.error('Unable to connect or sync database:', err);
  }
})();


app.listen(process.env.PORT || 5000, () => console.log("Server running"));
