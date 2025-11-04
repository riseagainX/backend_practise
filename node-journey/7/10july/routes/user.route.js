import { User } from "../models/user.model.js";
import express from "express"
const router=express.Router();


// creationonn
router.post("/",async(req ,res)=>{
    try{
    const user= new User(req.body);

    const savedUser=await user.save();
     
    res.status(201).json(savedUser)
    }
    catch(err)
    {
        res.status(401).json({
            message:"Error in creation"
        })
    }
})

/// sare user read krna ..sb dikenge mongodb ke gauravdb (database) ke users collection se .. postman me req bhej

router.get("/",async(req,res)=>{
    try{
        const users= await User.find();
        res.status(202).json(users)
    }
    catch(err)
    {
        res.status(403).json({
            message:"error aa gya h get req read me "
        })
    }
})

//get detail of only 1 user 

router.get("/email/:email",async(req,res)=>{
  try{
      const user= await User.findOne({
        email:req.params.email
    }).select("-password")
    console.log("REQ PARAM:", req.params.email);

    if(!user)
    {
       return res.status(405).json({
            message:"user not found "
        })
    }
    res.status(200).json(user) 
  }
  catch(err)
  {
    console.log("get 1 user eror",err)
    res.status(406).json({
        message:"1 user ko get krne me eroor aa gya"
    })
  }
})

router.put("/email/:email",async(req,res)=>{
    try{
        const user= await User.findOneAndUpdate(
      {email:req.params.email},
      {$set:req.body},
      {
        new:true
      }
    )
    if(!user)
    {
        res.status(404).json({
            message:"user not found for update bro"
        })
    }
    res.status(200).json(user)
    }
    catch(err)
    {
        console.log("console.. update error ",err)
        res.status(400).json({
            message:"eroor in update"
        })
    }
})

router.delete("/email/:email", async (req, res) => {
  try {
    const deleteUser = await User.findOneAndDelete({ email: req.params.email });

    if (!deleteUser) {
      return res.status(404).json({
        message: "User not found for deletion",
      });
    }

    res.status(200).json({
      message: "User deleted successfully",
      deletedUser: deleteUser, // Optional: return deleted user's data
    });
  } catch (err) {
    console.error("Error during deletion:", err);
    res.status(500).json({
      message: "An error occurred while deleting the user",
    });
  }
});


export {router};