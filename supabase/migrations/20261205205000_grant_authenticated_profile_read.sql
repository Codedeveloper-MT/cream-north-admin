grant select on table public.profiles to authenticated;

-- Creates (or resets) 3 owner accounts, confirms their emails,
-- sets their passwords, and makes them owners in public.profiles.
-- Safe to run more than once.

create extension if not exists pgcrypto;

do $$
declare
  r record;
  uid uuid;
begin
  for r in
    select * from (values
      ('owner1@creamnorth.com', 'Owner One',   'Mp1l03n#l3'),
      ('owner2@creamnorth.com', 'Owner Two',   'Cn2026#Mt.Ntanda'),
      ('owner3@creamnorth.com', 'Owner Three', 'Cn#9bL5z!Hd6')
    ) as t(email, full_name, pw)
  loop
    select id into uid from auth.users where email = r.email;

    if uid is null then
      -- User does not exist yet: create it
      uid := gen_random_uuid();

      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
        r.email, crypt(r.pw, gen_salt('bf')),
        now(), '{"provider":"email","providers":["email"]}',
        jsonb_build_object('full_name', r.full_name),
        now(), now(), '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, provider_id, identity_data, provider,
        last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), uid, uid::text,
        jsonb_build_object('sub', uid::text, 'email', r.email, 'email_verified', true),
        'email', now(), now(), now()
      );
    else
      -- User already exists: reset password and make sure email is confirmed
      update auth.users
      set encrypted_password = crypt(r.pw, gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now()
      where id = uid;
    end if;

    -- Make them an owner
    insert into public.profiles (id, full_name, email, role, phone, created_at)
    values (uid, r.full_name, r.email, 'owner', null, now())
    on conflict (id) do update set
      full_name = excluded.full_name,
      email = excluded.email,
      role = excluded.role,
      phone = excluded.phone;
  end loop;
end $$;

-- Check the result: should return 3 rows with role = owner
select id, full_name, email, role from public.profiles where role = 'owner';

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'staff', 'admin', 'owner'));