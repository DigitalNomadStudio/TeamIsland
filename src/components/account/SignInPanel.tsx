"use client";

/**
 * Sign in or make an account.
 *
 * Used in two places: the season organiser before they launch, and the player
 * who has just tapped an invite link. Both need a real account, because the
 * link decides what you get but not who you are.
 */
import { useState } from "react";
import {
  sendNewPasswordLink,
  signInProblem,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from "@/lib/firebase/auth";

type Mode = "choose" | "sign-up" | "sign-in";

const inputClass =
  "w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
      {children}
    </span>
  );
}

export function SignInPanel({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>("choose");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** Where the link for a new password went, once it has gone. */
  const [sentTo, setSentTo] = useState<string | null>(null);

  const forgot = async () => {
    if (busy) return;
    setSentTo(null);
    setProblem(null);
    if (!email.trim()) {
      setProblem("Type your email in first, then tap this again.");
      return;
    }
    setBusy(true);
    try {
      await sendNewPasswordLink(email);
      setSentTo(email.trim());
    } catch (err) {
      setProblem(signInProblem(err));
    } finally {
      setBusy(false);
    }
  };

  /** The button says what it will do, so sign-up never reads "Sign in". */
  const label = mode === "sign-up" ? "Make my account" : "Sign in";
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await work();
      onDone();
    } catch (err) {
      setProblem(signInProblem(err));
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(signInWithGoogle)}
        className="flex w-full items-center justify-center gap-3 rounded-md border border-edge bg-sand px-5 py-3 font-semibold text-ink transition hover:bg-sand-2 disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.46 14.97.5 12 .5a11 11 0 0 0-9.82 6.05l3.66 2.84c.87-2.6 3.3-4.64 6.16-4.64Z"
          />
        </svg>
        Continue with Google
      </button>

      <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-mute">
        <span className="h-px flex-1 bg-edge" />
        or
        <span className="h-px flex-1 bg-edge" />
      </div>

      {mode === "choose" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode("sign-up")}
            className="rounded-md border border-edge px-4 py-2 text-sand transition hover:border-gold"
          >
            Make an account
          </button>
          <button
            type="button"
            onClick={() => setMode("sign-in")}
            className="rounded-md border border-edge px-4 py-2 text-mute transition hover:border-gold hover:text-sand"
          >
            I already have one
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {mode === "sign-up" && (
            <label className="block">
              <Label>The name your group knows you by</Label>
              <input
                className={inputClass}
                placeholder="Ash Donnelly"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label className="block">
            <Label>Email</Label>
            <input
              className={inputClass}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div>
            <label htmlFor="password" className="block">
              <Label>Password</Label>
            </label>
            <div className="relative">
              <input
                id="password"
                className={`${inputClass} pr-12`}
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide the password" : "Show the password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-mute hover:text-sand"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword ? <path d="M4 4l16 16" /> : null}
                </svg>
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !email.trim() || password.length < 6}
            onClick={() =>
              run(() =>
                mode === "sign-up"
                  ? signUpWithEmail(email, password, name)
                  : signInWithEmail(email, password),
              )
            }
            className="w-full rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "One moment…" : label}
          </button>

          {mode === "sign-in" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void forgot()}
              className="block py-2 text-gold underline hover:text-sand"
            >
              Forgot your password?
            </button>
          ) : null}
          {mode === "sign-in" && sentTo ? (
            <p role="status" className="rounded-md border border-gold px-4 py-3 text-sand">
              If there&rsquo;s an account for {sentTo}, an email is on its way with a link to set a new password. Have a
              look in your junk mail too.
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setMode(mode === "sign-up" ? "sign-in" : "sign-up");
              setProblem(null);
              setSentTo(null);
            }}
            className="text-sm text-mute underline transition hover:text-sand"
          >
            {mode === "sign-up" ? "I already have an account" : "I need to make one"}
          </button>
        </div>
      )}

      {problem && (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      )}
    </div>
  );
}
