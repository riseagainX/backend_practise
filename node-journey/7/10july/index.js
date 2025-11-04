import express from "express"
import mongoose from "mongoose"
import dotenv from "dotenv"
const app= express();
app.use(express.json());

import { router as userRouter } from "./routes/user.route.js";
dotenv.config(
    {
        path:'./.env'
    }
)
app.use("/api/users",userRouter);
mongoose.connect(process.env.MONGODB_URI).then(()=>{
    console.log("mongodb connected --->")
    app.listen(process.env.PORT || 4000, ()=>{
        console.log(`app start to listen on Port ${process.env.PORT}`);
    })
}).catch((err)=>{
    console.log("MONGODB KA CONNECTION ERROR",err);
})

