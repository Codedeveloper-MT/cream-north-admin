import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type {
  DashboardData,
  DashboardRow,
  DataSectionName,
  BookingRow,
  MenuRow,
  MenuItemPriceRequestRow,
  OrderRow,
  OrderItemRow,
  OwnerProfile,
  OwnerMutation,
  StaffRow,
  SectionName,
} from "@/lib/owner-dashboard/types";

type Supabase = SupabaseClient<Database>;
type PageResult<T> = { data: T[]; error: string | null };
type QueryPage<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

const zar = new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 });
const priceRequestFields = "id,menu_item_id,requested_by,old_price,requested_price,status,reviewed_by,reviewed_at,created_at,is_sale,original_price,promotion_type,promotion_note,promotion_start_date,promotion_end_date";
const pageSize = 500;

export const displayError = (error: unknown) => error instanceof Error ? error.message : "An unexpected error occurred.";
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const money = (value: number | null | undefined) => zar.format(Number(value ?? 0));
export const shortDate = (value: string) => new Date(value).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
export const dateTime = (value: string) => new Date(value).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const shortTime = (value: string) => value.slice(0, 5);

async function loadAllPages<T>(loadPage: QueryPage<T>): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await loadPage(offset, offset + pageSize - 1);
    if (error) return { data: [], error: error.message };
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return { data: rows, error: null };
  }
}

function loadAllStaff(client: Supabase) {
  return loadAllPages<StaffRow>((from, to) => client
    .from("staff_profiles")
    .select("id,staff_number,full_name,email,phone_number,address,role,is_active,created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to));
}

function loadAllOrders(client: Supabase) {
  return loadAllPages<OrderRow>((from, to) => client
    .from("customer_orders")
    .select("id,order_number,customer_name,fulfillment_method,status,subtotal,delivery_fee,total_amount,payment_status,payment_method,created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to));
}

function loadAllOrderItems(client: Supabase) {
  return loadAllPages<OrderItemRow>((from, to) => client
    .from("customer_order_items")
    .select("id,order_id,menu_item_id,item_name,quantity,unit_price,line_total,created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to));
}

function loadAllBookings(client: Supabase) {
  return loadAllPages<BookingRow>((from, to) => client
    .from("customer_bookings")
    .select("id,booking_reference,customer_id,customer_name,customer_phone,customer_email,event_type,event_date,start_time,end_time,guest_count,venue,description,status,created_at")
    .order("event_date", { ascending: false })
    .order("id", { ascending: true })
    .range(from, to));
}

async function loadAllMenuItems(client: Supabase): Promise<{ data: MenuRow[]; error: string | null }> {
  const { data, error } = await client.auth.getSession();
  if (error) return { data: [], error: `Could not verify your session: ${error.message}` };
  if (!data.session) return { data: [], error: "Sign in again to load menu items." };

  const response = await fetch("/api/owner/menu", {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
    cache: "no-store",
  });
  const result = await response.json() as { items?: MenuRow[]; error?: string };
  if (!response.ok) return { data: [], error: result.error || "Could not load menu from Supabase." };
  if (!Array.isArray(result.items)) return { data: [], error: "The menu response from Supabase was invalid." };
  return { data: result.items, error: null };
}

async function loadAllPriceRequests(client: Supabase): Promise<{ data: MenuItemPriceRequestRow[]; error: string | null }> {
  const requests: MenuItemPriceRequestRow[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("menu_item_price_requests")
      .select(priceRequestFields)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) return { data: [], error: error.message };
    requests.push(...data);
    if (data.length < pageSize) return { data: requests, error: null };
  }
}

export async function loadDashboardData(client: Supabase): Promise<DashboardData> {
  const [staffResult, orderResult, orderItemResult, menuResult, priceRequestResult, bookingResult] = await Promise.all([
    loadAllStaff(client),
    loadAllOrders(client),
    loadAllOrderItems(client),
    loadAllMenuItems(client),
    loadAllPriceRequests(client),
    loadAllBookings(client),
  ]);

  const errors: DashboardData["errors"] = {};
  if (staffResult.error) errors.Staff = `Could not load staff: ${staffResult.error}`;
  if (orderResult.error) errors.Orders = `Could not load orders: ${orderResult.error}`;
  if (orderItemResult.error) errors.Orders = `Could not load order items: ${orderItemResult.error}`;
  if (menuResult.error) {
    errors.Menu = `Could not load menu: ${menuResult.error}`;
  }
  if (priceRequestResult.error) errors.Sales = `Could not load price requests: ${priceRequestResult.error}`;
  if (bookingResult.error) errors.Bookings = `Could not load bookings: ${bookingResult.error}`;

  return {
    staff: staffResult.data,
    orders: orderResult.data,
    menu: menuResult.error ? [] : menuResult.data,
    priceRequests: priceRequestResult.error ? [] : priceRequestResult.data,
    bookings: bookingResult.data,
    orderItems: orderItemResult.data,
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
  return value.startsWith("pending")
    || value.startsWith("awaiting_")
    || ["wait_for_approval", "waiting_for_approval", "waiting_approval"].includes(value);
}

export function getPendingReviewCounts(menu: MenuRow[], bookings: BookingRow[], priceRequests: MenuItemPriceRequestRow[]) {
  return {
    menu: menu.filter((item) => isPendingReview(item.status)).length,
    sales: menu.filter((item) => isSpecial(item) && isPendingReview(item.status)).length
      + priceRequests.filter((request) => isPendingReview(request.status)).length,
    bookings: bookings.filter((booking) => isPendingReview(booking.status)).length,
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
    const specials = data.menu.filter(isSpecial).map((item) => {
      const oldPrice = item.regular_price;
      const price = oldPrice !== null && oldPrice !== item.price
        ? `${money(oldPrice)} → ${money(item.price)}`
        : money(item.price);
      return {
        id: item.id,
        pendingReview: isPendingReview(item.status),
        reviewStatus: normalizedStatus(item.status),
        reviewAction: "sale" as const,
        cells: [
          item.name,
          item.promotion_note || item.promotion_type || "Weekly special",
          price,
          specialSchedule(item),
          specialStatus(item),
        ],
      };
    });
    const menuItems = new Map(data.menu.map((item) => [item.id, item]));
    const priceRequests = data.priceRequests.map((request) => {
      const item = menuItems.get(request.menu_item_id);
      const schedule = request.promotion_start_date && request.promotion_end_date
        ? `${shortDate(request.promotion_start_date)} – ${shortDate(request.promotion_end_date)}`
        : request.promotion_start_date
          ? `From ${shortDate(request.promotion_start_date)}`
          : request.promotion_end_date
            ? `Until ${shortDate(request.promotion_end_date)}`
            : `Requested ${shortDate(request.created_at)}`;
      return {
        id: request.id,
        pendingReview: isPendingReview(request.status),
        reviewStatus: normalizedStatus(request.status),
        reviewAction: "price-request" as const,
        cells: [
          item?.name ?? "Menu item unavailable",
          request.promotion_note || request.promotion_type || (request.is_sale ? "Sale price request" : "Price change request"),
          `${money(request.old_price)} → ${money(request.requested_price)}`,
          schedule,
          approvalLabel(request.status),
        ],
      };
    });
    return [...specials, ...priceRequests];
  }
  if (section === "Menu") {
    return data.menu.map((item) => {
      const approvalStatus = normalizedStatus(item.status);
      return {
        id: item.id,
        pendingReview: isPendingReview(item.status),
        reviewStatus: approvalStatus,
        reviewAction: "menu" as const,
        reviewNeedsPublish: !item.is_available,
        cells: [
          item.name,
          item.category ?? "Uncategorized",
          money(item.price),
          item.is_available ? "Available" : "Unavailable",
          approvalLabel(approvalStatus),
        ],
      };
    }).sort((first, second) => Number(Boolean(second.pendingReview)) - Number(Boolean(first.pendingReview)));
  }
  if (section === "Bookings") {
    return data.bookings.map((booking) => ({
      id: booking.id,
      pendingReview: isPendingReview(booking.status),
      reviewStatus: normalizedStatus(booking.status),
      cells: [booking.customer_name, `${shortDate(booking.event_date)} · ${shortTime(booking.start_time)}`, `${booking.guest_count} guests`, booking.venue, booking.status],
    }));
  }
  const orderItemsByOrder = new Map<string, string[]>();
  data.orderItems.forEach((item) => {
    const items = orderItemsByOrder.get(item.order_id) ?? [];
    items.push(`${item.item_name} ×${item.quantity}`);
    orderItemsByOrder.set(item.order_id, items);
  });
  return data.orders.map((order) => {
    const itemNames = orderItemsByOrder.get(order.id)?.join(", ") ?? "";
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
  if (value.startsWith("pending") || value.startsWith("awaiting_") || ["wait_for_approval", "waiting_for_approval", "waiting_approval", "preparing", "arriving", "unavailable", "inactive", "disabled", "cancelled", "rejected", "paused", "expired"].includes(value)) return "status-amber";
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

