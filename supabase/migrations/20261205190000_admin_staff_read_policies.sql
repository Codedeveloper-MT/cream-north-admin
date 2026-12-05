create policy "Active admins can read all staff profiles"
on public.staff_profiles
for select
to authenticated
using (public.is_active_staff_admin());

create policy "Active admins can read all staff records"
on public.staff
for select
to authenticated
using (public.is_active_staff_admin());
