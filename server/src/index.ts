import express from "express";
import dotenv from 'dotenv';
import cors from "cors";
import { Server } from "socket.io";
import http from "http";

dotenv.config();
const PORT = Number(process.env.PORT) || 4000;
const Client_URL = "http://localhost:5173";
const app = express();
app.use(express.json());
console.log(PORT);

app.use(cors({origin: Client_URL}));

// app.listen(PORT, ()=>{
//     console.log(`lisiting at ${PORT}`);
// })

app.get('/', (_req, res)=>{
    res.send(`<h1> hello, welcome to home</h1>`);
})


const server = http.createServer(app);

const io = new Server (server, {
    cors: {origin : Client_URL}
})

io.on("connection", (socket)=>{
    console.log(`connection successful: ${socket.id}`);

     socket.on("send_message", (data: {text: string; username: string})=>{
      io.emit("receive_message", {
        ...data,
        time: new Date().toISOString(),// import { time } from "console";
// import { disconnect } from "cluster";
      })
     })

     socket.on("disconnect", ()=>{
        console.log(`user disconnected : ${socket.id}`)
     })
})

server.listen(PORT, ()=> {
    console.log(`listening at http:localhost:${PORT}`);
})

