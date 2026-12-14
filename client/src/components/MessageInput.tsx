import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

interface MessageInputProps {
  roomName?: string;
  onSend: (text: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  disabled?: boolean;
}

export default function MessageInput({
  roomName,
  onSend,
  onTypingChange,
  disabled = false,
}: MessageInputProps) {
  const [text, setText] = useState("");
  const typingTimeoutRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);

  const stopTyping = () => {
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current) {
        onTypingChange(false);
      }
    };
  }, [onTypingChange]);

  const submitMessage = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    stopTyping();
    onSend(trimmed);
    setText("");
  };

  const handleChange = (value: string) => {
    setText(value);
    if (disabled) return;

    if (!value.trim()) {
      stopTyping();
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingChange(true);
    }

    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      isTypingRef.current = false;
      onTypingChange(false);
      typingTimeoutRef.current = null;
    }, 1500);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-slate-800 bg-slate-900/90 p-3 sm:p-4 flex items-center gap-2.5"
    >
      <label htmlFor="chat-message-input" className="sr-only">
        Message
      </label>
      <input
        id="chat-message-input"
        name="message"
        type="text"
        enterKeyHint="send"
        disabled={disabled}
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={stopTyping}
        placeholder={
          disabled
            ? "Connecting to chat..."
            : roomName
              ? `Message ${roomName}`
              : "Write a message..."
        }
        className="min-h-12 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-4 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500 disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="min-h-12 px-5 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        Send
      </button>
    </form>
  );
}
