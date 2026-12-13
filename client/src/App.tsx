import { useCallback, useEffect, useState } from "react";
import AuthForm from "./components/AuthForm";
import MessageInput from "./components/MessageInput";
import MessageList from "./components/MessageList";
import { fetchCurrentUser, fetchRecentMessages } from "./lib/api";
import { connectSocket, disconnectSocket, socket } from "./lib/socket";
import type { AuthResponse, Message, User } from "./types";

const TOKEN_STORAGE_KEY = "chatapp_token";

type ConnectionState = "connecting" | "connected" | "disconnected";

function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    disconnectSocket();
    setToken(null);
    setUser(null);
    setMessages([]);
    setHistoryError(null);
    setConnectionState("disconnected");
  }, []);

  const handleAuthSuccess = useCallback((auth: AuthResponse) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    setToken(auth.token);
    setUser(auth.user);
    setCheckingSession(false);
  }, []);

  // Restore session from stored token on initial load
  useEffect(() => {
    if (!token || user) {
      setCheckingSession(false);
      return;
    }

    let cancelled = false;
    setCheckingSession(true);

    fetchCurrentUser(token)
      .then(({ user: currentUser }) => {
        if (!cancelled) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (!cancelled) {
          handleLogout();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, user, handleLogout]);

  // Load message history and connect Socket.IO once authenticated
  useEffect(() => {
    if (!token || !user) return;

    let cancelled = false;
    setLoadingMessages(true);
    setHistoryError(null);

    fetchRecentMessages(token)
      .then((data) => {
        if (!cancelled) {
          setMessages(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError(
            err instanceof Error ? err.message : "Failed to load messages"
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMessages(false);
        }
      });

    const handleConnect = () => setConnectionState("connected");
    const handleDisconnect = () => setConnectionState("disconnected");
    const handleConnectError = (err: Error) => {
      if (err.message === "Unauthorized") {
        handleLogout();
        return;
      }
      setConnectionState("disconnected");
    };
    const handleReceive = (msg: Message) => {
      setMessages((prev) =>
        prev.some((existing) => existing.id === msg.id) ? prev : [...prev, msg]
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("receive_message", handleReceive);

    setConnectionState("connecting");
    connectSocket(token);

    return () => {
      cancelled = true;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("receive_message", handleReceive);
      disconnectSocket();
    };
  }, [token, user, handleLogout]);

  const handleSendMessage = (text: string) => {
    socket.emit("send_message", { text });
  };

  if (checkingSession) {
    return (
      <div className="min-h-dvh bg-slate-950 text-slate-300 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-500 animate-ping" />
          Restoring your session...
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return <AuthForm onSuccess={handleAuthSuccess} />;
  }

  const statusMeta = {
    connected: { label: "Live", dot: "bg-emerald-400" },
    connecting: { label: "Connecting", dot: "bg-amber-400 animate-pulse" },
    disconnected: { label: "Offline", dot: "bg-rose-400" },
  }[connectionState];

  return (
    <div className="h-dvh bg-slate-950 text-slate-100 flex flex-col items-center sm:p-4">
      <div className="w-full max-w-3xl h-full flex flex-col bg-slate-900/95 sm:rounded-2xl sm:border sm:border-slate-800 shadow-2xl overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-500/20"
              aria-hidden="true"
            >
              C
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight truncate">
                Global Chat
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
                <span>{statusMeta.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-medium text-slate-200">
              @{user.username}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-10 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:border-slate-600 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </header>

        {historyError && (
          <div
            role="alert"
            className="mx-4 mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
          >
            {historyError}
          </div>
        )}

        <MessageList
          messages={messages}
          currentUserId={user.id}
          loading={loadingMessages}
        />

        <MessageInput
          onSend={handleSendMessage}
          disabled={connectionState !== "connected"}
        />
      </div>
    </div>
  );
}

export default App;
