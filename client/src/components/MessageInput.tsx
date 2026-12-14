import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";

interface MessageInputProps {
  roomName?: string;
  onSend: (text: string) => void;
  onUploadFile: (file: File, caption: string) => Promise<void>;
  onTypingChange: (isTyping: boolean) => void;
  disabled?: boolean;
}

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
];

export default function MessageInput({
  roomName,
  onSend,
  onUploadFile,
  onTypingChange,
  disabled = false,
}: MessageInputProps) {
  const [text, setText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError("Allowed: JPG, PNG, GIF, WebP, PDF, or TXT");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("File must be 5 MB or less");
      return;
    }

    setUploadError(null);
    setSelectedFile(file);
  };

  const submitMessage = async () => {
    if (disabled || uploading) return;
    const trimmed = text.trim();

    if (selectedFile) {
      stopTyping();
      setUploading(true);
      setUploadError(null);
      try {
        await onUploadFile(selectedFile, trimmed);
        setSelectedFile(null);
        setText("");
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : "Failed to upload file"
        );
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!trimmed) return;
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
    void submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const canSubmit =
    !disabled && !uploading && (Boolean(selectedFile) || Boolean(text.trim()));

  return (
    <div className="border-t border-slate-800 bg-slate-900/90">
      {uploadError && (
        <div
          role="alert"
          className="px-4 pt-2.5 text-xs text-rose-300"
        >
          {uploadError}
        </div>
      )}

      {selectedFile && (
        <div className="px-3 sm:px-4 pt-2.5 flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-200 max-w-full">
            <span aria-hidden="true">📎</span>
            <span className="truncate max-w-52 sm:max-w-xs">
              {selectedFile.name}
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              aria-label="Remove attachment"
              className="text-indigo-300 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 flex items-center gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_TYPES.join(",")}
          className="hidden"
          onChange={handleFileSelect}
        />
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach file"
          title="Attach image, PDF, or TXT (max 5 MB)"
          className="min-h-12 min-w-12 rounded-xl border border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50 cursor-pointer flex items-center justify-center"
        >
          📎
        </button>

        <label htmlFor="chat-message-input" className="sr-only">
          Message
        </label>
        <input
          id="chat-message-input"
          name="message"
          type="text"
          maxLength={2000}
          enterKeyHint="send"
          disabled={disabled || uploading}
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={stopTyping}
          placeholder={
            disabled
              ? "Connecting to chat..."
              : selectedFile
                ? "Add an optional caption..."
                : roomName
                  ? `Message ${roomName}`
                  : "Write a message..."
          }
          className="min-h-12 flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-4 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!canSubmit}
          className="min-h-12 px-4 sm:px-5 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {uploading ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}
