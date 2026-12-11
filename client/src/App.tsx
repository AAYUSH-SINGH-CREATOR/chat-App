import { useEffect, useRef, useState } from "react";
import { socket } from "./lib/socket";
import type { Message } from "./types";
import "./App.css";

function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load message history once
  useEffect(() => {
    fetch("http://localhost:4000/api/messages")
      .then((res) => {
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        return res.json();
      })
      .then((data: Message[]) => setMessages(data))
      .catch((err) => console.error("Failed to load history", err));
  }, []);

  // Listen for live messages
  useEffect(() => {
    const handleReceive = (msg: Message) => {
      setMessages((prev) => [...prev, msg]);
    };

    socket.on("receive_message", handleReceive);

    return () => {
      socket.off("receive_message", handleReceive);
    };
  }, []);

  // Scroll to the newest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
          onKeyDown={(e) => e.key === "Enter" && username.trim() && setJoined(true)}
        />
        <button onClick={() => username.trim() && setJoined(true)}>Join</button>
      </div>
    );
  }

  return (
    <div className="chat">
      <h2>Global Chat</h2>

      <div className="messages">
        {messages.map((m) => (
          <div
            key={m.id}
            className={m.username === username ? "msg mine" : "msg"}
          >
            <strong>{m.username}</strong>
            <p>{m.text}</p>
            <small>{new Date(m.createdAt).toLocaleTimeString()}</small>
          </div>
        ))}
        <div ref={bottomRef} />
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