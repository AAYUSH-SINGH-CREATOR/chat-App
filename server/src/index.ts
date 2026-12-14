import http from "http";
import { Server } from "socket.io";
import app from "./app";
import { PORT, CLIENT_URL } from "./config/env";
import { registerChatHandlers } from "./sockets/chat.socket";

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: CLIENT_URL },
});
app.set("io", io);
registerChatHandlers(io);

server.listen(PORT, () => {
  console.log(`Listening at http://localhost:${PORT}`);
});