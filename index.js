require('dotenv').config()
const express = require('express')
const cors = require('cors')
const router = require('./routes/routing')
require('./config/db')

// server using express
const mediAccessServer = express()
//enable cors
mediAccessServer.use(cors())
//json parse
mediAccessServer.use(express.json())
// for image
mediAccessServer.use('/uploads', express.static('uploads'));
// use router in server 
mediAccessServer.use(router)
// server port
const PORT = 3000
mediAccessServer.listen(PORT,()=>{
    console.log("mediAccess Server started..waiting for client request..!");
})
// resolve req to 3000
mediAccessServer.get('/',(req,res)=>{
    res.status(200).send('<h1>mediAccess Server started..waiting for client request..!</h1>')
})