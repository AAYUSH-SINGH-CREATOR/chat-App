import { useCallback, useEffect, useRef, useState } from "react";
import AuthForm from "./components/AuthForm";
import MessageInput from "./components/MessageInput";
import MessageList from "./components/MessageList";
import Sidebar from "./components/Sidebar";
import {
  createRoom,
  fetchCurrentUser,
  fetchMyRooms,
  fetchPublicRooms,
  fetchRoomMessages,
  fetchUsers,
  joinRoom,
  openDirectRoom,
} from "./lib/api";
import { connectSocket, disconnectSocket, socket } from "./lib/socket";
import type {
  AuthResponse,
  DirectoryUser,
  Message,
  PublicRoom,
  Room,
  User,
} from "./types";

const TOKEN_STORAGE_KEY = "chatapp_token";

type ConnectionState = "connecting" | "connected" | "disconnected";
type TypingByRoom = Record<number, Record<number, string>>;

function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  const [rooms, setRooms] = useState<Room[]>([]);
  const [publicRooms, setPublicRooms] = useState<PublicRoom[]>([]);
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const activeRoomIdRef = useRef<number | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [onlineUserIds, setOnlineUserIds] = useState<Set<number>>(new Set());
  const [typingByRoom, setTypingByRoom] = useState<TypingByRoom>({});
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    disconnectSocket();
    setToken(null);
    setUser(null);
    setRooms([]);
    setPublicRooms([]);
    setUsers([]);
    setActiveRoomId(null);
    setMessages([]);
    setHistoryError(null);
    setOnlineUserIds(new Set());
    setTypingByRoom({});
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
    if (!token || user) return;

    let cancelled = false;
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

  const refreshRooms = useCallback(async (authToken: string) => {
    const myRooms = await fetchMyRooms(authToken);
    setRooms(myRooms);
    setActiveRoomId((prev) => {
      if (prev !== null && myRooms.some((r) => r.id === prev)) {
        return prev;
      }
      const general = myRooms.find((r) => !r.isDirect && r.name === "general");
      return general?.id ?? myRooms[0]?.id ?? null;
    });
  }, []);

  const refreshPublicRooms = useCallback(() => {
    if (!token) return;
    fetchPublicRooms(token)
      .then(setPublicRooms)
      .catch((err) => console.error("Failed to load public rooms:", err));
  }, [token]);

  // Load rooms, users, and connect Socket.IO once authenticated
  useEffect(() => {
    if (!token || !user) return;

    let cancelled = false;

    Promise.all([
      fetchMyRooms(token),
      fetchUsers(token),
      fetchPublicRooms(token),
    ])
      .then(([myRooms, directoryUsers, pubRooms]) => {
        if (cancelled) return;
        setRooms(myRooms);
        setUsers(directoryUsers);
        setPublicRooms(pubRooms);
        setActiveRoomId((prev) => {
          if (prev !== null && myRooms.some((r) => r.id === prev)) {
            return prev;
          }
          const general = myRooms.find(
            (r) => !r.isDirect && r.name === "general"
          );
          return general?.id ?? myRooms[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError(
            err instanceof Error ? err.message : "Failed to load chat data"
          );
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

    const handleOnlineUsers = (ids: number[]) => {
      setOnlineUserIds(new Set(ids));
    };

    const handlePresence = (data: { userId: number; online: boolean }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (data.online) {
          next.add(data.userId);
        } else {
          next.delete(data.userId);
        }
        return next;
      });
    };

    const handleReceive = (msg: Message) => {
      const currentRoomId = activeRoomIdRef.current;

      if (msg.roomId === currentRoomId) {
        setMessages((prev) =>
          prev.some((existing) => existing.id === msg.id)
            ? prev
            : [...prev, msg]
        );
        if (msg.userId !== user.id && socket.connected) {
          socket.emit("mark_read", { roomId: msg.roomId });
        }
      } else {
        setRooms((prev) =>
          prev.map((r) =>
            r.id === msg.roomId ? { ...r, unread: r.unread + 1 } : r
          )
        );
      }
    };

    const handleTyping = (data: {
      roomId: number;
      userId: number;
      username: string;
      isTyping: boolean;
    }) => {
      if (data.userId === user.id) return;
      setTypingByRoom((prev) => {
        const roomTypers = { ...(prev[data.roomId] ?? {}) };
        if (data.isTyping) {
          roomTypers[data.userId] = data.username;
        } else {
          delete roomTypers[data.userId];
        }
        return { ...prev, [data.roomId]: roomTypers };
      });
    };

    const handleRoomAdded = () => {
      refreshRooms(token).catch((err) =>
        console.error("Failed to refresh rooms:", err)
      );
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("online_users", handleOnlineUsers);
    socket.on("presence", handlePresence);
    socket.on("receive_message", handleReceive);
    socket.on("typing", handleTyping);
    socket.on("room_added", handleRoomAdded);

    connectSocket(token);

    return () => {
      cancelled = true;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("online_users", handleOnlineUsers);
      socket.off("presence", handlePresence);
      socket.off("receive_message", handleReceive);
      socket.off("typing", handleTyping);
      socket.off("room_added", handleRoomAdded);
      disconnectSocket();
    };
  }, [token, user, handleLogout, refreshRooms]);

  // Load messages and mark read whenever activeRoomId changes
  useEffect(() => {
    if (!token || !user || activeRoomId === null) return;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingMessages(true);
        setHistoryError(null);
      }
    });

    fetchRoomMessages(token, activeRoomId)
      .then((data) => {
        if (cancelled) return;
        setMessages(data);
        setRooms((prev) =>
          prev.map((r) => (r.id === activeRoomId ? { ...r, unread: 0 } : r))
        );
        if (socket.connected) {
          socket.emit("mark_read", { roomId: activeRoomId });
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

    return () => {
      cancelled = true;
    };
  }, [token, user, activeRoomId]);

  const handleCreateRoom = useCallback(
    async (name: string) => {
      if (!token) return;
      const room = await createRoom(token, name);
      setRooms((prev) => [...prev, room]);
      setActiveRoomId(room.id);
      setSidebarOpen(false);
    },
    [token]
  );

  const handleJoinRoom = useCallback(
    async (roomId: number) => {
      if (!token) return;
      const room = await joinRoom(token, roomId);
      setRooms((prev) =>
        prev.some((r) => r.id === room.id) ? prev : [...prev, room]
      );
      setPublicRooms((prev) => prev.filter((r) => r.id !== roomId));
      setActiveRoomId(room.id);
      setSidebarOpen(false);
    },
    [token]
  );

  const handleOpenDirect = useCallback(
    async (userId: number) => {
      if (!token) return;
      const room = await openDirectRoom(token, userId);
      setRooms((prev) =>
        prev.some((r) => r.id === room.id) ? prev : [...prev, room]
      );
      setActiveRoomId(room.id);
      setSidebarOpen(false);
    },
    [token]
  );

  const handleSendMessage = useCallback((text: string) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId) return;
    socket.emit("send_message", { roomId, text });
  }, []);

  const handleTypingChange = useCallback((isTyping: boolean) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId || !socket.connected) return;
    socket.emit("typing", { roomId, isTyping });
  }, []);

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

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? null;
  const activeTypers =
    activeRoomId !== null
      ? Object.values(typingByRoom[activeRoomId] ?? {})
      : [];
  const activeDmOnline =
    activeRoom?.isDirect &&
    activeRoom.otherUserId !== null &&
    onlineUserIds.has(activeRoom.otherUserId);

  return (
    <div className="h-dvh bg-slate-950 text-slate-100 flex overflow-hidden">
      <Sidebar
        currentUser={user}
        rooms={rooms}
        publicRooms={publicRooms}
        users={users}
        activeRoomId={activeRoomId}
        onlineUserIds={onlineUserIds}
        connectionState={connectionState}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelectRoom={setActiveRoomId}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onOpenDirect={handleOpenDirect}
        onRefreshPublicRooms={refreshPublicRooms}
        onLogout={handleLogout}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-slate-950">
        <header className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/70 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open channels and messages"
              className="md:hidden rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-sm text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              ☰
            </button>

            {activeRoom ? (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {activeRoom.isDirect ? (
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                        activeDmOnline ? "bg-emerald-400" : "bg-slate-600"
                      }`}
                    />
                  ) : (
                    <span className="text-indigo-400 font-semibold">#</span>
                  )}
                  <h1 className="text-base font-semibold tracking-tight truncate">
                    {activeRoom.name}
                  </h1>
                </div>
                <p className="text-xs text-slate-400">
                  {activeRoom.isDirect
                    ? activeDmOnline
                      ? "Online"
                      : "Offline"
                    : "Channel"}
                </p>
              </div>
            ) : (
              <h1 className="text-base font-semibold tracking-tight">
                ChatApp
              </h1>
            )}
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
          room={activeRoom}
          messages={messages}
          currentUserId={user.id}
          loading={loadingMessages}
          typingUsernames={activeTypers}
        />

        <MessageInput
          key={activeRoomId ?? "no-room"}
          roomName={
            activeRoom
              ? activeRoom.isDirect
                ? `@${activeRoom.name}`
                : `#${activeRoom.name}`
              : undefined
          }
          onSend={handleSendMessage}
          onTypingChange={handleTypingChange}
          disabled={connectionState !== "connected" || activeRoomId === null}
        />
      </main>
    </div>
  );
}

export default App;
