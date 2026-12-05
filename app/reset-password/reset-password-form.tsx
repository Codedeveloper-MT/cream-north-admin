"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export default function ResetPasswordForm() {
  const [client, setClient] = useState<SupabaseClient<Database> | null>(null);
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(createClient)
      .then((supabase) => { if (active) setClient(supabase); })
      .catch((clientError: unknown) => {
        if (active) setError(clientError instanceof Error ? clientError.message : "Supabase is not configured.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      else if (!data.session) setError("This reset link is invalid or has expired. Request a new one.");
      else setReady(true);
    }).catch((sessionError: unknown) => {
      if (active) setError(sessionError instanceof Error ? sessionError.message : "Could not verify the reset link.");
    });
    return () => { active = false; };
  }, [client]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    if (password !== confirmed) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: updateError } = await client.auth.updateUser({ password });
      if (updateError) setError(updateError.message);
      else setComplete(true);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="reset-page">
      <section className="reset-card">
        <Link className="brand reset-brand" href="/"><span className="brand-mark">CN</span><span>Cream North</span></Link>
        <span className="eyebrow">OWNER ACCOUNT</span>
        <h1>{complete ? "Password updated" : "Choose a new password"}</h1>
        <p>{complete ? "Your password has been updated. Sign in to your owner workspace." : "Set a new password for your Cream North owner account."}</p>
        {complete ? <Link className="primary-button reset-link" href="/">Return to sign in <span aria-hidden="true">→</span></Link> : ready ? (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="new-password">New password</label>
            <div className="input-wrap"><input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <label className="confirm-label" htmlFor="confirm-password">Confirm password</label>
            <div className="input-wrap"><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmed} onChange={(event) => setConfirmed(event.target.value)} /></div>
            <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
          </form>
        ) : !error ? <div className="reset-check"><span className="loader" /> Verifying your reset link…</div> : null}
        {error && <p className="form-error" role="alert">{error}</p>}
        {!ready && !complete && <Link className="back-button reset-back" href="/">Back to sign in</Link>}
      </section>
    </main>
  );
}
