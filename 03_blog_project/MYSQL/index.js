import { con_obj as db } from "./db";

// 1 - get the user... ya select the user 


db.query('select *from users',(err,result)=>{
    if(err)
    {
        console.log('error aa gaya h bhai select krne me ',err.message)
        return ;
    }
    console.log("all user - result",result);

})
