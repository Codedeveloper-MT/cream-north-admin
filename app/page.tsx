"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

type IconName =
  | "grid" | "users" | "chart" | "menu" | "calendar" | "report" | "search"
  | "bell" | "arrow" | "lock" | "mail" | "clock" | "trend" | "more"
  | "download" | "utensils" | "logout" | "check";

type TableName = "Overview" | "Staff" | "Sales" | "Menu" | "Bookings" | "Reports";
type DataSectionName = Exclude<TableName, "Overview" | "Reports">;
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type StaffRow = Database["public"]["Tables"]["staff_profiles"]["Row"];
type MenuRow = Database["public"]["Tables"]["menu_items"]["Row"];
type OrderRow = Database["public"]["Tables"]["customer_orders"]["Row"];
type OrderItemRow = Database["public"]["Tables"]["customer_order_items"]["Row"];
type BookingRow = Database["public"]["Tables"]["customer_bookings"]["Row"];
type Supabase = SupabaseClient<Database>;

type OwnerProfile = Pick<ProfileRow, "full_name" | "email" | "role">;
type DashboardData = {
  staff: StaffRow[];
  menu: MenuRow[];
  orders: OrderRow[];
  orderItems: OrderItemRow[];
  bookings: BookingRow[];
  errors: Partial<Record<DataSectionName, string>>;
};

const iconPaths: Record<IconName, ReactNode> = {
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  users: <><path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" /><circle cx="10" cy="7" r="3.5" /><path d="M20 20v-1.6a3.4 3.4 0 0 0-2.5-3.3M16 3.7a3.5 3.5 0 0 1 0 6.7" /></>,
  chart: <><path d="M3 3v18h18" /><path d="m8 14 4-4 4 3 5-7" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r=".6" fill="currentColor" /><circle cx="15" cy="12" r=".6" fill="currentColor" /><circle cx="10" cy="18" r=".6" fill="currentColor" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 10h17" /></>,
  report: <><path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 20V5a1.5 1.5 0 0 1 2-1.5Z" /><path d="M14 4v4h4M8 13h8M8 17h8" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  trend: <><path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" /></>,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 20h16" /></>,
  utensils: <><path d="M7 3v7M4.5 3v4a2.5 2.5 0 0 0 5 0V3M7 9.5V21M16 3v18M16 3c2.4 2.3 3.5 5.2 3.5 8H16" /></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  check: <><path d="m5 12 4 4L19 6" /></>,
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>;
}

const navigation: { name: TableName; icon: IconName }[] = [
  { name: "Overview", icon: "grid" },
  { name: "Staff", icon: "users" },
  { name: "Sales", icon: "chart" },
  { name: "Menu", icon: "menu" },
  { name: "Bookings", icon: "calendar" },
  { name: "Reports", icon: "report" },
];

const sectionInfo: Record<DataSectionName, { description: string; columns: string[] }> = {
  Staff: { description: "Your team, all in one place.", columns: ["TEAM MEMBER", "ROLE", "STAFF ID", "STATUS"] },
  Sales: { description: "Orders and payments from your restaurant.", columns: ["ORDER", "PLACED", "ITEMS", "PAYMENT", "TOTAL"] },
  Menu: { description: "Your live menu, synced with Supabase.", columns: ["DISH", "CATEGORY", "PRICE", "AVAILABILITY"] },
  Bookings: { description: "Upcoming bookings at Cream North.", columns: ["GUEST", "DATE & TIME", "GUESTS", "VENUE", "STATUS"] },
};

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 });
const displayError = (error: unknown) => error instanceof Error ? error.message : "An unexpected error occurred.";
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const money = (value: number | null | undefined) => zar.format(Number(value ?? 0));
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
const dateTime = (value: string) => new Date(value).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const shortTime = (value: string) => value.slice(0, 5);

async function loadDashboardData(client: Supabase): Promise<DashboardData> {
  const [staffResult, orderResult, menuResult, bookingResult] = await Promise.all([
    client.from("staff_profiles").select("id,staff_number,full_name,email,phone_number,role,is_active,created_at").order("created_at", { ascending: false }).limit(500),
    client.from("customer_orders").select("id,order_number,customer_name,fulfillment_method,status,subtotal,delivery_fee,total_amount,payment_status,payment_method,created_at").order("created_at", { ascending: false }).limit(500),
    client.from("menu_items").select("id,name,description,price,category,is_available,status,regular_price,is_on_sale,promotion_type,promotion_note,promotion_start_date,promotion_end_date,created_at,updated_at").order("created_at", { ascending: false }).limit(500),
    client.from("customer_bookings").select("id,booking_reference,customer_id,customer_name,customer_phone,customer_email,event_type,event_date,start_time,end_time,guest_count,venue,description,status,created_at").gte("event_date", dateKey(new Date())).order("event_date", { ascending: true }).limit(500),
  ]);

  const errors: DashboardData["errors"] = {};
  if (staffResult.error) errors.Staff = `Could not load staff: ${staffResult.error.message}`;
  if (orderResult.error) errors.Sales = `Could not load sales: ${orderResult.error.message}`;
  if (menuResult.error) errors.Menu = `Could not load menu: ${menuResult.error.message}`;
  if (bookingResult.error) errors.Bookings = `Could not load bookings: ${bookingResult.error.message}`;

  let orderItems: OrderItemRow[] = [];
  if (!orderResult.error && orderResult.data.length > 0) {
    const itemsResult = await client
      .from("customer_order_items")
      .select("id,order_id,menu_item_id,item_name,quantity,unit_price,line_total,created_at")
      .in("order_id", orderResult.data.map((order) => order.id));
    if (itemsResult.error) errors.Sales = `Could not load order items: ${itemsResult.error.message}`;
    else orderItems = itemsResult.data;
  }

  return {
    staff: staffResult.data ?? [],
    orders: orderResult.data ?? [],
    menu: menuResult.data ?? [],
    bookings: bookingResult.data ?? [],
    orderItems,
    errors,
  };
}

async function getOwnerProfile(client: Supabase, userId: string): Promise<OwnerProfile> {
  const { data, error } = await client
    .from("profiles")
    .select("full_name,email,role")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not verify your owner profile: ${error.message}`);
  if (!data || !["owner", "admin"].includes(data.role.trim().toLowerCase())) {
    throw new Error("This account does not have Cream North owner access.");
  }

  return data;
}

function LoginScreen({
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

function HomeLoading({ message }: { message: string }) {
  return <main className="loading-page"><span className="loader" /><p>{message}</p></main>;
}

function OwnerError({ message, onSignOut }: { message: string; onSignOut: () => void }) {
  return <main className="owner-error"><span className="error-mark">!</span><p className="eyebrow">OWNER WORKSPACE</p><h1>We couldn’t load your workspace.</h1><p>{message}</p><button className="outline-button" onClick={onSignOut}>Return to sign in</button></main>;
}

export default function Home() {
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
      const owner = await getOwnerProfile(client, result.user.id);
      setProfile(owner);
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
  return <Dashboard profile={profile} data={data} dataLoading={dataLoading} onLogout={signOut} />;
}

function Dashboard({ profile, data, dataLoading, onLogout }: { profile: OwnerProfile; data: DashboardData; dataLoading: boolean; onLogout: () => void }) {
  const [active, setActive] = useState<TableName>("Overview");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const section = active === "Overview" || active === "Reports" ? null : active;
  const rows = useMemo(() => section ? getSectionRows(section, data) : [], [section, data]);
  const filteredRows = useMemo(() => rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(query.toLowerCase()))), [rows, query]);
  const ownerName = profile.full_name || profile.email || "Owner";
  const initials = ownerName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const todayLabel = new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase();

  function downloadReport() {
    const reportRows = [
      ["Order", "Date", "Customer", "Status", "Payment", "Total"],
      ...data.orders.map((order) => [order.order_number, order.created_at, order.customer_name, order.status, order.payment_status, String(order.total_amount ?? order.subtotal)]),
    ];
    const csv = reportRows.map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "cream-north-sales-report.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="brand sidebar-brand"><span className="brand-mark"><Icon name="utensils" size={19} /></span><span>Cream North</span></div>
        <div className="workspace-label">OWNER WORKSPACE</div>
        <nav className="side-nav" aria-label="Owner navigation">
          {navigation.map((item) => <button className={`nav-item${active === item.name ? " active" : ""}`} key={item.name} onClick={() => { setActive(item.name); setQuery(""); }}><Icon name={item.icon} size={19} /><span>{item.name}</span>{item.name === "Bookings" && <span className="nav-count">{data.bookings.length}</span>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><div className="help-spark">✳</div><strong>Owner support</strong><p>Need a hand with your workspace?</p><a href="mailto:hello@creamnorth.com">Get in touch <Icon name="arrow" size={14} /></a></div>
          <button className="sidebar-profile" onClick={onLogout}><span className="avatar avatar-sidebar">{initials}</span><span className="profile-copy"><strong>{ownerName}</strong><small>{profile.role}</small></span><Icon name="logout" size={17} /></button>
        </div>
      </aside>
      <main className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Owner</span><span className="crumb-slash">/</span><strong>{active}</strong></div>
          <div className="topbar-actions">
            <label className={`search-box${searchOpen ? " search-open" : ""}`} onClick={() => setSearchOpen(true)}><Icon name="search" size={17} /><input aria-label="Search current page" placeholder="Search..." value={query} onChange={(event) => setQuery(event.target.value)} onBlur={() => { if (!query) setSearchOpen(false); }} /><kbd>⌘ K</kbd></label>
            <button className={`icon-button${notice ? " notification-active" : ""}`} aria-label="Notifications" onClick={() => setNotice(!notice)}><Icon name="bell" size={19} /><span className="notification-dot" /></button>
            <button className="top-profile" onClick={onLogout} aria-label="Sign out"><span className="avatar">{initials}</span><span>{ownerName}</span><Icon name="logout" size={15} /></button>
          </div>
        </header>
        {notice && <div className="notice-popover"><strong>Notifications</strong><span>Live alerts will appear here when they’re configured.</span></div>}
        <div className="page-content">
          <div className="page-heading">
            <div><span className="eyebrow">{active === "Overview" ? todayLabel : "CREAM NORTH · OWNER VIEW"}</span><h1>{active === "Overview" ? `Welcome, ${ownerName.split(" ")[0]}` : active}</h1><p>{active === "Overview" ? "A clear view of your restaurant, powered by Supabase." : active === "Reports" ? "Sales and service at a glance." : section ? sectionInfo[section].description : ""}</p></div>
            <div className="heading-actions">
              {(active === "Reports" || active === "Sales") && <button className="primary-button compact-button" onClick={downloadReport}><Icon name="download" size={17} /> Export report</button>}
            </div>
          </div>
          {dataLoading && <div className="data-refresh"><span className="loader" /> Refreshing Supabase data…</div>}
          {active === "Overview" && <Overview data={data} query={query} onViewSales={() => { setActive("Sales"); setQuery(""); }} />}
          {section && <DataSection section={section} rows={filteredRows} error={data.errors[section]} query={query} />}
          {active === "Reports" && <Reports data={data} onExport={downloadReport} />}
          <div className="dashboard-footnote"><span><span className="live-dot" /> Connected to Supabase</span><span>Showing latest records</span></div>
        </div>
      </main>
    </div>
  );
}

function getSectionRows(section: DataSectionName, data: DashboardData): string[][] {
  if (section === "Staff") return data.staff.map((staff) => [staff.full_name, staff.role, staff.staff_number, staff.is_active ? "Active" : "Inactive"]);
  if (section === "Menu") return data.menu.map((item) => [item.name, item.category ?? "Uncategorized", money(item.price), item.is_available ? "Available" : "Unavailable"]);
  if (section === "Bookings") return data.bookings.map((booking) => [booking.customer_name, `${shortDate(booking.event_date)} · ${shortTime(booking.start_time)}`, `${booking.guest_count} guests`, booking.venue, booking.status]);
  return data.orders.map((order) => {
    const itemNames = data.orderItems.filter((item) => item.order_id === order.id).map((item) => `${item.item_name} ×${item.quantity}`).join(", ");
    return [order.order_number, dateTime(order.created_at), itemNames || order.fulfillment_method, order.payment_status, money(order.total_amount ?? order.subtotal)];
  });
}

function Overview({ data, query, onViewSales }: { data: DashboardData; query: string; onViewSales: () => void }) {
  const today = new Date();
  const todayOrders = data.orders.filter((order) => new Date(order.created_at).toDateString() === today.toDateString());
  const todayBookings = data.bookings.filter((booking) => booking.event_date === dateKey(today));
  const revenueToday = todayOrders.reduce((sum, order) => sum + Number(order.total_amount ?? order.subtotal), 0);
  const averageOrder = todayOrders.length ? revenueToday / todayOrders.length : null;
  const weeklySeries = getWeeklySeries(data.orders);
  const weeklyRevenue = weeklySeries.reduce((sum, day) => sum + day.value, 0);
  const maxBar = Math.max(1, ...weeklySeries.map((day) => day.value));
  const recentOrders = data.orders.filter((order) => `${order.order_number} ${order.customer_name} ${order.status}`.toLowerCase().includes(query.toLowerCase())).slice(0, 5);
  const nextBookings = todayBookings.slice(0, 3);
  const metrics = [
    { label: "Today’s revenue", value: data.errors.Sales ? "—" : money(revenueToday), icon: "chart" as const, tone: "sage" },
    { label: "Orders today", value: data.errors.Sales ? "—" : String(todayOrders.length), icon: "utensils" as const, tone: "peach" },
    { label: "Bookings today", value: data.errors.Bookings ? "—" : String(todayBookings.length), icon: "calendar" as const, tone: "blue" },
    { label: "Average order", value: data.errors.Sales ? "—" : averageOrder === null ? "—" : money(averageOrder), icon: "trend" as const, tone: "lilac" },
  ];

  return <>
    <section className="metrics-grid" aria-label="Today’s business metrics">{metrics.map((metric) => <article className="metric-card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}><Icon name={metric.icon} size={18} /></span></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>From Supabase records</span></div></article>)}</section>
    <section className="overview-grid">
      <article className="panel sales-panel">
        <div className="panel-heading"><div><h2>Sales overview</h2><p>Past 7 days · from customer orders</p></div><span className="panel-menu">ZAR</span></div>
        {data.errors.Sales ? <DataError message={data.errors.Sales} /> : <>
          <div className="chart-summary"><strong>{money(weeklyRevenue)}</strong><small>past 7 days</small></div>
          <div className="chart"><div className="chart-y-labels"><span>High</span><span /><span /><span /><span>R0</span></div><div className="chart-area"><div className="chart-guides"><span /><span /><span /><span /><span /></div><div className="bar-row">{weeklySeries.map((day) => <span className={`chart-bar${day.value === maxBar && maxBar > 0 ? " chart-bar-highlight" : ""}`} style={{ height: `${Math.max(4, day.value / maxBar * 100)}%` }} title={`${day.label}: ${money(day.value)}`} key={day.key} />)}</div></div></div>
          <div className="chart-x-labels">{weeklySeries.map((day) => <span key={day.key}>{day.label}</span>)}</div>
        </>}
      </article>
      <article className="panel reservations-panel">
        <div className="panel-heading"><div><h2>Today’s bookings</h2><p>Guest reservations from Supabase</p></div><Icon name="calendar" size={18} /></div>
        {data.errors.Bookings ? <DataError message={data.errors.Bookings} /> : <>
          <div className="reservation-total"><strong>{todayBookings.length}</strong><span>bookings today</span></div>
          <div className="booking-list">{nextBookings.map((booking) => <div className="next-reservation" key={booking.id}><span className="next-icon"><Icon name="clock" size={17} /></span><span><strong>{booking.customer_name}</strong><small>{shortTime(booking.start_time)} · {booking.guest_count} guests</small></span><span className={`status-pill ${statusClass(booking.status)}`}>{booking.status}</span></div>)}{todayBookings.length === 0 && <p className="empty-search">No bookings for today.</p>}</div>
        </>}
      </article>
    </section>
    <section className="panel orders-panel">
      <div className="panel-heading orders-heading"><div><h2>Recent orders</h2><p>Latest orders from your customer list</p></div><button className="view-all" onClick={onViewSales}>View sales <Icon name="arrow" size={15} /></button></div>
      {data.errors.Sales ? <DataError message={data.errors.Sales} /> : <div className="table-scroll"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>PLACED</th><th>STATUS</th><th className="align-right">TOTAL</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.id}><td className="order-id">{order.order_number}</td><td className="dish-name">{order.customer_name}</td><td className="muted-cell">{dateTime(order.created_at)}</td><td><span className={`status-pill ${statusClass(order.status)}`}><i />{order.status}</span></td><td className="align-right amount-cell">{money(order.total_amount ?? order.subtotal)}</td></tr>)}</tbody></table>{recentOrders.length === 0 && <div className="empty-search">No matching orders.</div>}</div>}
    </section>
  </>;
}

function getWeeklySeries(orders: OrderRow[]) {
  const today = new Date();
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setHours(0, 0, 0, 0);
    date.setDate(today.getDate() - (6 - index));
    const value = orders.filter((order) => new Date(order.created_at).toDateString() === date.toDateString()).reduce((sum, order) => sum + Number(order.total_amount ?? order.subtotal), 0);
    return { key: dateKey(date), label: date.toLocaleDateString("en-US", { weekday: "short" }), value };
  });
}

function DataSection({ section, rows, error, query }: { section: DataSectionName; rows: string[][]; error?: string; query: string }) {
  const columns = sectionInfo[section].columns;
  return <section className="panel data-panel">
    <div className="data-toolbar"><div><strong>{error ? "Data unavailable" : `${rows.length} ${rows.length === 1 ? "record" : "records"}`}</strong><span>Synced from Supabase</span></div></div>
    {error ? <DataError message={error} /> : <><div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={`${row[0]}-${rowIndex}`}>{row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`}>{cellIndex === 0 ? <><span className="row-avatar">{row[0].split(/\s+/).map((word) => word[0]).join("").slice(0, 2)}</span><span className="table-primary">{cell}</span></> : section !== "Sales" && cellIndex === row.length - 1 ? <span className={`status-pill table-status ${statusClass(cell)}`}><i />{cell}</span> : <span className={section === "Sales" && cellIndex === row.length - 1 ? "amount-cell" : "muted-cell"}>{cell}</span>}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <div className="empty-search">{query ? `No results for “${query}”.` : `No ${section.toLowerCase()} records found.`}</div>}</div><div className="table-pagination"><span>Showing <strong>{rows.length}</strong> records · latest 500</span></div></>}
  </section>;
}

function DataError({ message }: { message: string }) {
  return <div className="data-error" role="alert"><strong>Couldn’t load Supabase data</strong><span>{message}</span></div>;
}

function statusClass(status: string) {
  const value = status.trim().toLowerCase();
  if (["active", "available", "confirmed", "completed", "paid", "approved", "succeeded"].includes(value)) return "status-green";
  if (["pending", "preparing", "arriving", "unavailable", "inactive", "cancelled", "rejected"].includes(value)) return "status-amber";
  return "status-blue";
}

function Reports({ data, onExport }: { data: DashboardData; onExport: () => void }) {
  const weekly = getWeeklySeries(data.orders);
  const weeklyTotal = weekly.reduce((sum, day) => sum + day.value, 0);
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);
  const weeklyOrders = data.orders.filter((order) => new Date(order.created_at) >= weekStart);
  const itemTotals = new Map<string, number>();
  data.orderItems.forEach((item) => itemTotals.set(item.item_name, (itemTotals.get(item.item_name) ?? 0) + item.quantity));
  const topItem = [...itemTotals.entries()].sort((a, b) => b[1] - a[1])[0];
  const average = data.orders.length ? data.orders.reduce((sum, order) => sum + Number(order.total_amount ?? order.subtotal), 0) / data.orders.length : null;
  return <div className="reports-grid">
    <section className="panel report-highlight"><span className="eyebrow">PAST 7 DAYS</span><h2>Your week,<br />at a glance.</h2><p>Sales totals are calculated from the latest customer orders in Supabase.</p><div className="report-highlight-stats"><div><small>REVENUE</small><strong>{data.errors.Sales ? "—" : money(weeklyTotal)}</strong></div><div><small>ORDERS</small><strong>{data.errors.Sales ? "—" : weeklyOrders.length}</strong></div></div><button className="report-export" onClick={onExport}><Icon name="download" size={16} /> Export sales CSV</button><div className="report-flower">✳</div></section>
    <section className="panel report-list"><div className="panel-heading"><div><h2>At a glance</h2><p>From your Supabase records</p></div><Icon name="report" size={18} /></div>
      <div className="report-stat"><span className="report-stat-icon stat-sage"><Icon name="chart" size={18} /></span><span><small>Average order · latest records</small><strong>{data.errors.Sales || average === null ? "—" : money(average)}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-peach"><Icon name="users" size={18} /></span><span><small>Active staff · latest 500</small><strong>{data.errors.Staff ? "—" : data.staff.filter((staff) => staff.is_active).length}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-blue"><Icon name="calendar" size={18} /></span><span><small>Upcoming bookings · loaded</small><strong>{data.errors.Bookings ? "—" : data.bookings.filter((booking) => booking.event_date >= dateKey(new Date())).length}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-lilac"><Icon name="utensils" size={18} /></span><span><small>Top ordered item · loaded orders</small><strong>{data.errors.Sales ? "—" : topItem?.[0] ?? "—"}</strong></span><span className="top-selling">{!data.errors.Sales && topItem ? `${topItem[1]} sold` : ""}</span></div>
    </section>
  </div>;
}
