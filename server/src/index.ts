import http from "http";
import { Server } from "socket.io";
// import app from "./app";
// import { PORT, CLIENT_URLS } from "./config/env";
// import { registerChatHandlers } from "./sockets/chat.socket";

import app from "./app.js";
import { PORT, CLIENT_URLS } from "./config/env.js";
import { registerChatHandlers } from "./sockets/chat.socket.js";

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: CLIENT_URLS },
});
app.set("io", io);
registerChatHandlers(io);

server.listen(PORT, () => {
  console.log(`Listening at http://localhost:${PORT}`);
});