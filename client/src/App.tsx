import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  resolveAssetUrl,
  searchRoomMessages,
  uploadAvatar,
  uploadRoomFile,
} from "./lib/api";
import { connectSocket, disconnectSocket, socket } from "./lib/socket";
import type {
  AuthResponse,
  DirectoryUser,
  Message,
  PublicRoom,
  ReactionEmoji,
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
  const [hasMore, setHasMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Message[] | null>(null);
  const [searching, setSearching] = useState(false);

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
    setHasMore(false);
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults(null);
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

    const handleMessageUpdated = (updated: Message) => {
      if (updated.roomId !== activeRoomIdRef.current) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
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
    socket.on("message_updated", handleMessageUpdated);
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
      socket.off("message_updated", handleMessageUpdated);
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
        setSearchOpen(false);
        setSearchQuery("");
        setSearchResults(null);
      }
    });

    fetchRoomMessages(token, activeRoomId)
      .then((page) => {
        if (cancelled) return;
        setMessages(page.messages);
        setHasMore(page.hasMore);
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

  const handleLoadMore = useCallback(async () => {
    if (!token || activeRoomId === null || loadingMore || messages.length === 0) {
      return;
    }
    const oldestId = messages[0].id;
    setLoadingMore(true);
    try {
      const page = await fetchRoomMessages(token, activeRoomId, oldestId);
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = page.messages.filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      setHasMore(page.hasMore);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Failed to load older messages"
      );
    } finally {
      setLoadingMore(false);
    }
  }, [token, activeRoomId, loadingMore, messages]);

  const handleSearchSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || activeRoomId === null) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const results = await searchRoomMessages(token, activeRoomId, trimmed);
      setSearchResults(results);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  };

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

  const handleUploadAvatar = useCallback(
    async (file: File) => {
      if (!token) return;
      const { user: updatedUser } = await uploadAvatar(token, file);
      setUser(updatedUser);
    },
    [token]
  );

  const handleUploadFile = useCallback(
    async (file: File, caption: string) => {
      if (!token || activeRoomIdRef.current === null) return;
      await uploadRoomFile(token, activeRoomIdRef.current, file, caption);
    },
    [token]
  );

  const handleSendMessage = useCallback((text: string) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId) return;
    socket.emit("send_message", { roomId, text });
  }, []);

  const handleEditMessage = useCallback((messageId: number, text: string) => {
    socket.emit("edit_message", { messageId, text });
  }, []);

  const handleDeleteMessage = useCallback((messageId: number) => {
    socket.emit("delete_message", { messageId });
  }, []);

  const handleToggleReaction = useCallback(
    (messageId: number, emoji: ReactionEmoji) => {
      socket.emit("toggle_reaction", { messageId, emoji });
    },
    []
  );

  const handleTypingChange = useCallback((isTyping: boolean) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId || !socket.connected) return;
    socket.emit("typing", { roomId, isTyping });
  }, []);

  if (checkingSession) {
    return (
      <div className="min-h-dvh bg-[#111b21] text-[#8696a0] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm">
          <span className="h-2.5 w-2.5 rounded-full bg-[#00a884] animate-ping" />
          Connecting to WhatsApp...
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
  const activeDmUser =
    activeRoom?.isDirect && activeRoom.otherUserId !== null
      ? users.find((u) => u.id === activeRoom.otherUserId)
      : undefined;
  const activeDmAvatar = resolveAssetUrl(activeDmUser?.avatarUrl);

  return (
    <div className="h-dvh bg-[#111b21] text-[#e9edef] flex overflow-hidden">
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
        onUploadAvatar={handleUploadAvatar}
        onLogout={handleLogout}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-[#0b141a]">
        <header className="flex items-center justify-between gap-3 border-b border-[#222e35] bg-[#202c33] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open chats and channels"
              className="md:hidden rounded-full h-9 w-9 flex items-center justify-center text-[#aebac1] hover:bg-[#2a3942] cursor-pointer"
            >
              ☰
            </button>

            {activeRoom ? (
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative h-10 w-10 shrink-0 rounded-full bg-[#2a3942] flex items-center justify-center text-sm font-semibold text-[#00a884] overflow-hidden">
                  {activeRoom.isDirect ? (
                    activeDmAvatar ? (
                      <img
                        src={activeDmAvatar}
                        alt={activeRoom.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-[#e9edef]">
                        {activeRoom.name.charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    "#"
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="text-[15px] font-medium text-[#e9edef] truncate">
                    {activeRoom.name}
                  </h1>
                  <p className="text-xs text-[#8696a0] truncate">
                    {activeTypers.length > 0 ? (
                      <span className="text-[#00a884]">
                        {activeTypers.length === 1
                          ? `${activeTypers[0]} is typing...`
                          : "typing..."}
                      </span>
                    ) : activeRoom.isDirect ? (
                      activeDmOnline ? (
                        "online"
                      ) : (
                        "offline"
                      )
                    ) : (
                      "channel"
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <h1 className="text-[15px] font-medium text-[#e9edef]">
                WhatsApp Chat
              </h1>
            )}
          </div>

          {activeRoom && (
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setSearchResults(null);
                setSearchQuery("");
              }}
              aria-label="Search messages in chat"
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                searchOpen
                  ? "bg-[#00a884]/20 text-[#00a884]"
                  : "text-[#aebac1] hover:bg-[#2a3942]"
              }`}
            >
              🔍 Search
            </button>
          )}
        </header>

        {searchOpen && activeRoom && (
          <div className="border-b border-[#222e35] bg-[#202c33] px-4 py-2.5 sm:px-5 space-y-2.5">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <label htmlFor="room-search-input" className="sr-only">
                Search messages
              </label>
              <input
                id="room-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search in ${activeRoom.isDirect ? activeRoom.name : `#${activeRoom.name}`}...`}
                className="flex-1 rounded-lg bg-[#111b21] border border-[#2a3942] px-3 py-1.5 text-sm text-[#e9edef] placeholder:text-[#8696a0] focus:border-[#00a884] focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="rounded-lg bg-[#00a884] px-3.5 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#06cf9c] disabled:opacity-50 cursor-pointer"
              >
                {searching ? "..." : "Find"}
              </button>
            </form>

            {searchResults !== null && (
              <div className="max-h-44 overflow-y-auto space-y-1.5 text-xs">
                {searchResults.length === 0 ? (
                  <p className="text-[#8696a0]">
                    No matching messages found (enter at least 2 characters).
                  </p>
                ) : (
                  searchResults.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-[#2a3942] bg-[#111b21] px-3 py-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#8696a0] mb-0.5">
                        <span className="font-semibold text-[#00a884]">
                          {m.user.username}
                        </span>
                        <span>{new Date(m.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-[#e9edef] break-words">{m.text}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {historyError && (
          <div
            role="alert"
            className="mx-4 mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
          >
            {historyError}
          </div>
        )}

        <MessageList
          room={activeRoom}
          messages={messages}
          currentUserId={user.id}
          loading={loadingMessages}
          hasMore={hasMore}
          loadingMore={loadingMore}
          typingUsernames={activeTypers}
          onLoadMore={handleLoadMore}
          onEditMessage={handleEditMessage}
          onDeleteMessage={handleDeleteMessage}
          onToggleReaction={handleToggleReaction}
        />

        <MessageInput
          key={activeRoomId ?? "no-room"}
          roomName={
            activeRoom
              ? activeRoom.isDirect
                ? activeRoom.name
                : `#${activeRoom.name}`
              : undefined
          }
          onSend={handleSendMessage}
          onUploadFile={handleUploadFile}
          onTypingChange={handleTypingChange}
          disabled={connectionState !== "connected" || activeRoomId === null}
        />
      </main>
    </div>
  );
}

export default App;
