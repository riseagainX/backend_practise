const express = require("express");
const authRoutes = require("./routes/auth.routes");

const app = express();
app.use(express.json());

app.use("/api/auth", authRoutes);

const authmiddleware= require('./middleware/authmiddleware');

const cartItemRoute=require('./routes/cartItem.route');
app.use("/api/v1/cart",authmiddleware, cartItemRoute);

app.listen(process.env.PORT || 3000, () => console.log("Server running"));
