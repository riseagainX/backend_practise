const DB = require("../models/db");
const db=new DB();

  async function addCart(req,res) {
    try {
         const {
    given_user_id,
    given_product_id,
    given_quantity,
    given_promocode,
    given_display_type,
    given_delivery_name,
    given_delivery_email,
    given_delivery_phone,
    given_cart_mode,
    given_gift_status,
    given_gift_text,
    given_gift_img_url,
    given_sender_name,
    given_delivery_date,
    given_city,
    given_state
  } = req.body;


  const value = [
     given_user_id,
    given_product_id,
    given_quantity,
    given_promocode,
    given_display_type,
    given_delivery_name,
    given_delivery_email,
    given_delivery_phone,
    given_cart_mode,
    given_gift_status,
    given_gift_text,
    given_gift_img_url,
    given_sender_name,
    given_delivery_date,
    given_city,
    given_state
  ]

  console.log("❌❌❌❌ ",value);``
        //  const {name} = req.name;
      const query = `CALL add_to_cart(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
        const rows=await db.query(query,value);

// CALL add_to_cart(
//     101,                -- given_user_id
//     2,                  -- given_product_id
//     1,                  -- given_quantity
//     NULL,               -- given_promocode (no promo)
//     'WEBSITE',          
//     NULL,     
//     NULL,
//     NULL,
//     0,                  
//     'Y',                
//     NULL,  
//     NULL,
//     NULL,       
//     NULL,         
//     NULL,            
//     NULL             
// );

    return res.status(200).json({
        message : "data added Successfully",
        result:rows
    }); 
    } catch (error) {
        console.log("errror  _>>>>",error);
    }
  
}

async function removeCart(req,res) {
    try {
        const {given_cart_item_id,given_user_id}=req.body;
        const query = `CALL remove_cart_item(?,?)`;
        const result = await db.query(query,[given_cart_item_id,given_user_id]);
        return res.status(200).json({
            message: "Cart Deleted Successfully"
        })
    } catch (error) {
        console.log("❌❌❌Error",error);
    }
}

async function updateCart(req,res)
{
    try {
        const {
            given_cart_item_id,
            given_user_id,
            given_cart_item_qty,
            given_update_type
        }=req.body;
        
        const value=[given_cart_item_id,
            given_user_id,
            given_cart_item_qty,
            given_update_type];

        const query=`CALL update_cart_item_quantity(?,?,?,?)`;
        const [result] = await db.query(query,value);
        return res.status(200).json({
            message:"Cart Item Updated Successfully" ,
            success : result
        })
    } catch (error) {
        console.log("❌❌❌Error",error);
    }
}

async function fetchCartItem(req,res)
{
    try {
        const {given_user_id,given_cart_item_id}=req.body;
        const query = `CALL user_cart_items_withoutOffer(?,?)`;
        const result = await  db.query(query,[given_user_id,given_cart_item_id]);
        return res.status(200).json({
            message:"Cart Items" ,
            success : result
        })
    } catch (error) {
        console.log("❌❌❌Error",error);
        
    }
}
module.exports = {addCart,removeCart,updateCart,fetchCartItem}
