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

export function ConfirmStaffDeleteDialog({ staffName, onCancel, onConfirm }: {
  staffName: string;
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
      aria-labelledby="staff-delete-title"
      aria-describedby="staff-delete-description"
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <span className="confirm-modal-icon"><Icon name="lock" size={19} /></span>
      <span className="eyebrow">STAFF ACCESS</span>
      <h2 id="staff-delete-title">Remove this staff member?</h2>
      <p id="staff-delete-description">This removes <strong>{staffName}</strong> from the staff list and blocks sign-in. Their linked account is retained to preserve menu and order history.</p>
      <div className="confirm-modal-actions">
        <button className="outline-button" type="button" onClick={onCancel} autoFocus>Cancel</button>
        <button className="confirm-danger-button" type="button" onClick={onConfirm}>Remove staff</button>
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
  onDeleteStaff,
  onReview,
}: {
  section: DataSectionName;
  rows: DashboardRow[];
  error?: string;
  query: string;
  onEditStaff?: (staff: StaffRow) => void;
  onSetStaffActive?: (staff: StaffRow | null, active: boolean) => void;
  onDeleteStaff?: (staff: StaffRow) => void;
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
      {section === "Staff" && onEditStaff && onSetStaffActive && onDeleteStaff && <td className="row-actions"><button className="table-action" type="button" onClick={() => {
        if (row.staff) onEditStaff(row.staff);
      }}>Edit</button><button className="table-action" type="button" disabled={!row.staff?.is_active} onClick={() => {
        if (row.staff) onSetStaffActive(row.staff, false);
      }}>Disable</button><button className="table-action" type="button" disabled={row.staff?.is_active} onClick={() => {
        if (row.staff) onSetStaffActive(row.staff, true);
      }}>Enable</button><button className="table-action table-action-danger" type="button" onClick={() => {
        if (row.staff) onDeleteStaff(row.staff);
      }}>Delete</button></td>}
    </tr>)}</tbody></table>{visibleRows.length === 0 && <div className="empty-search">{query ? `No results for “${query}”.` : reviewableSection && reviewFilter !== "all" ? reviewFilter === "unpublished" ? "No approved menu items are unpublished." : `No ${reviewFilter === "pending" ? `${sectionLabel} need approval` : `${reviewFilter} ${sectionLabel}`} found.` : `No ${section.toLowerCase()} records found.`}</div>}</div><div className="table-pagination"><span>Showing <strong>{visibleRows.length}</strong> records {reviewableSection ? reviewFilter === "all" ? query ? "· matching records" : `· all ${sectionLabel} statuses` : reviewFilter === "unpublished" ? "· approved but unavailable to customers" : `· ${reviewFilter === "pending" ? "awaiting approval" : reviewFilter}` : "· all records"}</span></div></>}
  </section>;
}

type ReportTableProps = {
  title: string;
  headers: string[];
  rows: string[][];
  error?: string;
};

function ReportTable({ title, headers, rows, error }: ReportTableProps) {
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const firstVisible = currentPage * pageSize;
  const lastVisible = Math.min(firstVisible + pageSize, rows.length);

  return <section className="panel report-table-panel">
    <div className="panel-heading report-table-heading"><div><h2>{title}</h2><p>{error ? "Data could not be loaded" : `${rows.length} records`}</p></div></div>
    {error ? <DataError message={error} /> : <div className="report-table-scroll">
      <table className="report-table">
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, rowIndex) => <tr className={rowIndex < firstVisible || rowIndex >= lastVisible ? "report-overflow-row" : ""} key={`${row[0]}-${rowIndex}`}>
            {row.map((cell, cellIndex) => <td key={`${cellIndex}-${cell}`}>{cell}</td>)}
          </tr>)}
        </tbody>
      </table>
      {rows.length === 0 && <div className="empty-search">No matching records.</div>}
      {rows.length > pageSize && <div className="report-pagination">
        <span>Showing {firstVisible + 1}–{lastVisible} of {rows.length}</span>
        <div>
          <button type="button" className="outline-button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <button type="button" className="outline-button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>
      </div>}
    </div>}
  </section>;
}

function reportStatusKey(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function reportDate(value: string) {
  return value.slice(0, 10);
}

export function Reports({ data, onExport, onSavePdf }: { data: DashboardData; onExport: () => void; onSavePdf: () => void }) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const statusOptions = [...new Set([
    ...data.staff.map((staff) => staff.is_active ? "Active" : "Disabled"),
    ...data.orders.map((order) => order.status),
    ...data.menu.map((item) => item.status),
    ...data.priceRequests.map((request) => request.status),
    ...data.bookings.map((booking) => booking.status),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const inDateRange = (value: string) => {
    const date = reportDate(value);
    return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo);
  };
  const matchesStatus = (value: string) => statusFilter === "all" || reportStatusKey(value) === statusFilter;
  const staff = data.staff.filter((row) => inDateRange(row.created_at) && matchesStatus(row.is_active ? "Active" : "Disabled"));
  const orders = data.orders.filter((row) => inDateRange(row.created_at) && matchesStatus(row.status));
  const menu = data.menu.filter((row) => inDateRange(row.created_at) && matchesStatus(row.status));
  const priceRequests = data.priceRequests.filter((row) => inDateRange(row.created_at) && matchesStatus(row.status));
  const bookings = data.bookings.filter((row) => inDateRange(row.event_date) && matchesStatus(row.status));
  const orderItemsByOrder = new Map<string, string[]>();
  data.orderItems.forEach((item) => {
    const items = orderItemsByOrder.get(item.order_id) ?? [];
    items.push(`${item.item_name} ×${item.quantity}`);
    orderItemsByOrder.set(item.order_id, items);
  });
  const specials = menu.filter((item) => item.is_on_sale
    || Boolean(item.promotion_type?.trim())
    || Boolean(item.promotion_note?.trim())
    || Boolean(item.promotion_start_date)
    || Boolean(item.promotion_end_date));
  const menuNames = new Map(data.menu.map((item) => [item.id, item.name]));
  const totalOrderValue = orders.reduce((sum, order) => sum + Number(order.total_amount ?? order.subtotal), 0);
  const clearFilters = () => {
    setDateFrom("");
    setDateTo("");
    setStatusFilter("all");
  };

  return <div className="reports-view">
    <header className="report-header"><span className="eyebrow">CREAM NORTH · BUSINESS REPORT</span><h2>Restaurant activity</h2><p>Full staff, orders, sales, menu and booking records from Supabase. Date filters use booking event dates and creation dates for other records.</p></header>
    <section className="report-filters" aria-label="Report filters">
      <label>From date<input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} /></label>
      <label>To date<input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} /></label>
      <label>Status<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
        <option value="all">All statuses</option>
        {statusOptions.map((status) => <option key={status} value={reportStatusKey(status)}>{status.replace(/[_-]+/g, " ")}</option>)}
      </select></label>
      <button className="outline-button" type="button" onClick={clearFilters}>Clear filters</button>
      <div className="report-actions">
        <button className="outline-button" type="button" onClick={onExport}><Icon name="download" size={15} /> Export orders CSV</button>
        <button className="primary-button compact-button" type="button" onClick={onSavePdf}><Icon name="download" size={15} /> Save as PDF</button>
      </div>
    </section>
    <section className="report-summary" aria-label="Report totals">
      <article><span>Total staff</span><strong>{data.errors.Staff ? "—" : data.staff.length}</strong><small>{data.errors.Staff ? "Unavailable" : `${data.staff.filter((row) => row.is_active).length} active`}</small></article>
      <article><span>Filtered order value</span><strong>{data.errors.Orders ? "—" : money(totalOrderValue)}</strong><small>{data.errors.Orders ? "Unavailable" : `${orders.length} orders`}</small></article>
      <article><span>Menu items</span><strong>{data.errors.Menu ? "—" : menu.length}</strong><small>{data.errors.Menu ? "Unavailable" : `${specials.length} specials in range`}</small></article>
      <article><span>Bookings</span><strong>{data.errors.Bookings ? "—" : bookings.length}</strong><small>{data.errors.Bookings ? "Unavailable" : "Matching filters"}</small></article>
    </section>
    <div className="report-tables">
      <ReportTable key="staff" title="Staff" headers={["Name", "Staff ID", "Email", "Role", "Access", "Added"]} rows={staff.map((row) => [row.full_name, row.staff_number, row.email ?? "—", row.role, row.is_active ? "Active" : "Disabled", reportDate(row.created_at)])} error={data.errors.Staff} />
      <ReportTable key="orders" title="Orders and sales" headers={["Order", "Date", "Customer", "Items", "Order status", "Payment", "Total"]} rows={orders.map((row) => [row.order_number, reportDate(row.created_at), row.customer_name, orderItemsByOrder.get(row.id)?.join(", ") || row.fulfillment_method, row.status, [row.payment_status, row.payment_method].filter(Boolean).join(" · "), money(row.total_amount ?? row.subtotal)])} error={data.errors.Orders} />
      <ReportTable key="specials" title="Menu specials" headers={["Item", "Offer", "Regular price", "Special price", "Promotion dates", "Review status"]} rows={specials.map((row) => [row.name, row.promotion_note || row.promotion_type || "Special", row.regular_price === null ? "—" : money(row.regular_price), money(row.price), [row.promotion_start_date, row.promotion_end_date].filter(Boolean).join(" – ") || "No dates set", row.status])} error={data.errors.Menu} />
      <ReportTable key="price-requests" title="Menu price requests" headers={["Item", "Old price", "Requested price", "Request type", "Status", "Requested", "Reviewed"]} rows={priceRequests.map((row) => [menuNames.get(row.menu_item_id) ?? "Menu item unavailable", money(row.old_price), money(row.requested_price), row.is_sale ? row.promotion_note || row.promotion_type || "Special price" : "Price change", row.status, reportDate(row.created_at), row.reviewed_at ? reportDate(row.reviewed_at) : "—"])} error={data.errors.Sales} />
      <ReportTable key="menu" title="Menu" headers={["Item", "Category", "Price", "Availability", "Review status", "Added"]} rows={menu.map((row) => [row.name, row.category ?? "Uncategorized", money(row.price), row.is_available ? "Available" : "Unavailable", row.status, reportDate(row.created_at)])} error={data.errors.Menu} />
      <ReportTable key="bookings" title="Bookings" headers={["Reference", "Guest", "Event date", "Time", "Guests", "Venue", "Status"]} rows={bookings.map((row) => [row.booking_reference, row.customer_name, reportDate(row.event_date), shortTime(row.start_time), String(row.guest_count), row.venue, row.status])} error={data.errors.Bookings} />
    </div>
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
      const password = String(formData.get("password") ?? "");
      onSave({ ...values, ...(password ? { password } : {}) });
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
        {staff && <>
          <label htmlFor="staff-password">New password</label>
          <input id="staff-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} />
          <small className="staff-form-hint">Leave blank to keep the current password.</small>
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
