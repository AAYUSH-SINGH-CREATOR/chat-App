import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { resolveAssetUrl } from "../lib/api";
import type { DirectoryUser, PublicRoom, Room, User } from "../types";

interface SidebarProps {
  currentUser: User;
  rooms: Room[];
  publicRooms: PublicRoom[];
  users: DirectoryUser[];
  activeRoomId: number | null;
  onlineUserIds: Set<number>;
  connectionState: "connecting" | "connected" | "disconnected";
  isOpen: boolean;
  onClose: () => void;
  onSelectRoom: (roomId: number) => void;
  onCreateRoom: (name: string) => Promise<void>;
  onJoinRoom: (roomId: number) => Promise<void>;
  onOpenDirect: (userId: number) => Promise<void>;
  onRefreshPublicRooms: () => void;
  onUploadAvatar: (file: File) => Promise<void>;
  onLogout: () => void;
}

export default function Sidebar({
  currentUser,
  rooms,
  publicRooms,
  users,
  activeRoomId,
  onlineUserIds,
  connectionState,
  isOpen,
  onClose,
  onSelectRoom,
  onCreateRoom,
  onJoinRoom,
  onOpenDirect,
  onRefreshPublicRooms,
  onUploadAvatar,
  onLogout,
}: SidebarProps) {
  const [filterText, setFilterText] = useState("");
  const [showNewRoom, setShowNewRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState("");
  const [roomError, setRoomError] = useState<string | null>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [showBrowse, setShowBrowse] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const q = filterText.trim().toLowerCase();
  const filteredRooms = q
    ? rooms.filter((r) => r.name.toLowerCase().includes(q))
    : rooms;
  const channels = filteredRooms.filter((r) => !r.isDirect);
  const directs = filteredRooms.filter((r) => r.isDirect);

  const userAvatarMap = new Map<number, string | null>(
    users.map((u) => [u.id, u.avatarUrl])
  );

  const handleCreateSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newRoomName.trim();
    if (trimmed.length < 2 || trimmed.length > 30) {
      setRoomError("Room name must be 2–30 characters");
      return;
    }

    setRoomError(null);
    setCreatingRoom(true);
    try {
      await onCreateRoom(trimmed);
      setNewRoomName("");
      setShowNewRoom(false);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Failed to create room");
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoin = async (roomId: number) => {
    setBusyId(roomId);
    try {
      await onJoinRoom(roomId);
    } finally {
      setBusyId(null);
    }
  };

  const handleStartDm = async (userId: number) => {
    setBusyId(userId);
    try {
      await onOpenDirect(userId);
      setShowPeople(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError("Avatar must be 2 MB or less");
      return;
    }

    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      await onUploadAvatar(file);
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Failed to update avatar"
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const statusMeta = {
    connected: { label: "Connected", dot: "bg-[#00a884]" },
    connecting: { label: "Connecting", dot: "bg-amber-400 animate-pulse" },
    disconnected: { label: "Offline", dot: "bg-rose-400" },
  }[connectionState];

  const myAvatar = resolveAssetUrl(currentUser.avatarUrl);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Chats and channels"
        className={`fixed inset-y-0 left-0 z-40 w-80 max-w-[85vw] shrink-0 flex flex-col border-r border-[#222e35] bg-[#111b21] transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* WhatsApp-style top user bar */}
        <div className="flex items-center justify-between bg-[#202c33] px-4 py-2.5 border-b border-[#222e35]">
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              title="Change profile photo (max 2 MB)"
              aria-label="Change profile photo"
              className="relative h-10 w-10 shrink-0 rounded-full bg-[#2a3942] flex items-center justify-center text-sm font-semibold text-[#e9edef] overflow-hidden hover:ring-2 hover:ring-[#00a884] transition cursor-pointer disabled:opacity-50"
            >
              {myAvatar ? (
                <img
                  src={myAvatar}
                  alt={currentUser.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                currentUser.username.charAt(0).toUpperCase()
              )}
            </button>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#e9edef] truncate">
                {currentUser.username}
              </p>
              <span className="flex items-center gap-1.5 text-[11px] text-[#8696a0]">
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                {uploadingAvatar ? "Updating photo..." : statusMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowPeople((prev) => !prev)}
              aria-label="New chat"
              title="New direct chat"
              className={`h-9 w-9 rounded-full flex items-center justify-center text-base transition cursor-pointer ${
                showPeople
                  ? "bg-[#00a884]/20 text-[#00a884]"
                  : "text-[#aebac1] hover:bg-[#2a3942]"
              }`}
            >
              💬
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#aebac1] hover:bg-[#2a3942] hover:text-[#e9edef] cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="md:hidden rounded-full h-8 w-8 flex items-center justify-center text-[#aebac1] hover:bg-[#2a3942] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {avatarError && (
          <p role="alert" className="px-4 py-1.5 text-xs text-rose-300 bg-[#202c33]">
            {avatarError}
          </p>
        )}

        {/* WhatsApp-style chat filter bar */}
        <div className="px-3 py-2 border-b border-[#222e35]">
          <label htmlFor="sidebar-chat-filter" className="sr-only">
            Search or start new chat
          </label>
          <input
            id="sidebar-chat-filter"
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search chats or channels"
            className="w-full rounded-lg bg-[#202c33] px-3.5 py-1.5 text-sm text-[#e9edef] placeholder:text-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
          />
        </div>

        <div className="flex-1 overflow-y-auto py-2 space-y-4">
          {showPeople && (
            <div className="mx-3 rounded-xl border border-[#2a3942] bg-[#202c33] p-2.5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00a884]">
                  New Direct Chat
                </p>
                <button
                  type="button"
                  onClick={() => setShowPeople(false)}
                  className="text-xs text-[#8696a0] hover:text-[#e9edef] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {users.length === 0 ? (
                <p className="text-xs text-[#8696a0]">No other users yet.</p>
              ) : (
                <ul className="space-y-1 max-h-48 overflow-y-auto">
                  {users.map((u) => {
                    const isOnline = onlineUserIds.has(u.id);
                    const uAvatar = resolveAssetUrl(u.avatarUrl);
                    return (
                      <li key={u.id}>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleStartDm(u.id)}
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-[#e9edef] hover:bg-[#2a3942] cursor-pointer disabled:opacity-50"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="relative shrink-0">
                              {uAvatar ? (
                                <img
                                  src={uAvatar}
                                  alt={u.username}
                                  className="h-7 w-7 rounded-full object-cover"
                                />
                              ) : (
                                <span className="h-7 w-7 rounded-full bg-[#2a3942] flex items-center justify-center text-xs font-semibold text-[#e9edef]">
                                  {u.username.charAt(0).toUpperCase()}
                                </span>
                              )}
                              <span
                                className={`absolute bottom-0 right-0 h-2 w-2 rounded-full ring-2 ring-[#202c33] ${
                                  isOnline ? "bg-[#00a884]" : "bg-[#667781]"
                                }`}
                              />
                            </span>
                            <span className="truncate font-medium">
                              {u.username}
                            </span>
                          </span>
                          <span className="text-[11px] text-[#00a884]">
                            Chat
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Direct Messages */}
          <section aria-label="Direct messages">
            <div className="flex items-center justify-between px-4 py-1">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#00a884]">
                Direct Messages
              </h2>
              <button
                type="button"
                onClick={() => setShowPeople((prev) => !prev)}
                className="text-xs font-medium text-[#8696a0] hover:text-[#e9edef] cursor-pointer"
              >
                + New
              </button>
            </div>

            {directs.length === 0 ? (
              <p className="px-4 py-2 text-xs text-[#8696a0]">
                No direct chats yet.
              </p>
            ) : (
              <ul>
                {directs.map((room) => {
                  const active = room.id === activeRoomId;
                  const isOnline =
                    room.otherUserId !== null &&
                    onlineUserIds.has(room.otherUserId);
                  const dmAvatar =
                    room.otherUserId !== null
                      ? resolveAssetUrl(userAvatarMap.get(room.otherUserId))
                      : null;

                  return (
                    <li key={room.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRoom(room.id);
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 transition cursor-pointer border-b border-[#222e35]/60 ${
                          active
                            ? "bg-[#2a3942]"
                            : "hover:bg-[#202c33]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {dmAvatar ? (
                              <img
                                src={dmAvatar}
                                alt={room.name}
                                className="h-11 w-11 rounded-full object-cover"
                              />
                            ) : (
                              <div className="h-11 w-11 rounded-full bg-[#2a3942] flex items-center justify-center text-sm font-semibold text-[#e9edef]">
                                {room.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span
                              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-[#111b21] ${
                                isOnline ? "bg-[#00a884]" : "bg-[#667781]"
                              }`}
                              title={isOnline ? "Online" : "Offline"}
                            />
                          </div>
                          <div className="text-left min-w-0">
                            <p className="text-sm font-medium text-[#e9edef] truncate">
                              {room.name}
                            </p>
                            <p className="text-xs text-[#8696a0]">
                              {isOnline ? "online" : "offline"}
                            </p>
                          </div>
                        </div>

                        {room.unread > 0 && (
                          <span className="shrink-0 min-w-5 h-5 rounded-full bg-[#00a884] px-1.5 flex items-center justify-center text-[11px] font-bold text-[#111b21]">
                            {room.unread}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Channels */}
          <section aria-label="Channels">
            <div className="flex items-center justify-between px-4 py-1">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#00a884]">
                Channels
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !showBrowse;
                    setShowBrowse(next);
                    if (next) onRefreshPublicRooms();
                  }}
                  className="text-xs font-medium text-[#8696a0] hover:text-[#e9edef] cursor-pointer"
                >
                  {showBrowse ? "Hide" : "Browse"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewRoom((prev) => !prev);
                    setRoomError(null);
                  }}
                  aria-label="Create channel"
                  title="Create channel"
                  className="h-6 w-6 rounded-full flex items-center justify-center text-sm font-semibold text-[#8696a0] hover:bg-[#2a3942] hover:text-[#e9edef] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {showNewRoom && (
              <form
                onSubmit={handleCreateSubmit}
                className="mx-3 my-2 rounded-xl border border-[#2a3942] bg-[#202c33] p-2.5 space-y-2"
              >
                <label htmlFor="new-room-name" className="sr-only">
                  Channel name
                </label>
                <input
                  id="new-room-name"
                  type="text"
                  value={newRoomName}
                  onChange={(e) => {
                    setNewRoomName(e.target.value);
                    if (roomError) setRoomError(null);
                  }}
                  placeholder="e.g. random"
                  minLength={2}
                  maxLength={30}
                  required
                  className="w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-2.5 py-1.5 text-sm text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-none"
                />
                {roomError && (
                  <p role="alert" className="text-xs text-rose-300">
                    {roomError}
                  </p>
                )}
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNewRoom(false)}
                    className="rounded-lg px-2.5 py-1 text-xs text-[#8696a0] hover:text-[#e9edef] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingRoom}
                    className="rounded-lg bg-[#00a884] px-3 py-1 text-xs font-semibold text-[#111b21] hover:bg-[#06cf9c] disabled:opacity-50 cursor-pointer"
                  >
                    {creatingRoom ? "Creating..." : "Create"}
                  </button>
                </div>
              </form>
            )}

            {showBrowse && (
              <div className="mx-3 my-2 rounded-xl border border-[#2a3942] bg-[#202c33] p-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8696a0] mb-2">
                  Public channels
                </p>
                {publicRooms.length === 0 ? (
                  <p className="text-xs text-[#8696a0]">
                    No other public channels right now.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {publicRooms.map((room) => (
                      <li
                        key={room.id}
                        className="flex items-center justify-between gap-2 text-xs text-[#e9edef]"
                      >
                        <div className="min-w-0">
                          <span className="font-medium truncate block">
                            #{room.name}
                          </span>
                          <span className="text-[11px] text-[#8696a0]">
                            {room._count.members}{" "}
                            {room._count.members === 1 ? "member" : "members"}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === room.id}
                          onClick={() => handleJoin(room.id)}
                          className="shrink-0 rounded-lg bg-[#00a884] px-2.5 py-1 text-xs font-semibold text-[#111b21] hover:bg-[#06cf9c] transition cursor-pointer disabled:opacity-50"
                        >
                          {busyId === room.id ? "Joining..." : "Join"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <ul>
              {channels.map((room) => {
                const active = room.id === activeRoomId;
                return (
                  <li key={room.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRoom(room.id);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 transition cursor-pointer border-b border-[#222e35]/60 ${
                        active ? "bg-[#2a3942]" : "hover:bg-[#202c33]"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="h-11 w-11 shrink-0 rounded-full bg-[#202c33] border border-[#2a3942] flex items-center justify-center text-base font-semibold text-[#00a884]">
                          #
                        </span>
                        <span className="text-left min-w-0">
                          <span className="block text-sm font-medium text-[#e9edef] truncate">
                            {room.name}
                          </span>
                          <span className="block text-xs text-[#8696a0]">
                            Group channel
                          </span>
                        </span>
                      </span>
                      {room.unread > 0 && (
                        <span className="shrink-0 min-w-5 h-5 rounded-full bg-[#00a884] px-1.5 flex items-center justify-center text-[11px] font-bold text-[#111b21]">
                          {room.unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </aside>
    </>
  );
}
