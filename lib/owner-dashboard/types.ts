import type { Database } from "@/lib/supabase/database.types";

export type SectionName = "Overview" | "Staff" | "Orders" | "Sales" | "Menu" | "Bookings" | "Reports";
export type DataSectionName = Exclude<SectionName, "Overview" | "Reports">;

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type StaffRow = Database["public"]["Tables"]["staff_profiles"]["Row"];
export type MenuRow = Database["public"]["Tables"]["menu_items"]["Row"];
export type MenuItemPriceRequestRow = Database["public"]["Tables"]["menu_item_price_requests"]["Row"];
export type OrderRow = Database["public"]["Tables"]["customer_orders"]["Row"];
export type OrderItemRow = Database["public"]["Tables"]["customer_order_items"]["Row"];
export type BookingRow = Database["public"]["Tables"]["customer_bookings"]["Row"];

export type OwnerProfile = Pick<ProfileRow, "full_name" | "email" | "role">;

export type DashboardData = {
  staff: StaffRow[];
  menu: MenuRow[];
  priceRequests: MenuItemPriceRequestRow[];
  orders: OrderRow[];
  orderItems: OrderItemRow[];
  bookings: BookingRow[];
  errors: Partial<Record<DataSectionName, string>>;
};

export type DashboardRow = {
  id: string;
  cells: string[];
  pendingReview?: boolean;
  reviewStatus?: string;
  reviewAction?: "menu" | "sale" | "price-request";
  reviewNeedsPublish?: boolean;
  staff?: StaffRow;
};

export type OwnerMutation =
  | { action: "create-staff"; full_name: string; email: string; password: string; address: string; phone_number: string | null; role: string }
  | { action: "update-staff"; id: string; full_name: string; email: string; address: string; phone_number: string | null; role: string; password?: string }
  | { action: "delete-staff"; id: string }
  | { action: "set-staff-active"; id: string; active: boolean }
  | { action: "disable-all-staff" }
  | { action: "review-menu"; id: string; decision: "approved" | "rejected" }
  | { action: "review-sale"; id: string; decision: "approved" | "rejected" }
  | { action: "review-price-request"; id: string; decision: "approved" | "rejected" }
  | { action: "review-booking"; id: string; decision: "approved" | "rejected" };

export const sectionInfo: Record<DataSectionName, { description: string; columns: string[] }> = {
  Staff: { description: "Manage staff details and access.", columns: ["TEAM MEMBER", "ROLE", "STAFF ID", "ADDRESS", "STATUS"] },
  Orders: { description: "Customer orders and payments from your restaurant.", columns: ["ORDER", "CUSTOMER", "PLACED", "ITEMS", "PAYMENT", "TOTAL"] },
  Sales: { description: "Staff-created specials and menu price requests.", columns: ["ITEM / REQUEST", "OFFER", "PRICE", "SCHEDULE", "STATUS"] },
  Menu: { description: "Your live menu, synced with Supabase.", columns: ["DISH", "CATEGORY", "PRICE", "AVAILABILITY", "REVIEW STATUS"] },
  Bookings: { description: "Customer bookings at Cream North.", columns: ["GUEST", "DATE & TIME", "GUESTS", "VENUE", "STATUS"] },
};
