import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { resolveAssetUrl, searchUsers } from "../lib/api";
import type { DirectoryUser, Room, User } from "../types";

interface SidebarProps {
  token: string;
  currentUser: User;
  rooms: Room[];
  activeRoomId: number | null;
  onlineUserIds: Set<number>;
  connectionState: "connecting" | "connected" | "disconnected";
  isOpen: boolean;
  onClose: () => void;
  onSelectRoom: (roomId: number) => void;
  onOpenDirect: (userId: number) => Promise<void>;
  onUploadAvatar: (file: File) => Promise<void>;
  onLogout: () => void;
}

export default function Sidebar({
  token,
  currentUser,
  rooms,
  activeRoomId,
  onlineUserIds,
  connectionState,
  isOpen,
  onClose,
  onSelectRoom,
  onOpenDirect,
  onUploadAvatar,
  onLogout,
}: SidebarProps) {
  const [filterText, setFilterText] = useState("");
  const [peopleQuery, setPeopleQuery] = useState("");
  const [people, setPeople] = useState<DirectoryUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showPeople, setShowPeople] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  useEffect(() => {
    const q = peopleQuery.trim();
    if (!showPeople || q.length < 2) {
      setPeople([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setSearchError(null);
    const timer = window.setTimeout(() => {
      searchUsers(token, q)
        .then((results) => {
          if (!cancelled) setPeople(results);
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setPeople([]);
            setSearchError(error instanceof Error ? error.message : "Search failed");
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [peopleQuery, showPeople, token]);

  const q = filterText.trim().toLowerCase();
  const directs = rooms.filter((room) => room.isDirect && room.name.toLowerCase().includes(q));
  const channels = rooms.filter((room) => !room.isDirect && room.name.toLowerCase().includes(q));

  const handleStartDm = async (userId: number) => {
    setBusyId(userId);
    try {
      await onOpenDirect(userId);
      setShowPeople(false);
      setPeopleQuery("");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Could not open chat");
    } finally {
      setBusyId(null);
    }
  };

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError("Profile photo must be 2 MB or less");
      return;
    }
    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      await onUploadAvatar(file);
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Could not update profile photo");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const statusLabel = {
    connected: "Connected",
    connecting: "Connecting…",
    disconnected: "Offline",
  }[connectionState];
  const myAvatar = resolveAssetUrl(currentUser.avatarUrl);

  const roomButton = (room: Room) => {
    const active = room.id === activeRoomId;
    const online = room.otherUserId !== null && onlineUserIds.has(room.otherUserId);
    const avatar = resolveAssetUrl(room.avatarUrl);
    return (
      <li key={room.id}>
        <button
          type="button"
          onClick={() => { onSelectRoom(room.id); onClose(); }}
          className={`group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${active ? "bg-emerald-400/10 ring-1 ring-emerald-300/15" : "hover:bg-white/[0.045]"}`}
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#24342f] text-sm font-semibold text-emerald-200">
            {room.isDirect && avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : room.isDirect ? room.name.slice(0, 1).toUpperCase() : "#"}
            {room.isDirect && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#111916] ${online ? "bg-emerald-400" : "bg-slate-600"}`} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-[#edf4ef]">{room.isDirect ? room.name : `# ${room.name}`}</span>
            <span className="mt-0.5 block truncate text-xs text-[#87978e]">{room.isDirect ? (online ? "Active now" : "Direct message") : "Group conversation"}</span>
          </span>
          {room.unread > 0 && <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-emerald-400 px-1.5 text-[10px] font-bold text-[#102018]">{room.unread}</span>}
        </button>
      </li>
    );
  };

  return (
    <>
      {isOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden" onClick={onClose} />}
      <aside aria-label="Chats" className={`fixed inset-y-0 left-0 z-40 flex w-[340px] max-w-[88vw] shrink-0 flex-col border-r border-white/[0.07] bg-[#111916] transition-transform duration-200 md:static md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarChange} />
            <button type="button" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()} title="Change profile photo" className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-300/15 text-sm font-semibold text-emerald-100 ring-1 ring-white/10">
              {myAvatar ? <img src={myAvatar} alt={currentUser.username} className="h-full w-full object-cover" /> : currentUser.username.slice(0, 1).toUpperCase()}
            </button>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-[#edf4ef]">{currentUser.username}</p><p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#87978e]"><span className={`h-1.5 w-1.5 rounded-full ${connectionState === "connected" ? "bg-emerald-400" : connectionState === "connecting" ? "animate-pulse bg-amber-300" : "bg-rose-400"}`} />{uploadingAvatar ? "Updating photo…" : statusLabel}</p></div>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setShowPeople((value) => !value)} aria-label="Start a direct message" title="New message" className={`grid h-9 w-9 place-items-center rounded-full text-lg transition ${showPeople ? "bg-emerald-300/15 text-emerald-200" : "text-[#a6b5ad] hover:bg-white/[0.06]"}`}>＋</button>
            <button type="button" onClick={onLogout} className="rounded-lg px-2.5 py-2 text-xs text-[#9aaba2] hover:bg-white/[0.06] hover:text-white">Sign out</button>
            <button type="button" onClick={onClose} aria-label="Close chats" className="ml-1 grid h-8 w-8 place-items-center rounded-full text-[#9aaba2] hover:bg-white/[0.06] md:hidden">✕</button>
          </div>
        </div>

        {avatarError && <p role="alert" className="px-5 py-2 text-xs text-rose-300">{avatarError}</p>}

        {showPeople && <section className="border-b border-white/[0.07] bg-white/[0.02] p-4">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold text-[#edf4ef]">Start a conversation</h2><p className="mt-0.5 text-xs text-[#87978e]">Find people by username</p></div><button type="button" onClick={() => { setShowPeople(false); setPeopleQuery(""); }} aria-label="Close people search" className="text-[#87978e] hover:text-white">✕</button></div>
          <label htmlFor="people-search" className="sr-only">Search usernames</label>
          <input id="people-search" type="search" autoFocus value={peopleQuery} onChange={(event) => setPeopleQuery(event.target.value)} placeholder="Type at least 2 characters" className="w-full rounded-xl border border-white/[0.08] bg-[#0b110f] px-3.5 py-2.5 text-sm text-white placeholder:text-[#617168] outline-none transition focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-300/10" />
          <div className="mt-2 max-h-52 overflow-y-auto">
            {peopleQuery.trim().length < 2 ? <p className="px-1 py-2 text-xs text-[#718078]">Search uses usernames only.</p> : searching ? <p className="px-1 py-2 text-xs text-[#87978e]">Searching…</p> : searchError ? <p role="alert" className="px-1 py-2 text-xs text-rose-300">{searchError}</p> : people.length === 0 ? <p className="px-1 py-2 text-xs text-[#87978e]">No usernames found.</p> : <ul className="space-y-1">{people.map((person) => {
              const avatar = resolveAssetUrl(person.avatarUrl);
              return <li key={person.id}><button type="button" disabled={busyId === person.id} onClick={() => void handleStartDm(person.id)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.06] disabled:opacity-50"><span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-300/15 text-xs font-semibold text-emerald-100">{avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : person.username.slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1 truncate text-sm text-[#e5eee8]">{person.username}</span><span className="text-xs text-emerald-200">{busyId === person.id ? "Opening…" : "Message"}</span></button></li>;
            })}</ul>}
          </div>
        </section>}

        <div className="border-b border-white/[0.07] px-4 py-3">
          <label htmlFor="chat-filter" className="sr-only">Filter conversations</label>
          <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#718078]">⌕</span><input id="chat-filter" type="search" value={filterText} onChange={(event) => setFilterText(event.target.value)} placeholder="Filter conversations" className="w-full rounded-xl bg-white/[0.045] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#718078] outline-none transition focus:bg-white/[0.07] focus:ring-1 focus:ring-emerald-300/30" /></div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <section aria-label="Direct messages"><div className="mb-2 flex items-center justify-between px-2"><h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#718078]">Direct messages</h2><span className="text-[10px] text-[#617168]">{directs.length}</span></div>
            {directs.length ? <ul className="space-y-1">{directs.map(roomButton)}</ul> : <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-4 text-center"><p className="text-xs text-[#87978e]">No direct conversations yet.</p><button type="button" onClick={() => setShowPeople(true)} className="mt-2 text-xs font-medium text-emerald-200 hover:text-emerald-100">Find someone to message</button></div>}
          </section>
          {channels.length > 0 && <section aria-label="Your rooms"><div className="mb-2 flex items-center justify-between px-2"><h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#718078]">Your rooms</h2><span className="text-[10px] text-[#617168]">{channels.length}</span></div><ul className="space-y-1">{channels.map(roomButton)}</ul></section>}
          {q && directs.length === 0 && channels.length === 0 && <p className="px-2 text-center text-xs text-[#87978e]">No conversations match “{filterText}”.</p>}
        </div>
        <div className="border-t border-white/[0.07] px-5 py-3 text-[11px] text-[#617168]">Messages stay in sync across your devices.</div>
      </aside>
    </>
  );
}
