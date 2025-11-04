Got it — you’re basically asking:

How your current callback-based code (first file) could be written using the 2nd method (connection setup from db.js with promisify)

And how to do that step-by-step so you understand it.

Let’s break it down.

1️⃣ Your current setup
Right now you have:

db.js
(2nd method connection)

js
Copy
Edit
const mysql = require("mysql");
const { promisify } = require("util");


const connection = mysql.createConnection({
host: process.env.DB_HOST,
user: process.env.DB_USER,
password: process.env.DB_PASSWORD,
database: process.env.DB_NAME
});

connection.connect((err) => {
if (err) {
console.error("Error connecting to database:", err);
} else {
console.log("Connected to MySQL database");
}
});

// Convert callbacks → promises
connection.query = promisify(connection.query);

module.exports = connection;
With this, you don’t need callbacks in your queries.
Instead, connection.query() returns a Promise, so you can use await.

2️⃣ Changing your user model from callbacks to promises
Original:

js
Copy
Edit
function findByEmail(email, callback) {
const sql = "select \* from users where email=?";
connection.query(sql, [email], callback);
}
Promise-based:

js
Copy
Edit
async function findByEmail(email) {
const sql = "SELECT \* FROM users WHERE email = ?";
return await connection.query(sql, [email]);
}
⚡ Difference:

No callback parameter.

Function returns the query result directly (via await).

3️⃣ How the login function changes
Original (callback style):

js
Copy
Edit
userModel.findByEmail(email, (err, users) => {
if (err) { ... }
if (users.length === 0) { ... }
// ...
});
Promise-based (async/await):

js
Copy
Edit
async function login(req, res) {
try {
console.log("Login POST triggered", req.body);
const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "email and password both are required" });
        }

        const valid = validator.isEmail(email);
        if (!valid) {
            return res.status(400).json({ message: "invalid Email" });
        }

        const users = await userModel.findByEmail(email);

        if (users.length === 0) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const user = users[0];
        const isMatch = bcrypt.compareSync(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "invalid credential- password not matched" });
        }

        const token = jwt.sign(
            { id: user.id, fullName: user.fullName, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.cookie("token", token, { httpOnly: true });
        res.locals.loginSuccess = true;
        res.redirect("/dashboard");

    } catch (error) {
        console.error("error-- >>", error);
        res.status(500).json({ message: "Server error" });
    }

}
4️⃣ What promisify does (simple explanation)
Normally, MySQL queries look like:

js
Copy
Edit
connection.query(sql, params, (err, results) => { ... });
That’s callback style.

promisify from Node’s util module:

Takes a function that expects a callback.

Returns a version that returns a Promise instead.

This lets you use await instead of nesting callbacks.

Example:

js
Copy
Edit
const queryAsync = promisify(connection.query);
const rows = await queryAsync("SELECT \* FROM users");
If you want, I can rewrite your two files fully into the 2nd method with async/await so you see the whole picture. That will make the flow much cleaner.
Do you want me to do that next?

Ask ChatGPT
