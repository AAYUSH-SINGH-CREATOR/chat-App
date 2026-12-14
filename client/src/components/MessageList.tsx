import { useEffect, useRef, useState, type FormEvent } from "react";
import { resolveAssetUrl } from "../lib/api";
import { REACTIONS, type Message, type ReactionEmoji, type Room } from "../types";

interface MessageListProps {
  room: Room | null;
  messages: Message[];
  currentUserId: number;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  typingUsernames: string[];
  onLoadMore: () => void;
  onEditMessage: (messageId: number, text: string) => void;
  onDeleteMessage: (messageId: number) => void;
  onToggleReaction: (messageId: number, emoji: ReactionEmoji) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitial(username: string): string {
  return username.trim().charAt(0).toUpperCase() || "?";
}

function formatTypingText(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} is typing...`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing...`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more are typing...`;
}

function groupReactions(
  reactions: Message["reactions"],
  currentUserId: number
): Array<{ emoji: ReactionEmoji; count: number; reactedByMe: boolean }> {
  const map = new Map<string, { count: number; reactedByMe: boolean }>();
  for (const r of reactions) {
    const entry = map.get(r.emoji) ?? { count: 0, reactedByMe: false };
    entry.count += 1;
    if (r.userId === currentUserId) entry.reactedByMe = true;
    map.set(r.emoji, entry);
  }
  return Array.from(map.entries()).map(([emoji, info]) => ({
    emoji: emoji as ReactionEmoji,
    ...info,
  }));
}

export default function MessageList({
  room,
  messages,
  currentUserId,
  loading,
  hasMore,
  loadingMore,
  typingUsernames,
  onLoadMore,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevLastIdRef = useRef<number | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [pickerMessageId, setPickerMessageId] = useState<number | null>(null);

  useEffect(() => {
    const lastId = messages[messages.length - 1]?.id ?? null;
    if (lastId !== null && lastId !== prevLastIdRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevLastIdRef.current = lastId;
  }, [messages]);

  useEffect(() => {
    if (typingUsernames.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [typingUsernames.length]);

  const startEdit = (msg: Message) => {
    setEditingId(msg.id);
    setEditText(msg.text);
    setPickerMessageId(null);
  };

  const submitEdit = (e: FormEvent<HTMLFormElement>, messageId: number) => {
    e.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed) return;
    onEditMessage(messageId, trimmed);
    setEditingId(null);
    setEditText("");
  };

  if (!room) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
        <p className="text-sm font-medium text-slate-200">
          Select a channel or direct message
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Pick a conversation from the sidebar to start chatting.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        <div className="h-14 w-2/3 rounded-2xl bg-slate-800/60 animate-pulse" />
        <div className="h-14 w-1/2 ml-auto rounded-2xl bg-indigo-900/40 animate-pulse" />
        <div className="h-14 w-3/5 rounded-2xl bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
          <div className="h-12 w-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-xl mb-3">
            💬
          </div>
          <p className="text-sm font-medium text-slate-200">
            {room.isDirect
              ? `Start a conversation with ${room.name}`
              : `Welcome to #${room.name}`}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            No messages here yet. Say hello below!
          </p>
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 space-y-3"
          aria-live="polite"
          aria-label="Chat messages"
        >
          {hasMore && (
            <div className="flex justify-center pb-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-full border border-slate-700 bg-slate-900 px-4 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? "Loading older..." : "Load older messages"}
              </button>
            </div>
          )}

          {messages.map((msg) => {
            const isMine = msg.userId === currentUserId;
            const senderName = msg.user?.username ?? "Unknown";
            const senderAvatar = resolveAssetUrl(msg.user?.avatarUrl);
            const fileUrl = resolveAssetUrl(msg.fileUrl);
            const isDeleted = Boolean(msg.deletedAt);
            const groupedReactions = groupReactions(
              msg.reactions ?? [],
              currentUserId
            );

            return (
              <div
                key={msg.id}
                className={`group flex items-end gap-2.5 ${
                  isMine ? "justify-end" : "justify-start"
                }`}
              >
                {!isMine && (
                  <div
                    className="h-8 w-8 shrink-0 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-indigo-300 overflow-hidden"
                    aria-hidden="true"
                  >
                    {senderAvatar ? (
                      <img
                        src={senderAvatar}
                        alt={senderName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitial(senderName)
                    )}
                  </div>
                )}

                <div
                  className={`flex flex-col max-w-[82%] sm:max-w-[68%] ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`relative rounded-2xl px-3.5 py-2.5 shadow-sm ${
                      isDeleted
                        ? "bg-slate-900/80 text-slate-500 border border-slate-800 italic"
                        : isMine
                          ? "bg-indigo-600 text-white rounded-br-sm"
                          : "bg-slate-800/90 text-slate-100 border border-slate-700/70 rounded-bl-sm"
                    }`}
                  >
                    {!isMine && !isDeleted && (
                      <div className="text-xs font-semibold text-indigo-300 mb-1">
                        {senderName}
                      </div>
                    )}

                    {isDeleted ? (
                      <p className="text-sm">This message was deleted</p>
                    ) : editingId === msg.id ? (
                      <form
                        onSubmit={(e) => submitEdit(e, msg.id)}
                        className="space-y-2 min-w-48 sm:min-w-64"
                      >
                        <input
                          type="text"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          maxLength={2000}
                          autoFocus
                          className="w-full rounded-lg border border-indigo-300/40 bg-slate-950/60 px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-white"
                        />
                        <div className="flex justify-end gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md px-2 py-1 text-indigo-100 hover:bg-indigo-500/40 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-md bg-white px-2.5 py-1 font-medium text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        {fileUrl && (
                          <div className="mb-2">
                            {msg.fileType?.startsWith("image/") ? (
                              <a
                                href={fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block overflow-hidden rounded-xl border border-white/10"
                              >
                                <img
                                  src={fileUrl}
                                  alt={msg.fileName ?? "Attachment"}
                                  className="max-h-64 w-auto object-contain bg-slate-950/40"
                                />
                              </a>
                            ) : (
                              <a
                                href={fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs border transition ${
                                  isMine
                                    ? "bg-indigo-700/60 border-indigo-400/30 hover:bg-indigo-700"
                                    : "bg-slate-900/70 border-slate-700 hover:bg-slate-900"
                                }`}
                              >
                                <span aria-hidden="true">📎</span>
                                <span className="min-w-0 flex-1">
                                  <span className="block font-medium truncate">
                                    {msg.fileName ?? "Download file"}
                                  </span>
                                  {msg.fileSize ? (
                                    <span className="text-[11px] opacity-75">
                                      {formatBytes(msg.fileSize)}
                                    </span>
                                  ) : null}
                                </span>
                              </a>
                            )}
                          </div>
                        )}

                        {msg.text && (
                          <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}
                      </>
                    )}

                    <div
                      className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] ${
                        isDeleted
                          ? "text-slate-600"
                          : isMine
                            ? "text-indigo-200"
                            : "text-slate-400"
                      }`}
                    >
                      {msg.editedAt && !isDeleted && <span>(edited)</span>}
                      <span>{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>

                  {/* Reactions + hover/tap action bar */}
                  {!isDeleted && (
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {groupedReactions.map((r) => (
                        <button
                          key={r.emoji}
                          type="button"
                          onClick={() => onToggleReaction(msg.id, r.emoji)}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs border transition cursor-pointer ${
                            r.reactedByMe
                              ? "bg-indigo-600/30 border-indigo-500 text-indigo-100"
                              : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          <span>{r.emoji}</span>
                          <span className="text-[11px]">{r.count}</span>
                        </button>
                      ))}

                      <div className="relative flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() =>
                            setPickerMessageId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                          aria-label="Add reaction"
                          title="Add reaction"
                          className="rounded-full border border-slate-800 bg-slate-900/90 px-2 py-0.5 text-xs text-slate-400 hover:text-slate-100 hover:border-slate-700 cursor-pointer"
                        >
                          ☺+
                        </button>

                        {isMine && editingId !== msg.id && (
                          <>
                            {msg.text && (
                              <button
                                type="button"
                                onClick={() => startEdit(msg)}
                                className="rounded-md px-1.5 py-0.5 text-[11px] text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteMessage(msg.id)}
                              className="rounded-md px-1.5 py-0.5 text-[11px] text-rose-400 hover:text-rose-200 hover:bg-rose-950/60 cursor-pointer"
                            >
                              Delete
                            </button>
                          </>
                        )}

                        {pickerMessageId === msg.id && (
                          <div className="absolute bottom-7 left-0 z-20 flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-xl">
                            {REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  onToggleReaction(msg.id, emoji);
                                  setPickerMessageId(null);
                                }}
                                className="rounded-lg p-1 text-base hover:bg-slate-800 cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      )}

      {typingUsernames.length > 0 && (
        <div
          className="px-4 sm:px-6 py-1.5 text-xs text-slate-400 italic"
          aria-live="polite"
        >
          {formatTypingText(typingUsernames)}
        </div>
      )}
    </div>
  );
}
