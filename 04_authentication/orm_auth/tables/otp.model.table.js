const { DataTypes } = require('sequelize');
const sequelize = require('../models/db'); 
const User = require('./user.model.table');

const OtpVerification = sequelize.define('OtpVerification', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  otp: {
    type: DataTypes.STRING,
    allowNull: false
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: false
  },
  last_sent: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  used: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'otp_verification',
  timestamps: false 
});

User.hasMany(OtpVerification, { foreignKey: 'user_id', onDelete: 'CASCADE' });
OtpVerification.belongsTo(User, { foreignKey: 'user_id', onDelete: 'CASCADE' });

module.exports = OtpVerification;
