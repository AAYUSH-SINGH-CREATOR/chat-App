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
    <div className="border-t border-[#222e35] bg-[#202c33]">
      {uploadError && (
        <div role="alert" className="px-4 pt-2.5 text-xs text-rose-300">
          {uploadError}
        </div>
      )}

      {selectedFile && (
        <div className="px-3 sm:px-4 pt-2.5 flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#00a884]/40 bg-[#005c4b]/40 px-3 py-1.5 text-xs text-[#e9edef] max-w-full">
            <span aria-hidden="true">📎</span>
            <span className="truncate max-w-52 sm:max-w-xs">
              {selectedFile.name}
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              aria-label="Remove attachment"
              className="text-[#8696a0] hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="px-3 py-2.5 sm:px-4 flex items-center gap-2.5"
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
          className="h-11 w-11 shrink-0 rounded-full text-lg text-[#8696a0] hover:bg-[#2a3942] hover:text-[#e9edef] transition disabled:opacity-50 cursor-pointer flex items-center justify-center"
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
                ? "Add a caption..."
                : roomName
                  ? `Type a message to ${roomName}`
                  : "Type a message"
          }
          className="min-h-11 flex-1 rounded-full bg-[#2a3942] px-4 text-base text-[#e9edef] placeholder:text-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884] disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!canSubmit}
          aria-label={uploading ? "Sending" : "Send message"}
          className="h-11 w-11 shrink-0 rounded-full bg-[#00a884] text-[#111b21] font-bold flex items-center justify-center transition hover:bg-[#06cf9c] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {uploading ? "…" : "➤"}
        </button>
      </form>
    </div>
  );
}
