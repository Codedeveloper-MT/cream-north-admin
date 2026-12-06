import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type {
  DashboardData,
  DashboardRow,
  DataSectionName,
  MenuRow,
  OrderRow,
  OwnerProfile,
  OwnerMutation,
  SectionName,
} from "@/lib/owner-dashboard/types";

type Supabase = SupabaseClient<Database>;

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 });
const menuFields = "id,name,description,price,category,is_available,status,regular_price,is_on_sale,promotion_type,promotion_note,promotion_start_date,promotion_end_date,created_at,updated_at";

export const displayError = (error: unknown) => error instanceof Error ? error.message : "An unexpected error occurred.";
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const money = (value: number | null | undefined) => zar.format(Number(value ?? 0));
export const shortDate = (value: string) => new Date(value).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
export const dateTime = (value: string) => new Date(value).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const shortTime = (value: string) => value.slice(0, 5);

async function loadAllMenuItems(client: Supabase): Promise<{ data: MenuRow[]; error: string | null }> {
  const items: MenuRow[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("menu_items")
      .select(menuFields)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) return { data: [], error: error.message };
    items.push(...data);
    if (data.length < pageSize) return { data: items, error: null };
  }
}

export async function loadDashboardData(client: Supabase): Promise<DashboardData> {
  const [staffResult, orderResult, menuResult, bookingResult] = await Promise.all([
    client.from("staff_profiles").select("id,staff_number,full_name,email,phone_number,address,role,is_active,created_at").order("created_at", { ascending: false }).limit(500),
    client.from("customer_orders").select("id,order_number,customer_name,fulfillment_method,status,subtotal,delivery_fee,total_amount,payment_status,payment_method,created_at").order("created_at", { ascending: false }).limit(500),
    loadAllMenuItems(client),
    client.from("customer_bookings").select("id,booking_reference,customer_id,customer_name,customer_phone,customer_email,event_type,event_date,start_time,end_time,guest_count,venue,description,status,created_at").order("event_date", { ascending: false }).limit(500),
  ]);

  const errors: DashboardData["errors"] = {};
  if (staffResult.error) errors.Staff = `Could not load staff: ${staffResult.error.message}`;
  if (orderResult.error) errors.Orders = `Could not load orders: ${orderResult.error.message}`;
  if (menuResult.error) {
    errors.Menu = `Could not load menu: ${menuResult.error}`;
    errors.Sales = `Could not load specials: ${menuResult.error}`;
  }
  if (bookingResult.error) errors.Bookings = `Could not load bookings: ${bookingResult.error.message}`;

  let orderItems: DashboardData["orderItems"] = [];
  if (!orderResult.error && orderResult.data.length > 0) {
    const itemsResult = await client
      .from("customer_order_items")
      .select("id,order_id,menu_item_id,item_name,quantity,unit_price,line_total,created_at")
      .in("order_id", orderResult.data.map((order) => order.id));
    if (itemsResult.error) errors.Orders = `Could not load order items: ${itemsResult.error.message}`;
    else orderItems = itemsResult.data;
  }

  return {
    staff: staffResult.data ?? [],
    orders: orderResult.data ?? [],
    menu: menuResult.error ? [] : menuResult.data,
    bookings: bookingResult.data ?? [],
    orderItems,
    errors,
  };
}

export async function getOwnerProfile(client: Supabase, userId: string): Promise<OwnerProfile> {
  const { data, error } = await client
    .from("profiles")
    .select("full_name,email,role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    const message = error.code === "42501"
      ? "The authenticated role cannot read public.profiles. Run 20261206081500_profiles_read_and_staff_address.sql in the Supabase SQL Editor, then try again."
      : error.message;
    throw new Error(`Could not verify your owner profile: ${message}`);
  }
  if (!data || !["owner", "admin"].includes(data.role.trim().toLowerCase())) {
    throw new Error("This account does not have Cream North owner access.");
  }

  return data;
}

function isSpecial(item: MenuRow) {
  return item.is_on_sale
    || Boolean(item.promotion_type?.trim())
    || Boolean(item.promotion_note?.trim())
    || Boolean(item.promotion_start_date)
    || Boolean(item.promotion_end_date);
}

function normalizedStatus(status: string) {
  return status.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function isPendingReview(status: string) {
  const value = normalizedStatus(status);
  return value.startsWith("pending") || value.startsWith("awaiting_");
}

export function getPendingReviewCounts(menu: MenuRow[]) {
  return {
    menu: menu.filter((item) => isPendingReview(item.status)).length,
    sales: menu.filter((item) => isSpecial(item) && isPendingReview(item.status)).length,
  };
}

function approvalLabel(status: string) {
  if (!status.trim()) return "Not reviewed";
  if (isPendingReview(status)) return "Pending";
  return status.trim().replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function specialStatus(item: MenuRow) {
  const approvalStatus = normalizedStatus(item.status);
  if (isPendingReview(item.status)) return "Pending";
  if (approvalStatus === "rejected") return "Rejected";
  const today = dateKey(new Date());
  if (item.promotion_end_date && item.promotion_end_date < today) return "Expired";
  if (item.promotion_start_date && item.promotion_start_date > today) return "Scheduled";
  return item.is_on_sale ? "Active" : "Paused";
}

function specialSchedule(item: MenuRow) {
  if (item.promotion_start_date && item.promotion_end_date) {
    return `${shortDate(item.promotion_start_date)} – ${shortDate(item.promotion_end_date)}`;
  }
  if (item.promotion_start_date) return `From ${shortDate(item.promotion_start_date)}`;
  if (item.promotion_end_date) return `Until ${shortDate(item.promotion_end_date)}`;
  return "No dates set";
}

export function getSectionRows(section: DataSectionName, data: DashboardData): DashboardRow[] {
  if (section === "Staff") {
    return data.staff.map((staff) => ({
      id: staff.id,
      cells: [staff.full_name, staff.role, staff.staff_number, staff.address ?? "—", staff.is_active ? "Active" : "Disabled"],
      staff,
    }));
  }
  if (section === "Sales") {
    return data.menu.filter(isSpecial).map((item) => {
      const oldPrice = item.regular_price;
      const price = oldPrice !== null && oldPrice !== item.price
        ? `${money(oldPrice)} → ${money(item.price)}`
        : money(item.price);
      return {
        id: item.id,
        pendingReview: isPendingReview(item.status),
        reviewStatus: normalizedStatus(item.status),
        cells: [
          item.name,
          item.promotion_note || item.promotion_type || "Weekly special",
          price,
          specialSchedule(item),
          specialStatus(item),
        ],
      };
    });
  }
  if (section === "Menu") {
    return data.menu.map((item) => {
      const approvalStatus = normalizedStatus(item.status);
      return {
        id: item.id,
        pendingReview: isPendingReview(item.status),
        reviewStatus: approvalStatus,
        cells: [
          item.name,
          item.category ?? "Uncategorized",
          money(item.price),
          item.is_available ? "Available" : "Unavailable",
          approvalLabel(approvalStatus),
        ],
      };
    });
  }
  if (section === "Bookings") {
    return data.bookings.map((booking) => ({
      id: booking.id,
      cells: [booking.customer_name, `${shortDate(booking.event_date)} · ${shortTime(booking.start_time)}`, `${booking.guest_count} guests`, booking.venue, booking.status],
    }));
  }
  return data.orders.map((order) => {
    const itemNames = data.orderItems.filter((item) => item.order_id === order.id).map((item) => `${item.item_name} ×${item.quantity}`).join(", ");
    const payment = order.payment_method ? `${order.payment_status} · ${order.payment_method}` : order.payment_status;
    return {
      id: order.id,
      cells: [order.order_number, order.customer_name, dateTime(order.created_at), itemNames || order.fulfillment_method, payment, money(order.total_amount ?? order.subtotal)],
    };
  });
}

export function getWeeklySeries(orders: OrderRow[]) {
  const today = new Date();
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setHours(0, 0, 0, 0);
    date.setDate(today.getDate() - (6 - index));
    const value = orders.filter((order) => new Date(order.created_at).toDateString() === date.toDateString()).reduce((sum, order) => sum + Number(order.total_amount ?? order.subtotal), 0);
    return { key: dateKey(date), label: date.toLocaleDateString("en-ZA", { weekday: "short" }), value };
  });
}

export function statusClass(status: string) {
  const value = normalizedStatus(status);
  if (["active", "available", "confirmed", "completed", "paid", "approved", "succeeded"].includes(value)) return "status-green";
  if (value.startsWith("pending") || value.startsWith("awaiting_") || ["preparing", "arriving", "unavailable", "inactive", "disabled", "cancelled", "rejected", "paused", "expired"].includes(value)) return "status-amber";
  return "status-blue";
}

export function getDashboardSectionName(section: SectionName): DataSectionName | null {
  return section === "Overview" || section === "Reports" ? null : section;
}

export async function mutateOwnerData(client: Supabase, mutation: OwnerMutation): Promise<void> {
  const { data, error } = await client.auth.getSession();
  if (error) throw new Error(`Could not verify your session: ${error.message}`);
  if (!data.session) throw new Error("Please sign in again before changing owner data.");

  const response = await fetch("/api/owner/mutations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify(mutation),
  });
  const result = await response.json() as { error?: string };
  if (!response.ok) throw new Error(result.error || "The requested change could not be completed.");
}

