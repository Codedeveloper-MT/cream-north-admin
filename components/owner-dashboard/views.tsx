import { useState } from "react";
import type { FormEvent } from "react";
import type { DashboardData, DashboardRow, DataSectionName, StaffRow } from "@/lib/owner-dashboard/types";
import { sectionInfo } from "@/lib/owner-dashboard/types";
import { dateKey, dateTime, getWeeklySeries, money, shortTime, statusClass } from "@/services/owner-dashboard-data";
import { Icon } from "./icon";

export function DataError({ message }: { message: string }) {
  return <div className="data-error" role="alert"><strong>Couldn’t load Supabase data</strong><span>{message}</span></div>;
}

export function ConfirmStaffDisableDialog({ staffName, onCancel, onConfirm }: {
  staffName: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return <div className="confirm-modal-backdrop" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onCancel();
  }}>
    <section
      className="confirm-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-disable-title"
      aria-describedby="staff-disable-description"
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <span className="confirm-modal-icon"><Icon name="lock" size={19} /></span>
      <span className="eyebrow">STAFF ACCESS</span>
      <h2 id="staff-disable-title">Disable staff access?</h2>
      <p id="staff-disable-description">{staffName
        ? <>This will prevent <strong>{staffName}</strong> from signing in. Their staff record will be kept.</>
        : <>This will prevent all active staff from signing in. Their staff records will be kept.</>}</p>
      <div className="confirm-modal-actions">
        <button className="outline-button" type="button" onClick={onCancel} autoFocus>Cancel</button>
        <button className="confirm-danger-button" type="button" onClick={onConfirm}>Disable access</button>
      </div>
    </section>
  </div>;
}

export function Overview({ data, query, onViewOrders }: { data: DashboardData; query: string; onViewOrders: () => void }) {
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
    { label: "Today’s revenue", value: data.errors.Orders ? "—" : money(revenueToday), icon: "chart" as const, tone: "sage" },
    { label: "Orders today", value: data.errors.Orders ? "—" : String(todayOrders.length), icon: "utensils" as const, tone: "peach" },
    { label: "Bookings today", value: data.errors.Bookings ? "—" : String(todayBookings.length), icon: "calendar" as const, tone: "blue" },
    { label: "Average order", value: data.errors.Orders ? "—" : averageOrder === null ? "—" : money(averageOrder), icon: "trend" as const, tone: "lilac" },
  ];

  return <>
    <section className="metrics-grid" aria-label="Today’s business metrics">{metrics.map((metric) => <article className="metric-card" key={metric.label}><div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}><Icon name={metric.icon} size={18} /></span></div><div className="metric-value">{metric.value}</div><div className="metric-foot"><span>From Supabase records</span></div></article>)}</section>
    <section className="overview-grid">
      <article className="panel sales-panel">
        <div className="panel-heading"><div><h2>Order revenue</h2><p>Past 7 days · from customer orders</p></div><span className="panel-menu">ZAR</span></div>
        {data.errors.Orders ? <DataError message={data.errors.Orders} /> : <>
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
      <div className="panel-heading orders-heading"><div><h2>Recent orders</h2><p>Latest orders from your customer list</p></div><button className="view-all" onClick={onViewOrders}>View orders <Icon name="arrow" size={15} /></button></div>
      {data.errors.Orders ? <DataError message={data.errors.Orders} /> : <div className="table-scroll"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>PLACED</th><th>STATUS</th><th className="align-right">TOTAL</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.id}><td className="order-id">{order.order_number}</td><td className="dish-name">{order.customer_name}</td><td className="muted-cell">{dateTime(order.created_at)}</td><td><span className={`status-pill ${statusClass(order.status)}`}><i />{order.status}</span></td><td className="align-right amount-cell">{money(order.total_amount ?? order.subtotal)}</td></tr>)}</tbody></table>{recentOrders.length === 0 && <div className="empty-search">No matching orders.</div>}</div>}
    </section>
  </>;
}

export function DataSection({
  section,
  rows,
  error,
  query,
  onEditStaff,
  onSetStaffActive,
  onReview,
}: {
  section: DataSectionName;
  rows: DashboardRow[];
  error?: string;
  query: string;
  onEditStaff?: (staff: StaffRow) => void;
  onSetStaffActive?: (staff: StaffRow | null, active: boolean) => void;
  onReview?: (id: string, type: "menu" | "sale" | "price-request" | "booking", decision: "approved" | "rejected") => void;
}) {
  const [reviewFilter, setReviewFilter] = useState<"all" | "pending" | "approved" | "rejected" | "unpublished">("pending");
  const columns = sectionInfo[section].columns;
  const hasStatusColumn = section !== "Orders";
  const reviewableSection = section === "Menu" || section === "Sales";
  const sectionLabel = section === "Menu" ? "menu" : "sales";
  const reviewFilterOptions: { value: typeof reviewFilter; label: string; count: number }[] = [
    { value: "all", label: section === "Menu" ? "All menu" : "All sales", count: rows.length },
    { value: "pending", label: "Needs approval", count: rows.filter((row) => row.pendingReview).length },
    { value: "approved", label: "Approved", count: rows.filter((row) => row.reviewStatus === "approved").length },
    { value: "rejected", label: "Rejected", count: rows.filter((row) => row.reviewStatus === "rejected").length },
  ];
  if (section === "Menu") {
    reviewFilterOptions.push({
      value: "unpublished",
      label: "Unpublished",
      count: rows.filter((row) => row.reviewStatus === "approved" && row.reviewNeedsPublish).length,
    });
  }
  const visibleRows = !reviewableSection || reviewFilter === "all"
    ? rows
    : rows.filter((row) => {
      if (reviewFilter === "pending") return row.pendingReview;
      if (reviewFilter === "unpublished") return row.reviewStatus === "approved" && row.reviewNeedsPublish;
      return row.reviewStatus === reviewFilter;
    });
  return <section className="panel data-panel">
    <div className="data-toolbar">
      <div><strong>{error ? "Data unavailable" : `${visibleRows.length} ${visibleRows.length === 1 ? "record" : "records"}`}</strong><span>Synced from Supabase</span></div>
      {section === "Staff" && onSetStaffActive && <button className="outline-button" type="button" onClick={() => onSetStaffActive(null, false)}>Disable all staff</button>}
      {reviewableSection && <div className="review-filter-group" role="group" aria-label={`Filter ${sectionLabel} by approval status`}>
        {reviewFilterOptions.map((option) => <button
          key={option.value}
          className={`review-filter${reviewFilter === option.value ? " active" : ""}`}
          type="button"
          aria-pressed={reviewFilter === option.value}
          onClick={() => setReviewFilter(option.value)}
        >{option.label} <span>{option.count}</span></button>)}
      </div>}
    </div>
    {error ? <DataError message={error} /> : <><div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}{section === "Staff" && <th>ACTIONS</th>}</tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}>{row.cells.map((cell, cellIndex) => {
      const isLast = cellIndex === row.cells.length - 1;
      const isStatus = hasStatusColumn && isLast;
      const isAmount = section === "Orders" && isLast;
      const canReviewItem = section === "Menu" || section === "Sales";
      const canReviewBooking = section === "Bookings" && row.pendingReview;
      const hasReviewActions = isLast && (canReviewItem || canReviewBooking);
      const reviewType = row.reviewAction ?? (section === "Menu" ? "menu" : section === "Sales" ? "sale" : "booking");
      const needsPublish = row.reviewStatus === "approved" && row.reviewNeedsPublish;
      return <td key={`${cell}-${cellIndex}`}>{cellIndex === 0 ? <><span className="row-avatar">{cell.split(/\s+/).map((word) => word[0]).join("").slice(0, 2)}</span><span className="table-primary">{cell}</span></> : isStatus ? <span className={`status-pill table-status ${statusClass(cell)}`}><i />{cell}</span> : <span className={isAmount ? "amount-cell" : "muted-cell"}>{cell}</span>}{hasReviewActions && <div className="review-actions"><button className="table-action" type="button" disabled={canReviewItem && row.reviewStatus === "approved" && !row.reviewNeedsPublish} onClick={() => onReview?.(row.id, reviewType, "approved")}>{needsPublish ? "Publish" : "Approve"}</button><button className="table-action table-action-danger" type="button" disabled={canReviewItem && row.reviewStatus === "rejected"} onClick={() => onReview?.(row.id, reviewType, "rejected")}>Reject</button></div>}</td>;
    })}
      {section === "Staff" && onEditStaff && onSetStaffActive && <td className="row-actions"><button className="table-action" type="button" onClick={() => {
        if (row.staff) onEditStaff(row.staff);
      }}>Edit</button><button className="table-action" type="button" disabled={!row.staff?.is_active} onClick={() => {
        if (row.staff) onSetStaffActive(row.staff, false);
      }}>Disable</button><button className="table-action" type="button" disabled={row.staff?.is_active} onClick={() => {
        if (row.staff) onSetStaffActive(row.staff, true);
      }}>Enable</button></td>}
    </tr>)}</tbody></table>{visibleRows.length === 0 && <div className="empty-search">{query ? `No results for “${query}”.` : reviewableSection && reviewFilter !== "all" ? reviewFilter === "unpublished" ? "No approved menu items are unpublished." : `No ${reviewFilter === "pending" ? `${sectionLabel} need approval` : `${reviewFilter} ${sectionLabel}`} found.` : `No ${section.toLowerCase()} records found.`}</div>}</div><div className="table-pagination"><span>Showing <strong>{visibleRows.length}</strong> records {reviewableSection ? reviewFilter === "all" ? query ? "· matching records" : `· all ${sectionLabel} statuses` : reviewFilter === "unpublished" ? "· approved but unavailable to customers" : `· ${reviewFilter === "pending" ? "awaiting approval" : reviewFilter}` : "· latest 500"}</span></div></>}
  </section>;
}

export function Reports({ data, onExport, onSavePdf }: { data: DashboardData; onExport: () => void; onSavePdf: () => void }) {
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
    <section className="panel report-highlight"><span className="eyebrow">PAST 7 DAYS</span><h2>Your week,<br />at a glance.</h2><p>Order revenue is calculated from customer orders in Supabase.</p><div className="report-highlight-stats"><div><small>REVENUE</small><strong>{data.errors.Orders ? "—" : money(weeklyTotal)}</strong></div><div><small>ORDERS</small><strong>{data.errors.Orders ? "—" : weeklyOrders.length}</strong></div></div><div className="report-actions"><button className="report-export" onClick={onExport}><Icon name="download" size={16} /> Export orders CSV</button><button className="report-export" onClick={onSavePdf}><Icon name="download" size={16} /> Save as PDF</button></div><div className="report-flower">✳</div></section>
    <section className="panel report-list"><div className="panel-heading"><div><h2>At a glance</h2><p>From your Supabase records</p></div><Icon name="report" size={18} /></div>
      <div className="report-stat"><span className="report-stat-icon stat-sage"><Icon name="chart" size={18} /></span><span><small>Average order · latest records</small><strong>{data.errors.Orders || average === null ? "—" : money(average)}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-peach"><Icon name="users" size={18} /></span><span><small>Active staff · latest 500</small><strong>{data.errors.Staff ? "—" : data.staff.filter((staff) => staff.is_active).length}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-blue"><Icon name="calendar" size={18} /></span><span><small>Upcoming bookings · loaded</small><strong>{data.errors.Bookings ? "—" : data.bookings.filter((booking) => booking.event_date >= dateKey(new Date())).length}</strong></span></div>
      <div className="report-stat"><span className="report-stat-icon stat-lilac"><Icon name="utensils" size={18} /></span><span><small>Top ordered item · loaded orders</small><strong>{data.errors.Orders ? "—" : topItem?.[0] ?? "—"}</strong></span><span className="top-selling">{!data.errors.Orders && topItem ? `${topItem[1]} sold` : ""}</span></div>
    </section>
  </div>;
}

export type StaffFormValues = {
  full_name: string;
  email: string;
  address: string;
  phone_number: string | null;
  role: string;
  password?: string;
};

export function StaffForm({ staff, busy, onClose, onSave }: {
  staff: StaffRow | null;
  busy: boolean;
  onClose: () => void;
  onSave: (values: StaffFormValues) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values: StaffFormValues = {
      full_name: String(formData.get("full_name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      address: String(formData.get("address") ?? "").trim(),
      phone_number: String(formData.get("phone_number") ?? "").trim() || null,
      role: String(formData.get("role") ?? "").trim(),
    };
    if (staff) {
      onSave(values);
      return;
    }
    onSave({ ...values, password: String(formData.get("password") ?? "") });
  }

  return <div className="staff-modal-backdrop">
    <section className="staff-modal" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title">
      <div className="staff-modal-heading"><div><span className="eyebrow">STAFF ACCESS</span><h2 id="staff-modal-title">{staff ? "Update staff member" : "Add staff member"}</h2><p>{staff ? "Update their team details." : "Save their details to the staff list. No email will be sent."}</p></div><button className="modal-close" type="button" onClick={onClose} aria-label="Close dialog">×</button></div>
      <form className="staff-form" onSubmit={submit}>
        <label htmlFor="staff-full-name">Full name</label>
        <input id="staff-full-name" name="full_name" defaultValue={staff?.full_name ?? ""} maxLength={120} required />
        <label htmlFor="staff-email">Login email</label>
        <input id="staff-email" name="email" type="email" autoComplete="email" defaultValue={staff?.email ?? ""} maxLength={254} required />
        {!staff && <>
          <label htmlFor="staff-password">Initial password</label>
          <input id="staff-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <small className="staff-form-hint">At least 8 characters. No email will be sent.</small>
        </>}
        <label htmlFor="staff-address">Staff address</label>
        <textarea id="staff-address" name="address" defaultValue={staff?.address ?? ""} maxLength={500} required rows={3} />
        <label htmlFor="staff-phone">Phone number</label>
        <input id="staff-phone" name="phone_number" type="tel" defaultValue={staff?.phone_number ?? ""} maxLength={40} />
        <label htmlFor="staff-role">Job title / role</label>
        <input id="staff-role" name="role" defaultValue={staff?.role ?? "Staff"} maxLength={80} required />
        <div className="staff-form-actions"><button className="outline-button" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="primary-button compact-button" type="submit" disabled={busy}>{busy ? "Saving…" : staff ? "Save changes" : "Save staff member"}</button></div>
      </form>
    </section>
  </div>;
}
