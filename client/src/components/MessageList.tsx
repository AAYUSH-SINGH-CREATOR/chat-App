import { useEffect, useRef } from "react";
import type { Message } from "../types";

interface MessageListProps {
  messages: Message[];
  currentUserId: number;
  loading: boolean;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getInitial(username: string): string {
  return username.trim().charAt(0).toUpperCase() || "?";
}

export default function MessageList({
  messages,
  currentUserId,
  loading,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        <div className="h-14 w-2/3 rounded-2xl bg-slate-800/60 animate-pulse" />
        <div className="h-14 w-1/2 ml-auto rounded-2xl bg-indigo-900/40 animate-pulse" />
        <div className="h-14 w-3/5 rounded-2xl bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
        <div className="h-12 w-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-xl mb-3">
          💬
        </div>
        <p className="text-sm font-medium text-slate-200">No messages yet</p>
        <p className="text-xs text-slate-400 mt-1">
          Send a message below to start the conversation.
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-3"
      aria-live="polite"
      aria-label="Chat messages"
    >
      {messages.map((msg) => {
        const isMine = msg.userId === currentUserId;
        const senderName = msg.user?.username ?? "Unknown";

        return (
          <div
            key={msg.id}
            className={`flex items-end gap-2.5 ${
              isMine ? "justify-end" : "justify-start"
            }`}
          >
            {!isMine && (
              <div
                className="h-8 w-8 shrink-0 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-indigo-300"
                aria-hidden="true"
              >
                {getInitial(senderName)}
              </div>
            )}

            <div
              className={`max-w-[78%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 shadow-sm ${
                isMine
                  ? "bg-indigo-600 text-white rounded-br-sm"
                  : "bg-slate-800/90 text-slate-100 border border-slate-700/70 rounded-bl-sm"
              }`}
            >
              {!isMine && (
                <div className="text-xs font-semibold text-indigo-300 mb-0.5">
                  {senderName}
                </div>
              )}
              <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                {msg.text}
              </p>
              <div
                className={`text-[11px] mt-1 text-right ${
                  isMine ? "text-indigo-200" : "text-slate-400"
                }`}
              >
                {formatTime(msg.createdAt)}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
