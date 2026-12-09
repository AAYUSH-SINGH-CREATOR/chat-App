
// export default function App () {

//   return(
//     <div>
//       <h1 className="font-extrabold text-red-400 text-8xl">
//         Hello world
//       </h1>
//     </div>
//   )
// }

import { useEffect, useState } from "react";
import { socket } from "./lib/socket";
import type { Message } from "./types";
import "./App.css";

function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    const handleReceive = (msg: Message) => {
       console.log("Client got message:", msg); 
      setMessages((prev) => [...prev, msg]);
    };

    socket.on("receive_message", handleReceive);

    // Cleanup: stop listening when the component unmounts
    return () => {
      socket.off("receive_message", handleReceive);
    };
  }, []);

  const sendMessage = () => {
    if (!text.trim()) return;
    socket.emit("send_message", { text, username });
    setText("");
  };

  if (!joined) {
    return (
      <div className="join">
        <h2>Join the chat</h2>
        <input
          placeholder="Your name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <button onClick={() => username.trim() && setJoined(true)}>Join</button>
      </div>
    );
  }

  return (
    <div className="chat">
      <h2>Global Chat</h2>

      <div className="messages">
        {messages.map((m, i) => (
          <div
            key={i}
            className={m.username === username ? "msg mine" : "msg"}
          >
            <strong>{m.username}</strong>
            <p>{m.text}</p>
            <small>{new Date(m.time).toLocaleTimeString()}</small>
          </div>
        ))}
      </div>

      <div className="input-row">
        <input
          placeholder="Type a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button onClick={sendMessage}>Send</button>
      </div>
    </div>
  );
}

export default App;