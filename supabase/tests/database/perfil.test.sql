-- Configurações do perfil: a pessoa muda só o próprio nome e telefone.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.municipios (id, codigo_ibge, nome, uf) values ('c0000000-0000-0000-0000-000000000000', '3333333', 'Município C', 'PA');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'gerente@c.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'secretario@c.test');
insert into public.membros (user_id, municipio_id, papel, nome) values
  ('00000000-0000-0000-0000-0000000000c1', 'c0000000-0000-0000-0000-000000000000', 'gerente', 'Ana'),
  ('00000000-0000-0000-0000-0000000000c2', 'c0000000-0000-0000-0000-000000000000', 'secretario', 'Bia');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","papel":"gerente","municipio_id":"c0000000-0000-0000-0000-000000000000"}';

select lives_ok($$ select public.atualizar_perfil('Ana Souza', '(91) 98888-7777') $$, 'atualiza o próprio perfil');
select throws_ok($$ select public.atualizar_perfil('Ana', '123') $$, '23514', null, 'recusa telefone inválido');
-- Escrita direta na tabela segue bloqueada pela RLS (não afeta linha nenhuma)
select is_empty($$ update public.membros set papel = 'secretario' where user_id = auth.uid() returning 1 $$, 'não muda o papel direto na tabela');

reset role;
select results_eq($$ select nome, telefone, papel::text from public.membros where user_id = '00000000-0000-0000-0000-0000000000c1' $$,
  $$ values ('Ana Souza', '91988887777', 'gerente') $$, 'nome e telefone gravados, papel intacto');
select results_eq($$ select nome from public.membros where user_id = '00000000-0000-0000-0000-0000000000c2' $$,
  $$ values ('Bia') $$, 'perfil de outra pessoa intacto');

select * from finish();
rollback;
