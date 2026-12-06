create policy "Cream North owners can read staff profiles"
on public.staff_profiles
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

create policy "Cream North owners can read customer orders"
on public.customer_orders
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

create policy "Cream North owners can read customer order items"
on public.customer_order_items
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

create policy "Cream North owners can read customer bookings"
on public.customer_bookings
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

create policy "Cream North owners can read menu items"
on public.menu_items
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
