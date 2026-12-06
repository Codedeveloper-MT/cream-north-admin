"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Icon } from "./icon";

export function LoginScreen({
  onLogin,
  onReset,
  onClearError,
  authError,
  busy,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onReset: (email: string) => Promise<boolean>;
  onClearError: () => void;
  authError: string | null;
  busy: boolean;
}) {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "forgot") {
      if (await onReset(email)) setSent(true);
      return;
    }
    await onLogin(email, password);
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="brand brand-light"><span className="brand-mark"><Icon name="utensils" size={19} /></span><span>Cream North</span></div>
        <div className="story-copy">
          <span className="eyebrow eyebrow-light">OWNER PORTAL</span>
          <h1>Your restaurant.<br />Your people.<br /><em>Your business.</em></h1>
          <p>One place to see what’s happening across Cream North.</p>
        </div>
        <div className="story-bottom"><div className="story-line" /><div><p>Owner access for the people behind the table.</p><span>CREAM NORTH · MANAGEMENT</span></div></div>
        <div className="story-decoration story-decoration-one" /><div className="story-decoration story-decoration-two" />
      </section>
      <section className="auth-panel">
        <div className="auth-mobile-brand brand"><span className="brand-mark"><Icon name="utensils" size={19} /></span><span>Cream North</span></div>
        <div className="auth-form-wrap">
          <div className="auth-heading">
            <span className="eyebrow">{mode === "login" ? "OWNER SIGN IN" : "ACCOUNT SUPPORT"}</span>
            <h2>{mode === "login" ? "Welcome back" : sent ? "Check your inbox" : "Forgot your password?"}</h2>
            <p>{mode === "login" ? "Sign in to your Cream North owner account." : sent ? `If an account exists for ${email}, a reset link is on its way.` : "Enter your owner email and we’ll send a password reset link."}</p>
          </div>
          {sent ? (
            <div className="sent-state"><span className="sent-icon"><Icon name="mail" size={22} /></span><div><strong>Password reset requested</strong><span>Check your inbox for the next steps.</span></div></div>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit}>
              <label htmlFor="email">Owner email</label>
              <div className="input-wrap"><Icon name="mail" size={18} /><input id="email" name="email" type="email" placeholder="you@creamnorth.com" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
              {mode === "login" && <>
                <div className="password-label"><label htmlFor="password">Password</label><button className="text-button" type="button" onClick={() => { setMode("forgot"); setSent(false); onClearError(); }}>Forgot password?</button></div>
                <div className="input-wrap"><Icon name="lock" size={18} /><input id="password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
              </>}
              <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Send reset link"}<Icon name="arrow" size={18} /></button>
              {authError && <p className="form-error" role="alert">{authError}</p>}
            </form>
          )}
          {mode === "forgot" && <button className="back-button" onClick={() => { setMode("login"); setSent(false); onClearError(); }} type="button">← Back to sign in</button>}
          <div className="auth-security"><Icon name="lock" size={15} /> Private owner access · Protected by Supabase</div>
        </div>
        <footer className="auth-footer"><span>© {new Date().getFullYear()} Cream North</span><span>Need help? <a href="mailto:hello@creamnorth.com">Contact support</a></span></footer>
      </section>
    </main>
  );
}

export function HomeLoading({ message }: { message: string }) {
  return <main className="loading-page"><span className="loader" /><p>{message}</p></main>;
}

export function OwnerError({ message, onSignOut }: { message: string; onSignOut: () => void }) {
  return <main className="owner-error"><span className="error-mark">!</span><p className="eyebrow">OWNER WORKSPACE</p><h1>We couldn’t load your workspace.</h1><p>{message}</p><button className="outline-button" onClick={onSignOut}>Return to sign in</button></main>;
}
