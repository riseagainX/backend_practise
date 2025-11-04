
const User = require('../tables/user.model.table');

async function findByEmail(email) {
  return await User.findAll({ where: { email } });
}

async function findById(id) {
  return await User.findByPk(id);
}

async function createUser(fullName, email, hash, phoneNo, active, ip, created_at) {
  const user = await User.create({ fullName, email, password: hash, phoneNo, active, ip_address: ip, created_at });
  return user.id;
}

async function setActive(userId) {
  await User.update({ active: 1 }, { where: { id: userId } });
  return true;
}

async function lastLogin(userId, lastLoginTime, ip) {
  await User.update({ last_login: lastLoginTime, ip_address: ip }, { where: { id: userId } });
  return true;
}

module.exports = { findByEmail, findById, createUser, setActive, lastLogin };
