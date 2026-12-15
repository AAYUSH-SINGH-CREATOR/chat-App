import { useId, useState, type FormEvent } from "react";
import { loginUser, registerUser } from "../lib/api";
import type { AuthResponse } from "../types";

type AuthMode = "login" | "register";

interface AuthFormProps {
  onSuccess: (auth: AuthResponse) => void;
}

export default function AuthForm({ onSuccess }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const formId = useId();
  const headingId = `${formId}-heading`;
  const usernameId = `${formId}-username`;
  const emailId = `${formId}-email`;
  const passwordId = `${formId}-password`;
  const passwordHintId = `${formId}-password-hint`;

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const cleanEmail = email.trim();
    const cleanUsername = username.trim();

    if (mode === "register") {
      if (cleanUsername.length < 3 || cleanUsername.length > 20) {
        setError("Username must be 3-20 characters");
        return;
      }
      if (!/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
        setError("Username can only use letters, numbers and _");
        return;
      }
      if (password.length < 6 || password.length > 72) {
        setError("Password must be 6-72 characters");
        return;
      }
    }
    if (!cleanEmail || !password) {
      setError("Email and password are required");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const auth =
        mode === "login"
          ? await loginUser({ email: cleanEmail, password })
          : await registerUser({
              username: cleanUsername,
              email: cleanEmail,
              password,
            });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#111b21] text-[#e9edef] flex flex-col">
      {/* Classic WhatsApp Web top green accent band */}
      <div className="h-36 sm:h-44 bg-[#00a884] shrink-0 flex items-center justify-center px-4">
        <div className="w-full max-w-md flex items-center gap-3 text-[#111b21]">
          <div
            className="h-10 w-10 rounded-full bg-[#111b21]/15 flex items-center justify-center text-xl font-bold"
            aria-hidden="true"
          >
            💬
          </div>
          <span className="text-lg font-semibold tracking-wide uppercase text-white">
            WhatsApp Web
          </span>
        </div>
      </div>

      <div className="flex-1 flex items-start justify-center px-4 -mt-12 sm:-mt-16 pb-8">
        <div className="w-full max-w-md rounded-xl border border-[#222e35] bg-[#202c33] p-6 sm:p-8 shadow-2xl">
          <div className="mb-6">
            <h1 id={headingId} className="text-xl font-semibold text-[#e9edef]">
              {mode === "login" ? "Sign in to your account" : "Create account"}
            </h1>
            <p className="text-sm text-[#8696a0] mt-1">
              {mode === "login"
                ? "Connect with channels and direct messages"
                : "Choose a handle to start messaging"}
            </p>
          </div>

          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#111b21] p-1 mb-6 border border-[#2a3942]"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`min-h-11 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-[#00a884] text-[#111b21] font-semibold"
                  : "text-[#8696a0] hover:text-[#e9edef]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`min-h-11 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                mode === "register"
                  ? "bg-[#00a884] text-[#111b21] font-semibold"
                  : "text-[#8696a0] hover:text-[#e9edef]"
              }`}
            >
              Create account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            aria-labelledby={headingId}
            className="space-y-4"
          >
            {mode === "register" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={usernameId}
                  className="text-sm font-medium text-[#d1d7db]"
                >
                  Username
                </label>
                <input
                  id={usernameId}
                  name="username"
                  type="text"
                  autoComplete="nickname"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="aayush_01"
                  className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
                />
                <p className="text-xs text-[#8696a0]">
                  3–20 characters: letters, numbers, and underscores.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={emailId}
                className="text-sm font-medium text-[#d1d7db]"
              >
                Email
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@example.com"
                className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={passwordId}
                  className="text-sm font-medium text-[#d1d7db]"
                >
                  Password
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs font-medium text-[#00a884] hover:text-[#25d366] px-2 py-1 rounded cursor-pointer"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id={passwordId}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={mode === "register" ? 6 : undefined}
                enterKeyHint="done"
                required
                aria-describedby={
                  mode === "register" ? passwordHintId : undefined
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="••••••••"
                className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
              />
              {mode === "register" && (
                <p id={passwordHintId} className="text-xs text-[#8696a0]">
                  At least 6 characters.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 min-h-12 w-full rounded-lg bg-[#00a884] px-4 font-semibold text-[#111b21] transition hover:bg-[#06cf9c] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
