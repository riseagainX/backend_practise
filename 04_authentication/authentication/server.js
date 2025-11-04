const express=require('express');
 const requestIp = require('request-ip');
const app=express();
app.use(express.json());

const authRoute=require("./routes/auth.routes");

app.use("/api/auth/",authRoute);

app.use(requestIp.mw());
  

const connection=require("./models/db");


connection.connect(err=>{
    if(err)
    {
        console.log("error in Connecting to database")
    }
    else{

        console.log("connected to database mysql")
    }
});

const PORT=process.env.PORT||5000;
app.get("/",(req,res)=>{

    console.log("running fine....");
    res.send("running fine");
});




app.listen(PORT ,()=>{
    console.log(` Server is running at: http://localhost:${PORT}`);
})

