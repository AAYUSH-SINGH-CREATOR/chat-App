import express from "express";
import dotenv from 'dotenv';

dotenv.config();
const PORT = process.env.PORT;
const app = express();
app.use(express.json())
console.log(PORT);

app.listen(PORT, ()=>{
    console.log(`lisiting at ${PORT}`);
})

app.get('/', (_req, res)=>{
    res.send(`<h1> hello, welcome to home</h1>`);
})