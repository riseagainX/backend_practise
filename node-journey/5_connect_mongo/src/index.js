// index.js
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import { DB_NAME } from "./constants.js";

(async () => {
  try {
    const mongoObject = await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`);
    console.log(`MongoDB Connected: Host = ${mongoObject.connection.host}`);
  } catch (error) {
    console.error(" MongoDB Connection Error:", error);
  }
})();
