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
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 shadow-2xl shadow-indigo-950/30">
        <div className="flex items-center gap-3 mb-6">
          <div
            className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-indigo-500/25"
            aria-hidden="true"
          >
            C
          </div>
          <div>
            <h1 id={headingId} className="text-xl font-semibold tracking-tight">
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="text-sm text-slate-400">
              {mode === "login"
                ? "Sign in to join the global chat"
                : "Pick a username and start chatting"}
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1 mb-6 border border-slate-800"
          role="tablist"
          aria-label="Authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => switchMode("login")}
            className={`min-h-11 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              mode === "login"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => switchMode("register")}
            className={`min-h-11 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              mode === "register"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Create account
          </button>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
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
                className="text-sm font-medium text-slate-200"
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
                className="min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500"
              />
              <p className="text-xs text-slate-400">
                3–20 characters: letters, numbers, and underscores.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={emailId}
              className="text-sm font-medium text-slate-200"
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
              className="min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={passwordId}
                className="text-sm font-medium text-slate-200"
              >
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300 px-2 py-1 rounded cursor-pointer"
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
              className="min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-offset-0 focus:outline-indigo-500"
            />
            {mode === "register" && (
              <p id={passwordHintId} className="text-xs text-slate-400">
                At least 6 characters.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 min-h-12 w-full rounded-xl bg-indigo-600 px-4 font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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
  );
}
