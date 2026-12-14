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

  const channels = rooms.filter((r) => !r.isDirect);
  const directs = rooms.filter((r) => r.isDirect);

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
    connected: { label: "Live", dot: "bg-emerald-400" },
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
        aria-label="Rooms and direct messages"
        className={`fixed inset-y-0 left-0 z-40 w-72 shrink-0 flex flex-col border-r border-slate-800 bg-slate-900 transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center font-bold text-white text-sm shadow-md shadow-indigo-500/20"
              aria-hidden="true"
            >
              C
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight text-slate-100 block">
                ChatApp
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="md:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Channels */}
          <section aria-label="Channels">
            <div className="flex items-center justify-between px-2 mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Channels
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = !showBrowse;
                    setShowBrowse(next);
                    if (next) onRefreshPublicRooms();
                  }}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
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
                  className="h-6 w-6 rounded-md flex items-center justify-center text-sm font-semibold text-slate-400 hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {showNewRoom && (
              <form
                onSubmit={handleCreateSubmit}
                className="mb-3 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 space-y-2"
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
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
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
                    className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingRoom}
                    className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                  >
                    {creatingRoom ? "Creating..." : "Create"}
                  </button>
                </div>
              </form>
            )}

            <ul className="space-y-0.5">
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
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition cursor-pointer ${
                        active
                          ? "bg-indigo-600/20 text-indigo-200 font-medium border border-indigo-500/30"
                          : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-slate-500 font-normal">#</span>
                        <span className="truncate">{room.name}</span>
                      </span>
                      {room.unread > 0 && (
                        <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {room.unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            {showBrowse && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Public rooms to join
                </p>
                {publicRooms.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No other public rooms right now.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {publicRooms.map((room) => (
                      <li
                        key={room.id}
                        className="flex items-center justify-between gap-2 text-xs text-slate-300"
                      >
                        <div className="min-w-0">
                          <span className="font-medium truncate block">
                            #{room.name}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {room._count.members}{" "}
                            {room._count.members === 1 ? "member" : "members"}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === room.id}
                          onClick={() => handleJoin(room.id)}
                          className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-600 hover:text-white transition cursor-pointer disabled:opacity-50"
                        >
                          {busyId === room.id ? "Joining..." : "Join"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Direct Messages */}
          <section aria-label="Direct messages">
            <div className="flex items-center justify-between px-2 mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Direct Messages
              </h2>
              <button
                type="button"
                onClick={() => setShowPeople((prev) => !prev)}
                aria-label="Start direct message"
                title="Start direct message"
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
              >
                {showPeople ? "Hide" : "+ New"}
              </button>
            </div>

            {showPeople && (
              <div className="mb-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  People
                </p>
                {users.length === 0 ? (
                  <p className="text-xs text-slate-500">No other users yet.</p>
                ) : (
                  <ul className="space-y-1 max-h-44 overflow-y-auto">
                    {users.map((u) => {
                      const isOnline = onlineUserIds.has(u.id);
                      const uAvatar = resolveAssetUrl(u.avatarUrl);
                      return (
                        <li key={u.id}>
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleStartDm(u.id)}
                            className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="relative shrink-0">
                                {uAvatar ? (
                                  <img
                                    src={uAvatar}
                                    alt={u.username}
                                    className="h-5 w-5 rounded-full object-cover"
                                  />
                                ) : (
                                  <span className="h-5 w-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-semibold text-indigo-300">
                                    {u.username.charAt(0).toUpperCase()}
                                  </span>
                                )}
                                <span
                                  className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-slate-950 ${
                                    isOnline ? "bg-emerald-400" : "bg-slate-600"
                                  }`}
                                />
                              </span>
                              <span className="truncate">{u.username}</span>
                            </span>
                            <span className="text-[11px] text-indigo-400">
                              Message
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {directs.length === 0 ? (
              <p className="px-3 text-xs text-slate-500">
                No direct messages yet.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {directs.map((room) => {
                  const active = room.id === activeRoomId;
                  const isOnline =
                    room.otherUserId !== null &&
                    onlineUserIds.has(room.otherUserId);

                  return (
                    <li key={room.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRoom(room.id);
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition cursor-pointer ${
                          active
                            ? "bg-indigo-600/20 text-indigo-200 font-medium border border-indigo-500/30"
                            : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              isOnline ? "bg-emerald-400" : "bg-slate-600"
                            }`}
                            title={isOnline ? "Online" : "Offline"}
                          />
                          <span className="truncate">{room.name}</span>
                        </span>
                        {room.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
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
        </div>

        <div className="border-t border-slate-800 p-3 bg-slate-900/95 space-y-2">
          {avatarError && (
            <p role="alert" className="text-[11px] text-rose-300 px-1">
              {avatarError}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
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
                title="Change avatar (JPEG, PNG, WebP up to 2 MB)"
                aria-label="Change avatar"
                className="relative h-9 w-9 shrink-0 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-semibold text-indigo-200 overflow-hidden hover:ring-2 hover:ring-indigo-400 transition cursor-pointer disabled:opacity-50"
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
                <p className="text-xs font-semibold text-slate-100 truncate">
                  @{currentUser.username}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {uploadingAvatar ? "Uploading avatar..." : currentUser.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
