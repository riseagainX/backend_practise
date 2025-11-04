const express= require('express');
const dotenv=require('dotenv');
dotenv.config();
const app= express();
app.use(express.json());
const cartItemRoute=require('./routes/cartItem.route');

app.use("/api/v1/cart",cartItemRoute);
app.listen(process.env.PORT || 5000 , ()=>{
    console.log(`Server is Running on Port ${process.env.PORT}`);
})

