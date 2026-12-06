grant select on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update on table public.staff_profiles to service_role;
grant select, update on table public.menu_items to service_role;
grant select, update on table public.customer_bookings to service_role;

grant select on table
  public.staff_profiles,
  public.customer_orders,
  public.customer_order_items,
  public.menu_items,
  public.customer_bookings
to authenticated;

alter table public.staff_profiles
  add column if not exists address text;
