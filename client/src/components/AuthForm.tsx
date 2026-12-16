import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { loginUser, registerUser, sendOtp } from "../lib/api";
import type { AuthResponse } from "../types";

type AuthMode = "login" | "register";
type RegisterStep = "phone" | "verify";

interface AuthFormProps {
  onSuccess: (auth: AuthResponse) => void;
}

const PHONE_REGEX = /^\+[1-9]\d{9,14}$/;
const OTP_REGEX = /^\d{6}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;
const RESEND_SECONDS = 60;

export default function AuthForm({ onSuccess }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [registerStep, setRegisterStep] = useState<RegisterStep>("phone");

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const otpAbortRef = useRef<AbortController | null>(null);

  const formId = useId();
  const headingId = `${formId}-heading`;
  const phoneId = `${formId}-phone`;
  const phoneHintId = `${formId}-phone-hint`;
  const otpId = `${formId}-otp`;
  const otpHintId = `${formId}-otp-hint`;
  const usernameId = `${formId}-username`;
  const passwordId = `${formId}-password`;
  const passwordHintId = `${formId}-password-hint`;

  const stopWebOtp = useCallback(() => {
    if (otpAbortRef.current) {
      otpAbortRef.current.abort();
      otpAbortRef.current = null;
    }
  }, []);

  const startWebOtp = useCallback(() => {
    if (typeof window === "undefined" || !("OTPCredential" in window)) {
      return;
    }

    stopWebOtp();
    const ac = new AbortController();
    otpAbortRef.current = ac;

    navigator.credentials
      .get({
        otp: { transport: ["sms"] },
        signal: ac.signal,
      } as CredentialRequestOptions)
      .then((cred) => {
        const otpCred = cred as { code?: string } | null;
        if (otpCred?.code) {
          setCode(otpCred.code.replace(/\D/g, "").slice(0, 6));
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
      });
  }, [stopWebOtp]);

  useEffect(() => {
    if (mode === "register" && registerStep === "verify") {
      startWebOtp();
      return () => stopWebOtp();
    }
    stopWebOtp();
  }, [mode, registerStep, startWebOtp, stopWebOtp]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const switchMode = (nextMode: AuthMode) => {
    stopWebOtp();
    setMode(nextMode);
    setRegisterStep("phone");
    setError(null);
    setStatusMessage(null);
    setCode("");
  };

  const normalizePhone = (value: string) => value.trim().replace(/[\s-]/g, "");

  const handleSendOtp = async (e?: FormEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();
    if (submitting) return;

    const cleanPhone = normalizePhone(phone);
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError("Enter a valid mobile number with country code (e.g. +919876543210)");
      return;
    }

    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      await sendOtp(cleanPhone);
      setPhone(cleanPhone);
      setRegisterStep("verify");
      setResendCooldown(RESEND_SECONDS);
      setStatusMessage(`Verification code sent to ${cleanPhone}`);
      startWebOtp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send SMS code");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const cleanPhone = normalizePhone(phone);
    if (!PHONE_REGEX.test(cleanPhone)) {
      setError("Enter a valid mobile number with country code (e.g. +919876543210)");
      return;
    }
    if (!password) {
      setError("Password is required");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const auth = await loginUser({ phone: cleanPhone, password });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    stopWebOtp();

    const cleanPhone = normalizePhone(phone);
    const cleanCode = code.trim();
    const cleanUsername = username.trim();

    if (!OTP_REGEX.test(cleanCode)) {
      setError("Enter the 6-digit verification code");
      return;
    }
    if (cleanUsername.length < 3 || cleanUsername.length > 20) {
      setError("Username must be 3-20 characters");
      return;
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setError("Username can only use letters, numbers and _");
      return;
    }
    if (password.length < 6 || password.length > 72) {
      setError("Password must be 6-72 characters");
      return;
    }

    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const auth = await registerUser({
        phone: cleanPhone,
        code: cleanCode,
        username: cleanUsername,
        password,
      });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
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
              {mode === "login"
                ? "Sign in to your account"
                : registerStep === "phone"
                  ? "Verify your mobile number"
                  : "Complete your registration"}
            </h1>
            <p className="text-sm text-[#8696a0] mt-1">
              {mode === "login"
                ? "Sign in with your mobile number and password"
                : registerStep === "phone"
                  ? "We will send a 6-digit SMS code to verify your number"
                  : "Enter the SMS code and pick your username"}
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

          {statusMessage && !error && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-lg border border-[#00a884]/40 bg-[#005c4b]/30 px-4 py-3 text-sm text-[#d1d7db]"
            >
              {statusMessage}
            </div>
          )}

          {mode === "login" ? (
            <form
              onSubmit={handleLoginSubmit}
              aria-labelledby={headingId}
              className="space-y-4"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={phoneId}
                  className="text-sm font-medium text-[#d1d7db]"
                >
                  Mobile number
                </label>
                <p id={phoneHintId} className="text-xs text-[#8696a0]">
                  Include country code, e.g. +919876543210
                </p>
                <input
                  id={phoneId}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  required
                  aria-describedby={phoneHintId}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="+919876543210"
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
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="••••••••"
                  className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 min-h-12 w-full rounded-lg bg-[#00a884] px-4 font-semibold text-[#111b21] transition hover:bg-[#06cf9c] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? "Signing in..." : "Sign in"}
              </button>
            </form>
          ) : registerStep === "phone" ? (
            <form
              onSubmit={handleSendOtp}
              aria-labelledby={headingId}
              className="space-y-4"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={phoneId}
                  className="text-sm font-medium text-[#d1d7db]"
                >
                  Mobile number
                </label>
                <p id={phoneHintId} className="text-xs text-[#8696a0]">
                  Include country code, e.g. +919876543210
                </p>
                <input
                  id={phoneId}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="send"
                  required
                  aria-describedby={phoneHintId}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="+919876543210"
                  className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 min-h-12 w-full rounded-lg bg-[#00a884] px-4 font-semibold text-[#111b21] transition hover:bg-[#06cf9c] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? "Sending code..." : "Send verification code"}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              aria-labelledby={headingId}
              className="space-y-4"
            >
              <div className="flex items-center justify-between rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 py-2.5 text-xs">
                <span className="text-[#d1d7db] font-medium">{phone}</span>
                <button
                  type="button"
                  onClick={() => {
                    stopWebOtp();
                    setRegisterStep("phone");
                    setCode("");
                    setError(null);
                    setStatusMessage(null);
                  }}
                  className="text-[#00a884] hover:text-[#25d366] font-medium cursor-pointer"
                >
                  Change number
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={otpId}
                    className="text-sm font-medium text-[#d1d7db]"
                  >
                    Verification code
                  </label>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => void handleSendOtp()}
                    className="text-xs font-medium text-[#00a884] hover:text-[#25d366] disabled:text-[#667781] disabled:cursor-not-allowed cursor-pointer"
                  >
                    {resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : "Resend code"}
                  </button>
                </div>
                <p id={otpHintId} className="text-xs text-[#8696a0]">
                  Enter the 6-digit code sent via SMS (expires in 5 minutes).
                </p>
                <input
                  id={otpId}
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  enterKeyHint="next"
                  required
                  aria-describedby={otpHintId}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (error) setError(null);
                  }}
                  placeholder="123456"
                  className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 font-mono text-lg tracking-[0.35em] text-[#e9edef] placeholder:text-[#667781] placeholder:tracking-normal focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
                />
              </div>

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
                  autoComplete="username"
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
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={72}
                  enterKeyHint="done"
                  required
                  aria-describedby={passwordHintId}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="••••••••"
                  className="min-h-12 w-full rounded-lg border border-[#2a3942] bg-[#111b21] px-3.5 text-base text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884] focus:outline-2 focus:outline-offset-0 focus:outline-[#00a884]"
                />
                <p id={passwordHintId} className="text-xs text-[#8696a0]">
                  At least 6 characters.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 min-h-12 w-full rounded-lg bg-[#00a884] px-4 font-semibold text-[#111b21] transition hover:bg-[#06cf9c] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {submitting ? "Verifying..." : "Verify & Create account"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
