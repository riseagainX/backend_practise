Here’s a beginner-friendly cheat sheet of Sequelize CRUD operations syntax (using an example User model):

1. Create (Insert)
// Single insert
const newUser = await User.create({
  name: "John Doe",
  email: "john@example.com",
  password: "123456"
});

// Bulk insert (multiple users at once)
const users = await User.bulkCreate([
  { name: "Alice", email: "alice@example.com", password: "pass1" },
  { name: "Bob", email: "bob@example.com", password: "pass2" }
]);

2. Read (Select)
// Find all users
const users = await User.findAll();

// Find by primary key (id)
const user = await User.findByPk(1);

// Find one user with condition
const user = await User.findOne({ where: { email: "john@example.com" } });

// Find with multiple conditions
const users = await User.findAll({
  where: {
    name: "John",
    email: "john@example.com"
  }
});

// Select specific columns
const users = await User.findAll({ attributes: ['name', 'email'] });

// Order and limit
const users = await User.findAll({
  order: [['createdAt', 'DESC']],
  limit: 5
});

3. Update
// Update specific user by condition
await User.update(
  { password: "newpassword" },        // Fields to update
  { where: { email: "john@example.com" } }  // Condition
);

4. Delete
// Delete user by condition
await User.destroy({ where: { id: 1 } });

// Delete all (be careful!)
await User.destroy({ where: {} });

Extra Useful Methods
// Count total users
const count = await User.count();

// Check if exists
const exists = await User.findOne({ where: { email: "john@example.com" } });
if (exists) console.log("User exists");

// Increment / Decrement a numeric field
await User.increment('loginCount', { by: 1, where: { id: 1 } });
await User.decrement('loginCount', { by: 1, where: { id: 1 } });


Do you want me to explain each method one by one with real examples (like we did before),
or should I directly show you advanced Sequelize features like associations (hasOne, hasMany, belongsTo), validation, and query operators (Op.gt, Op.or, etc.)?