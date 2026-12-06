"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { DashboardData, OwnerProfile } from "@/lib/owner-dashboard/types";
import { displayError, getOwnerProfile, loadDashboardData } from "@/services/owner-dashboard-data";
import { Dashboard } from "./dashboard";
import { HomeLoading, LoginScreen, OwnerError } from "./login-screen";

type Supabase = SupabaseClient<Database>;

export function OwnerDashboardApp() {
  const [client, setClient] = useState<Supabase | null>(null);
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve()
      .then(createClient)
      .then((supabase) => { if (active) setClient(supabase); })
      .catch((error: unknown) => {
        if (active) {
          setAuthError(displayError(error));
          setAuthLoading(false);
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getSession().then(async ({ data: result, error }) => {
      if (error) {
        if (active) setAuthError(error.message);
      } else if (result.session) {
        try {
          const owner = await getOwnerProfile(client, result.session.user.id);
          if (active) setProfile(owner);
        } catch (profileError) {
          await client.auth.signOut();
          if (active) setAuthError(displayError(profileError));
        }
      }
      if (active) setAuthLoading(false);
    }).catch((error: unknown) => {
      if (active) {
        setAuthError(displayError(error));
        setAuthLoading(false);
      }
    });
    return () => { active = false; };
  }, [client]);

  useEffect(() => {
    if (!client || !profile) {
      setData(null);
      return;
    }
    let active = true;
    setDataLoading(true);
    setDataError(null);
    void loadDashboardData(client)
      .then((result) => { if (active) setData(result); })
      .catch((error: unknown) => { if (active) setDataError(displayError(error)); })
      .finally(() => { if (active) setDataLoading(false); });
    return () => { active = false; };
  }, [client, profile]);

  async function refreshData() {
    if (!client) return;
    setDataLoading(true);
    setDataError(null);
    try {
      setData(await loadDashboardData(client));
    } catch (error) {
      setDataError(displayError(error));
    } finally {
      setDataLoading(false);
    }
  }

  async function signIn(email: string, password: string) {
    if (!client) {
      setAuthError("Supabase is not configured. Check the public URL and publishable key in .env.local.");
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const { data: result, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(error.message);
        return;
      }
      setProfile(await getOwnerProfile(client, result.user.id));
    } catch (profileError) {
      await client.auth.signOut();
      setAuthError(displayError(profileError));
    } finally {
      setAuthBusy(false);
    }
  }

  async function resetPassword(email: string) {
    if (!client) {
      setAuthError("Supabase is not configured. Check the public URL and publishable key in .env.local.");
      return false;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: new URL("/reset-password", appUrl).toString() });
      if (error) {
        setAuthError(error.message);
        return false;
      }
      return true;
    } catch (error) {
      setAuthError(displayError(error));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    try {
      if (client) {
        const { error } = await client.auth.signOut();
        if (error) {
          setAuthError(`Could not sign out: ${error.message}`);
          return;
        }
      }
      setProfile(null);
      setData(null);
    } catch (error) {
      setAuthError(`Could not sign out: ${displayError(error)}`);
    }
  }

  if (authLoading) return <HomeLoading message="Checking owner access…" />;
  if (!profile) return <LoginScreen onLogin={signIn} onReset={resetPassword} onClearError={() => setAuthError(null)} authError={authError} busy={authBusy} />;
  if (dataError) return <OwnerError message={dataError} onSignOut={signOut} />;
  if (!data) return <HomeLoading message="Loading your Supabase workspace…" />;
  return <Dashboard profile={profile} data={data} dataLoading={dataLoading} onLogout={signOut} onRefresh={refreshData} />;
}
