const express= require('express');
const router= express.Router();
const {addCart,removeCart,updateCart,fetchCartItem} =require('../controllers/cart.controller');
router.post("/add",addCart);
router.post("/remove",removeCart);
router.post("/update",updateCart);
router.post("/getall",fetchCartItem);



module.exports =router;