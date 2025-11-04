const express = require('express');
const sequelize = require('./db');      // DB connection instance
const User = require('./models/user.js');         // Import the model so Sequelize knows about it

const app = express();

// Immediately invoked async function to handle DB setup
(async () => {
  try {
    // Test connection
    await sequelize.authenticate();
    console.log('Connection successful!');

    // Log which database you're connected to
    const [result] = await sequelize.query('SELECT DATABASE();');
    // console.log("❌",[result]);
    console.log('Connected to DB:', result[0]['DATABASE()']);

    // Sync models - creates tables if they don't exist
    await sequelize.sync({ alter: true }); 
    console.log('All models were synced (tables created/updated).');
  } catch (err) {
    console.error('Unable to connect or sync database:', err);
  }
})();

// Start the server
app.listen(3000, () => console.log('Server running on port 3000'));
