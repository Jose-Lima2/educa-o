-- Correções da auditoria: autoria dos comunicados e histórico do contrato.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into public.municipios (id, nome, uf, codigo_ibge) values
  ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001');
insert into auth.users (id, instance_id, aud, role, email) values
  ('c1000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gerente@alfa.test'),
  ('c2000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coord@alfa.test');
update public.contratos set valor_mensal = 1234 where municipio_id = 'a0000000-0000-0000-0000-000000000000';

set local role authenticated;
set local request.jwt.claims = '{"sub":"c1000000-0000-0000-0000-000000000000","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
insert into public.comunicados (id, municipio_id, segmento, titulo, texto) values
  ('d1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_iniciais', 'Aviso da gerência', 'Texto');
select is_empty($$ select 1 from public.audit_log where tabela = 'contratos' $$, 'gerente não lê o histórico do contrato');

set local request.jwt.claims = '{"sub":"c2000000-0000-0000-0000-000000000000","papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
update public.comunicados set titulo = 'Alterado' where id = 'd1000000-0000-0000-0000-000000000000';
delete from public.comunicados where id = 'd1000000-0000-0000-0000-000000000000';
select results_eq($$ select titulo from public.comunicados where id = 'd1000000-0000-0000-0000-000000000000' $$,
  $$ values ('Aviso da gerência'::text) $$, 'coordenação não altera nem apaga comunicado da gerente');

insert into public.comunicados (id, municipio_id, segmento, titulo, texto, criado_por) values
  ('d2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_iniciais', 'Em nome da gerente', 'Texto', 'c1000000-0000-0000-0000-000000000000');
select results_eq($$ select criado_por from public.comunicados where id = 'd2000000-0000-0000-0000-000000000000' $$,
  $$ values ('c2000000-0000-0000-0000-000000000000'::uuid) $$, 'o autor é sempre quem está logado');
select lives_ok($$ update public.comunicados set titulo = 'Meu aviso' where id = 'd2000000-0000-0000-0000-000000000000' $$, 'coordenação edita o próprio comunicado');

set local request.jwt.claims = '{"sub":"c1000000-0000-0000-0000-000000000000","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
delete from public.comunicados where id = 'd2000000-0000-0000-0000-000000000000';
select is_empty($$ select 1 from public.comunicados where id = 'd2000000-0000-0000-0000-000000000000' $$, 'gerente apaga comunicado da coordenação');

reset role;
select throws_ok($$ update public.membros set nome = E'Ana\nFalsa' where false or true $$, '23514', null, 'nome com quebra de linha é recusado');

select * from finish();
rollback;
