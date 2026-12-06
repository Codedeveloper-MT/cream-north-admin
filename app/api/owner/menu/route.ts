import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MenuRow } from "@/lib/owner-dashboard/types";

type Supabase = SupabaseClient<Database>;

const menuFields = "id,name,description,price,category,is_available,status,regular_price,is_on_sale,promotion_type,promotion_note,promotion_start_date,promotion_end_date,created_at,updated_at";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function getOwnerAdmin(request: Request): Promise<{ admin: Supabase } | { error: string; status: number }> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { error: "Sign in as an owner or admin to view menu items.", status: 401 };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceRoleKey) {
    return { error: "Supabase server credentials are not configured.", status: 500 };
  }

  const authClient = createClient<Database>(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return { error: "Your session is invalid or expired. Sign in again.", status: 401 };

  const admin = createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) return { error: `Could not verify owner permissions: ${profileError.message}`, status: 500 };
  if (!profile || !["owner", "admin"].includes(profile.role.trim().toLowerCase())) {
    return { error: "Only Cream North owners and admins can view menu items.", status: 403 };
  }

  return { admin };
}

export async function GET(request: Request) {
  const authorization = await getOwnerAdmin(request);
  if (!("admin" in authorization)) return jsonError(authorization.error, authorization.status);

  const items: MenuRow[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await authorization.admin
      .from("menu_items")
      .select(menuFields)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) return jsonError(`Could not load menu from Supabase: ${error.message}`, 500);
    items.push(...data);
    if (data.length < pageSize) break;
  }

  return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
}
