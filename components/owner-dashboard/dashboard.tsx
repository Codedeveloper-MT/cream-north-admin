"use client";

import { useMemo, useState } from "react";
import type { DashboardData, OwnerMutation, OwnerProfile, SectionName, StaffRow } from "@/lib/owner-dashboard/types";
import { sectionInfo } from "@/lib/owner-dashboard/types";
import { getDashboardSectionName, getPendingReviewCounts, getSectionRows, mutateOwnerData } from "@/services/owner-dashboard-data";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "./icon";
import { ConfirmStaffDeleteDialog, ConfirmStaffDisableDialog, DataSection, Overview, Reports, StaffForm } from "./views";

const navigation: { name: SectionName; icon: "grid" | "users" | "chart" | "menu" | "calendar" | "report" | "utensils" }[] = [
  { name: "Overview", icon: "grid" },
  { name: "Staff", icon: "users" },
  { name: "Orders", icon: "utensils" },
  { name: "Sales", icon: "chart" },
  { name: "Menu", icon: "menu" },
  { name: "Bookings", icon: "calendar" },
  { name: "Reports", icon: "report" },
];

export function Dashboard({ profile, data, dataLoading, onLogout, onRefresh }: { profile: OwnerProfile; data: DashboardData; dataLoading: boolean; onLogout: () => void; onRefresh: () => Promise<void> }) {
  const [active, setActive] = useState<SectionName>("Overview");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [staffForm, setStaffForm] = useState<StaffRow | null | undefined>();
  const [staffToDisable, setStaffToDisable] = useState<StaffRow | null | undefined>();
  const [staffToDelete, setStaffToDelete] = useState<StaffRow | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationMessage, setMutationMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const section = getDashboardSectionName(active);
  const rows = useMemo(() => section ? getSectionRows(section, data) : [], [section, data]);
  const pendingReviewCounts = useMemo(() => getPendingReviewCounts(data.menu, data.bookings, data.priceRequests), [data.menu, data.bookings, data.priceRequests]);
  const filteredRows = useMemo(() => rows.filter((row) => row.cells.some((cell) => cell.toLowerCase().includes(query.toLowerCase()))), [rows, query]);
  const ownerName = profile.full_name || profile.email || "Owner";
  const initials = ownerName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const todayLabel = new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase();

  async function runMutation(mutation: OwnerMutation, successMessage: string) {
    setMutationBusy(true);
    setMutationMessage(null);
    try {
      await mutateOwnerData(createClient(), mutation);
      setStaffForm(undefined);
      await onRefresh();
      setMutationMessage({ type: "success", text: successMessage });
    } catch (error) {
      setMutationMessage({ type: "error", text: error instanceof Error ? error.message : "The change could not be completed." });
    } finally {
      setMutationBusy(false);
    }
  }

  function setStaffAccess(staff: StaffRow | null, active: boolean) {
    if (!active) {
      setStaffToDisable(staff);
      return;
    }
    if (!staff) return;
    void runMutation(
      { action: "set-staff-active", id: staff.id, active: true },
      `${staff.full_name} access enabled.`,
    );
  }

  function confirmStaffDisable() {
    if (staffToDisable === undefined) return;
    const staff = staffToDisable;
    setStaffToDisable(undefined);
    const mutation: OwnerMutation = staff
      ? { action: "set-staff-active", id: staff.id, active: false }
      : { action: "disable-all-staff" };
    void runMutation(
      mutation,
      staff ? `${staff.full_name} access disabled.` : "All staff access has been disabled.",
    );
  }

  function confirmStaffDelete() {
    const staff = staffToDelete;
    if (!staff) return;
    setStaffToDelete(null);
    void runMutation(
      { action: "delete-staff", id: staff.id },
      `${staff.full_name} was removed from the staff list. Their login is blocked and history is retained.`,
    );
  }

  function downloadOrdersReport() {
    const reportRows = [
      ["Order", "Date", "Customer", "Status", "Payment", "Total"],
      ...data.orders.map((order) => [order.order_number, order.created_at, order.customer_name, order.status, order.payment_status, String(order.total_amount ?? order.subtotal)]),
    ];
    const csv = reportRows.map((row) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "cream-north-orders-report.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="brand sidebar-brand"><span className="brand-mark"><Icon name="utensils" size={19} /></span><span>Cream North</span></div>
        <div className="workspace-label">OWNER WORKSPACE</div>
        <nav className="side-nav" aria-label="Owner navigation">
          {navigation.map((item) => <button className={`nav-item${active === item.name ? " active" : ""}`} key={item.name} onClick={() => { setActive(item.name); setQuery(""); }}><Icon name={item.icon} size={19} /><span>{item.name}</span>{item.name === "Bookings" && pendingReviewCounts.bookings > 0 && <span className="nav-count" aria-label={`${pendingReviewCounts.bookings} pending booking reviews`}>{pendingReviewCounts.bookings}</span>}{item.name === "Menu" && pendingReviewCounts.menu > 0 && <span className="nav-count" aria-label={`${pendingReviewCounts.menu} pending menu reviews`}>{pendingReviewCounts.menu}</span>}{item.name === "Sales" && pendingReviewCounts.sales > 0 && <span className="nav-count" aria-label={`${pendingReviewCounts.sales} pending sales reviews`}>{pendingReviewCounts.sales}</span>}</button>)}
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
            <div><span className="eyebrow">{active === "Overview" ? todayLabel : "CREAM NORTH · OWNER VIEW"}</span><h1>{active === "Overview" ? `Welcome, ${ownerName.split(" ")[0]}` : active}</h1><p>{active === "Overview" ? "A clear view of your restaurant, powered by Supabase." : active === "Reports" ? "Filter full staff, sales, menu, order and booking records." : section ? sectionInfo[section].description : ""}</p></div>
            <div className="heading-actions">
              {active === "Staff" && <button className="primary-button compact-button" onClick={() => setStaffForm(null)}>Add staff</button>}
              {(active === "Orders" || active === "Reports") && <button className="primary-button compact-button" onClick={downloadOrdersReport}><Icon name="download" size={17} /> Export orders</button>}
            </div>
          </div>
          {dataLoading && <div className="data-refresh"><span className="loader" /> Refreshing Supabase data…</div>}
          {mutationMessage && <div className={`mutation-message ${mutationMessage.type}`} role={mutationMessage.type === "error" ? "alert" : "status"}>{mutationMessage.text}</div>}
          {active === "Overview" && <Overview data={data} query={query} onViewOrders={() => { setActive("Orders"); setQuery(""); }} />}
          {section && <DataSection
            section={section}
            rows={filteredRows}
            error={data.errors[section]}
            query={query}
            onEditStaff={section === "Staff" ? setStaffForm : undefined}
            onSetStaffActive={section === "Staff" ? setStaffAccess : undefined}
            onDeleteStaff={section === "Staff" ? setStaffToDelete : undefined}
            onReview={section === "Menu" || section === "Sales" || section === "Bookings" ? (id, type, decision) => {
              const action = type === "menu" ? "review-menu" : type === "sale" ? "review-sale" : type === "price-request" ? "review-price-request" : "review-booking";
              const target = type === "menu" ? "Menu item" : type === "sale" ? "Sale" : type === "price-request" ? "Price request" : "Booking";
              const successMessage = type === "menu"
                ? decision === "approved" ? "Menu item published and available to customers." : "Menu item rejected and removed from the customer menu."
                : `${target} ${decision}.`;
              void runMutation({ action, id, decision }, successMessage);
            } : undefined}
          />}
          {active === "Reports" && <Reports data={data} onExport={downloadOrdersReport} onSavePdf={() => window.print()} />}
          <div className="dashboard-footnote"><span><span className="live-dot" /> Connected to Supabase</span><span>Showing latest records</span></div>
        </div>
      </main>
      {staffForm !== undefined && <StaffForm
        staff={staffForm}
        busy={mutationBusy}
        onClose={() => setStaffForm(undefined)}
        onSave={(details) => {
          if (staffForm) {
            void runMutation({ action: "update-staff", id: staffForm.id, ...details }, "Staff details updated.");
          } else {
            const { password, ...staffDetails } = details;
            if (typeof password !== "string") {
              setMutationMessage({ type: "error", text: "Enter an initial password to save this staff member." });
              return;
            }
            void runMutation({ action: "create-staff", ...staffDetails, password }, "Staff member saved. No email was sent.");
          }
        }}
      />}
      {staffToDisable !== undefined && <ConfirmStaffDisableDialog
        staffName={staffToDisable?.full_name ?? null}
        onCancel={() => setStaffToDisable(undefined)}
        onConfirm={confirmStaffDisable}
      />}
      {staffToDelete && <ConfirmStaffDeleteDialog
        staffName={staffToDelete.full_name}
        onCancel={() => setStaffToDelete(null)}
        onConfirm={confirmStaffDelete}
      />}
    </div>
  );
}
