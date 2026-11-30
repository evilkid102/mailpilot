create or replace function pg_temp.make_user(p_email text, p_password text, p_name text)
returns uuid language plpgsql as $$
declare
  uid uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
          jsonb_build_object('sub', uid::text, 'email', p_email, 'email_verified', true),
          'email', now(), now(), now());
  return uid;
end;
$$;

do $$
declare
  demo_owner uuid := pg_temp.make_user('demo@mailpilot.test', 'demo-password-123', 'Morgan Hale');
  agent_one uuid := pg_temp.make_user('priya@mailpilot.test', 'demo-password-123', 'Priya Shah');
  agent_two uuid := pg_temp.make_user('tom@mailpilot.test', 'demo-password-123', 'Tom Becker');
  admin_user uuid := pg_temp.make_user('admin@mailpilot.test', 'admin-password-123', 'Platform Admin');
begin
  update public.profiles set is_platform_admin = true where id = admin_user;
  perform public.seed_demo_workspace(demo_owner, array[agent_one, agent_two]);
end;
$$;
