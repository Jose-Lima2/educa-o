-- Seed SÓ do ambiente local (npx supabase db reset). Nunca roda em produção.
-- Usuário de teste local, papel dono. Credenciais de teste:
--   e-mail: dono@teste.local   senha: Tt9HqAHigOQS
do $$
declare uid uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'dono@teste.local',
    extensions.crypt('Tt9HqAHigOQS', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', 'dono@teste.local'), 'email', now(), now(), now());
  insert into public.membros (user_id, papel) values (uid, 'dono');
end $$;

-- Contas criadas à mão no teste local do fluxo de convites (somem no db reset):
--   gerente@teste.local, coordenacao@teste.local, diretor@teste.local   senha: Tt9vkBrNXQdO
