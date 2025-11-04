const sequelize = require('./db');

async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('Connection successful!');
  } catch (error) {
    console.error('Unable to connect:', error);
  }
}

testConnection();
