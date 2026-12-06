grant select, update on table public.menu_item_price_requests to service_role;
grant select on table public.menu_item_price_requests to authenticated;

create policy "Cream North owners can read menu item price requests"
on public.menu_item_price_requests
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles
    where profiles.id = (select auth.uid())
      and lower(trim(profiles.role)) in ('owner', 'admin')
  )
);

do $migration$
declare
  existing_check text;
  existing_expression text;
begin
  select pg_get_constraintdef(oid)
    into existing_check
  from pg_constraint
  where conrelid = 'public.customer_bookings'::regclass
    and conname = 'customer_bookings_status_check'
    and contype = 'c';

  if existing_check is null or left(existing_check, 7) <> 'CHECK (' then
    raise exception 'Could not find the customer_bookings_status_check constraint.';
  end if;

  existing_expression := substring(existing_check from 8 for char_length(existing_check) - 8);

  execute 'alter table public.customer_bookings drop constraint customer_bookings_status_check';
  execute format(
    'alter table public.customer_bookings add constraint customer_bookings_status_check check ((%s) or status in (%L, %L))',
    existing_expression,
    'approved',
    'rejected'
  );
end
$migration$;

create or replace function public.review_menu_item_price_request(
  p_request_id uuid,
  p_decision text,
  p_reviewed_by uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  price_request public.menu_item_price_requests%rowtype;
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid price request decision.';
  end if;

  select *
    into price_request
  from public.menu_item_price_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Price request was not found.' using errcode = 'P0002';
  end if;

  if replace(replace(lower(btrim(price_request.status)), ' ', '_'), '-', '_')
      not in ('pending', 'awaiting_approval', 'waiting_approval', 'wait_for_approval') then
    raise exception 'This price request is no longer waiting for approval.' using errcode = 'P0001';
  end if;

  if p_decision = 'approved' then
    update public.menu_items
    set price = price_request.requested_price,
        is_on_sale = price_request.is_sale,
        regular_price = case
          when price_request.is_sale then coalesce(price_request.original_price, price_request.old_price)
          else null
        end,
        promotion_type = case when price_request.is_sale then price_request.promotion_type else null end,
        promotion_note = case when price_request.is_sale then price_request.promotion_note else null end,
        promotion_start_date = case when price_request.is_sale then price_request.promotion_start_date else null end,
        promotion_end_date = case when price_request.is_sale then price_request.promotion_end_date else null end,
        updated_at = now()
    where id = price_request.menu_item_id;
  end if;

  update public.menu_item_price_requests
  set status = p_decision,
      reviewed_by = p_reviewed_by,
      reviewed_at = now()
  where id = p_request_id;
end
$function$;

revoke all on function public.review_menu_item_price_request(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.review_menu_item_price_request(uuid, text, uuid) to service_role;
