import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { OwnerMutation } from "@/lib/owner-dashboard/types";

type Supabase = SupabaseClient<Database>;
type AuthorizationResult =
  | { admin: Supabase; userId: string }
  | { error: string; status: 401 | 403 | 500 };

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function mutationValidationError(value: unknown): string | null {
  if (!isRecord(value) || typeof value.action !== "string") return "Request must include a valid action.";
  if (value.action === "create-staff") {
    const invalidFields: string[] = [];
    if (typeof value.full_name !== "string" || !value.full_name.trim() || value.full_name.trim().length > 120) invalidFields.push("full name");
    if (!validEmail(value.email)) invalidFields.push("email");
    if (typeof value.password !== "string" || value.password.length < 8 || value.password.length > 128) invalidFields.push("password (8–128 characters)");
    if (typeof value.address !== "string" || !value.address.trim() || value.address.trim().length > 500) invalidFields.push("address");
    if (typeof value.role !== "string" || !value.role.trim() || value.role.trim().length > 80) invalidFields.push("job title");
    if (value.phone_number !== undefined && value.phone_number !== null && (typeof value.phone_number !== "string" || value.phone_number.length > 40)) invalidFields.push("phone number");
    return invalidFields.length ? `Please check these staff fields: ${invalidFields.join(", ")}.` : null;
  }
  if (value.action === "update-staff") {
    const invalidFields: string[] = [];
    if (!isUuid(value.id)) invalidFields.push("staff ID");
    if (typeof value.full_name !== "string" || !value.full_name.trim() || value.full_name.trim().length > 120) invalidFields.push("full name");
    if (!validEmail(value.email)) invalidFields.push("email");
    if (typeof value.address !== "string" || !value.address.trim() || value.address.trim().length > 500) invalidFields.push("address");
    if (typeof value.role !== "string" || !value.role.trim() || value.role.trim().length > 80) invalidFields.push("job title");
    if (value.phone_number !== undefined && value.phone_number !== null && (typeof value.phone_number !== "string" || value.phone_number.length > 40)) invalidFields.push("phone number");
    if (value.password !== undefined && (typeof value.password !== "string" || value.password.length < 8 || value.password.length > 128)) invalidFields.push("new password (8–128 characters)");
    return invalidFields.length ? `Please check these staff fields: ${invalidFields.join(", ")}.` : null;
  }
  if (value.action === "delete-staff") {
    if (!isUuid(value.id)) return "The selected staff record has an invalid ID.";
    return null;
  }
  if (value.action === "set-staff-active") {
    if (!isUuid(value.id)) return "The selected staff record has an invalid ID. Refresh the Staff list and try again.";
    if (typeof value.active !== "boolean") return "The requested access status is invalid.";
    return null;
  }
  if (value.action === "disable-all-staff") return null;
  if (value.action === "review-menu" || value.action === "review-sale" || value.action === "review-booking" || value.action === "review-price-request") {
    return isUuid(value.id) && (value.decision === "approved" || value.decision === "rejected")
      ? null
      : "Record ID or review decision is invalid.";
  }
  return "Unknown mutation action.";
}

function validMutation(value: unknown): value is OwnerMutation {
  return mutationValidationError(value) === null;
}

async function getOwnerAndAdmin(request: Request): Promise<AuthorizationResult> {
  const authorization = request.headers.get("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: "Sign in as an owner or admin to make this change.", status: 401 as const };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceRoleKey) {
    return { error: "Supabase server credentials are not configured.", status: 500 as const };
  }

  const authClient = createClient<Database>(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(match[1]);
  if (authError || !authData.user) {
    return { error: "Your session is invalid or expired. Sign in again.", status: 401 as const };
  }

  const admin = createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) {
    const message = profileError.code === "42501"
      ? "Run 20261206081500_profiles_read_and_staff_address.sql in the Supabase SQL Editor to grant profile reads to the authenticated and server roles."
      : profileError.message;
    return { error: `Could not verify owner permissions: ${message}`, status: 500 as const };
  }
  if (!profile || !["owner", "admin"].includes(profile.role.trim().toLowerCase())) {
    return { error: "Only Cream North owners and admins can make this change.", status: 403 as const };
  }

  return { admin, userId: authData.user.id };
}

async function createStaff(admin: Supabase, mutation: Extract<OwnerMutation, { action: "create-staff" }>) {
  const fullName = mutation.full_name.trim();
  const email = mutation.email.trim().toLowerCase();
  const address = mutation.address.trim();
  const role = mutation.role.trim();
  const phone = mutation.phone_number?.trim() || null;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: mutation.password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createError) return jsonError(`Could not save staff member: ${createError.message}`, 400);
  if (!created.user) return jsonError("Supabase did not return a user record for the staff member.", 500);

  const userId = created.user.id;
  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId,
    full_name: fullName,
    email,
    phone,
    role: "staff",
  }, { onConflict: "id" });
  if (profileError) {
    const cleanup = await admin.auth.admin.deleteUser(userId);
    const detail = cleanup.error ? ` Account cleanup also failed: ${cleanup.error.message}` : "";
    return jsonError(`Could not create the staff profile: ${profileError.message}.${detail}`, 500);
  }

  const { error: staffError } = await admin.from("staff_profiles").upsert({
    id: userId,
    staff_number: `CN-${userId.replaceAll("-", "").slice(0, 8).toUpperCase()}`,
    full_name: fullName,
    email,
    address,
    phone_number: phone,
    role,
    is_active: true,
  }, { onConflict: "id" });
  if (staffError) {
    const profileCleanup = await admin.from("profiles").delete().eq("id", userId);
    const authCleanup = await admin.auth.admin.deleteUser(userId);
    const detail = [profileCleanup.error?.message, authCleanup.error?.message].filter(Boolean).join("; ");
    return jsonError(`Could not create the staff record: ${staffError.message}.${detail ? ` Cleanup also failed: ${detail}` : ""}`, 500);
  }

  return Response.json({ ok: true });
}

async function updateStaff(admin: Supabase, mutation: Extract<OwnerMutation, { action: "update-staff" }>) {
  const fullName = mutation.full_name.trim();
  const email = mutation.email.trim().toLowerCase();
  const address = mutation.address.trim();
  const role = mutation.role.trim();
  const phone = mutation.phone_number?.trim() || null;
  const [staffLookup, profileLookup, authLookup] = await Promise.all([
    admin.from("staff_profiles").select("full_name,email,address,phone_number,role").eq("id", mutation.id).maybeSingle(),
    admin.from("profiles").select("full_name,email,phone").eq("id", mutation.id).maybeSingle(),
    admin.auth.admin.getUserById(mutation.id),
  ]);
  if (staffLookup.error) return jsonError(`Could not load staff details: ${staffLookup.error.message}`, 500);
  if (!staffLookup.data) return jsonError("Staff record was not found.", 404);
  if (profileLookup.error) return jsonError(`Could not load the linked account profile: ${profileLookup.error.message}`, 500);
  if (!profileLookup.data) return jsonError("The linked account profile was not found.", 404);
  if (authLookup.error) return jsonError(`Could not load the staff login: ${authLookup.error.message}`, 500);
  const oldAuthEmail = authLookup.data.user.email;
  if (!oldAuthEmail) return jsonError("The staff login does not have an email address.", 400);

  const emailChanged = oldAuthEmail.toLowerCase() !== email;
  const { data: updatedStaff, error: staffError } = await admin.from("staff_profiles").update({
    full_name: fullName,
    email,
    address,
    role,
    phone_number: phone,
  }).eq("id", mutation.id).select("id").maybeSingle();
  if (staffError || !updatedStaff) return jsonError(`${staffError ? `Could not update staff: ${staffError.message}` : "Staff record was not found."}`, 500);

  const { data: updatedProfile, error: profileError } = await admin.from("profiles").update({
    full_name: fullName,
    email,
    phone,
  }).eq("id", mutation.id).select("id").maybeSingle();
  if (profileError || !updatedProfile) {
    const rollback = await admin.from("staff_profiles").update(staffLookup.data).eq("id", mutation.id);
    const cause = profileError ? `Staff details were saved, but the account profile could not be updated: ${profileError.message}` : "The linked account profile was not found.";
    return jsonError(`${cause}${rollback.error ? ` Staff rollback also failed: ${rollback.error.message}` : ""}`, 500);
  }

  const { error: authUpdateError } = await admin.auth.admin.updateUserById(mutation.id, {
    ...(emailChanged ? { email, email_confirm: true } : {}),
    ...(mutation.password ? { password: mutation.password } : {}),
    user_metadata: { ...authLookup.data.user.user_metadata, full_name: fullName },
  });
  if (authUpdateError) {
    const [staffRollback, profileRollback] = await Promise.all([
      admin.from("staff_profiles").update(staffLookup.data).eq("id", mutation.id),
      admin.from("profiles").update(profileLookup.data).eq("id", mutation.id),
    ]);
    const rollbackErrors = [staffRollback.error?.message, profileRollback.error?.message].filter(Boolean);
    return jsonError(`Could not update the staff login: ${authUpdateError.message}${rollbackErrors.length ? ` Database rollback also failed: ${rollbackErrors.join("; ")}` : ""}`, 400);
  }
  return Response.json({ ok: true });
}

async function deleteStaff(admin: Supabase, id: string, ownerId: string) {
  if (id === ownerId) return jsonError("You cannot delete the account you are currently using.", 400);

  const { data: staff, error: lookupError } = await admin
    .from("staff_profiles")
    .select("id,is_active")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) return jsonError(`Could not load staff record: ${lookupError.message}`, 500);
  if (!staff) return jsonError("Staff record was not found.", 404);

  const { error: banError } = await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
  if (banError) return jsonError(`Could not block the staff login: ${banError.message}`, 400);

  const { data: deleted, error: deleteError } = await admin
    .from("staff_profiles")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) {
    const rollback = await admin.auth.admin.updateUserById(id, {
      ban_duration: staff.is_active ? "none" : "876000h",
    });
    const rollbackMessage = rollback.error ? ` Login rollback also failed: ${rollback.error.message}` : "";
    return jsonError(`${deleteError ? `Could not delete staff record: ${deleteError.message}` : "Staff record was not found."}${rollbackMessage}`, 500);
  }

  return Response.json({ ok: true });
}

async function setStaffActive(admin: Supabase, id: string, active: boolean) {
  const authResult = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (authResult.error) return jsonError(`Could not ${active ? "restore" : "disable"} staff login: ${authResult.error.message}`, 400);

  const { data, error } = await admin.from("staff_profiles").update({ is_active: active }).eq("id", id).select("id").maybeSingle();
  if (error || !data) {
    const rollback = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "876000h" : "none" });
    const detail = rollback.error ? ` Login rollback also failed: ${rollback.error.message}` : "";
    return jsonError(`${error ? `Could not update staff status: ${error.message}` : "Staff record was not found."}${detail}`, 500);
  }
  return Response.json({ ok: true });
}

async function disableAllStaff(admin: Supabase) {
  const staff: { id: string }[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data: page, error: staffError } = await admin
      .from("staff_profiles")
      .select("id")
      .eq("is_active", true)
      .order("id", { ascending: true })
      .range(offset, offset + 499);
    if (staffError) return jsonError(`Could not load active staff: ${staffError.message}`, 500);
    staff.push(...page);
    if (page.length < 500) break;
  }
  if (!staff.length) return Response.json({ ok: true, count: 0 });

  const bannedIds: string[] = [];
  for (const member of staff) {
    const { error } = await admin.auth.admin.updateUserById(member.id, { ban_duration: "876000h" });
    if (error) {
      const rollbacks = await Promise.all(bannedIds.map((id) => admin.auth.admin.updateUserById(id, { ban_duration: "none" })));
      const rollbackError = rollbacks.find((result) => result.error)?.error;
      return jsonError(`Could not disable staff login ${member.id}: ${error.message}${rollbackError ? ` Login rollback also failed: ${rollbackError.message}` : ""}`, 500);
    }
    bannedIds.push(member.id);
  }

  const updatedIds: string[] = [];
  for (let offset = 0; offset < bannedIds.length; offset += 100) {
    const ids = bannedIds.slice(offset, offset + 100);
    const { error: updateError } = await admin.from("staff_profiles").update({ is_active: false }).in("id", ids);
    if (updateError) {
      const databaseRollbacks = await Promise.all(Array.from({ length: Math.ceil(updatedIds.length / 100) }, (_, index) =>
        admin.from("staff_profiles").update({ is_active: true }).in("id", updatedIds.slice(index * 100, index * 100 + 100)),
      ));
      const rollbacks = await Promise.all(bannedIds.map((id) => admin.auth.admin.updateUserById(id, { ban_duration: "none" })));
      const rollbackErrors = [
        ...databaseRollbacks.map((result) => result.error?.message),
        ...rollbacks.map((result) => result.error?.message),
      ].filter(Boolean);
      return jsonError(`Could not disable all staff records: ${updateError.message}${rollbackErrors.length ? ` Rollback also failed: ${rollbackErrors.join("; ")}` : ""}`, 500);
    }
    updatedIds.push(...ids);
  }

  return Response.json({ ok: true, count: bannedIds.length });
}

async function reviewItem(admin: Supabase, mutation: Extract<OwnerMutation, { action: "review-menu" | "review-sale" }>) {
  const update = mutation.action === "review-sale"
    ? { status: mutation.decision, is_on_sale: mutation.decision === "approved" }
    : { status: mutation.decision, is_available: mutation.decision === "approved" };
  const { data, error } = await admin
    .from("menu_items")
    .update(update)
    .eq("id", mutation.id)
    .select("id")
    .maybeSingle();
  if (error) return jsonError(`Could not review item: ${error.message}`, 400);
  if (!data) return jsonError("Menu item or sale was not found. Refresh and try again.", 404);
  return Response.json({ ok: true });
}

function isAwaitingBookingApproval(status: string) {
  const value = status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return value.startsWith("pending")
    || value.startsWith("awaiting_")
    || ["wait_for_approval", "waiting_for_approval", "waiting_approval"].includes(value);
}

async function reviewBooking(admin: Supabase, mutation: Extract<OwnerMutation, { action: "review-booking" }>) {
  const { data: booking, error: lookupError } = await admin
    .from("customer_bookings")
    .select("id,status")
    .eq("id", mutation.id)
    .maybeSingle();
  if (lookupError) return jsonError(`Could not load booking status: ${lookupError.message}`, 500);
  if (!booking) return jsonError("Booking was not found. Refresh and try again.", 404);
  if (!isAwaitingBookingApproval(booking.status)) return jsonError("This booking is no longer waiting for approval.", 409);

  const nextStatus = mutation.decision === "approved" ? "waiting_call" : "cancelled";
  const { data, error } = await admin
    .from("customer_bookings")
    .update({ status: nextStatus })
    .eq("id", mutation.id)
    .eq("status", booking.status)
    .select("id")
    .maybeSingle();
  if (error) return jsonError(`Could not review booking: ${error.message}`, 400);
  if (!data) return jsonError("Booking status changed. Refresh and try again.", 409);
  return Response.json({ ok: true });
}

async function reviewPriceRequest(admin: Supabase, mutation: Extract<OwnerMutation, { action: "review-price-request" }>, reviewerId: string) {
  const { error } = await admin.rpc("review_menu_item_price_request", {
    p_request_id: mutation.id,
    p_decision: mutation.decision,
    p_reviewed_by: reviewerId,
  });
  if (error) {
    const status = error.code === "P0002" ? 404 : error.code === "P0001" ? 409 : 400;
    return jsonError(`Could not review price request: ${error.message}`, status);
  }
  return Response.json({ ok: true });
}

export async function POST(request: Request) {
  const authorization = await getOwnerAndAdmin(request);
  if (!("admin" in authorization)) return jsonError(authorization.error, authorization.status);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }
  const validationError = mutationValidationError(body);
  if (validationError) return jsonError(validationError, 400);
  if (!validMutation(body)) return jsonError("The mutation could not be validated.", 400);

  const { admin, userId } = authorization;
  if (body.action === "create-staff") return createStaff(admin, body);
  if (body.action === "update-staff") return updateStaff(admin, body);
  if (body.action === "delete-staff") return deleteStaff(admin, body.id, userId);
  if (body.action === "set-staff-active") return setStaffActive(admin, body.id, body.active);
  if (body.action === "disable-all-staff") return disableAllStaff(admin);
  if (body.action === "review-booking") return reviewBooking(admin, body);
  if (body.action === "review-price-request") return reviewPriceRequest(admin, body, userId);
  return reviewItem(admin, body);
}
