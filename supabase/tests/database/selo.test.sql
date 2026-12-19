-- Orientações do selo: gerente escreve; escolas e coordenação só leem o que é delas.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.municipios (id, nome, uf, codigo_ibge) values
  ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001'),
  ('b0000000-0000-0000-0000-000000000000', 'Beta', 'PA', '9000002');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_iniciais}'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000002', 'Escola A2', '{anos_iniciais}');

set local role authenticated;
set local request.jwt.claims = '{"papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select lives_ok($$ insert into public.selo_orientacoes (municipio_id, ano, escola_id, titulo) values
  ('a0000000-0000-0000-0000-000000000000', 2026, null, 'Elevar a participação na avaliação'),
  ('a0000000-0000-0000-0000-000000000000', 2026, 'a1000000-0000-0000-0000-000000000000', 'A1: reforçar leitura no 2º ano'),
  ('a0000000-0000-0000-0000-000000000000', 2026, 'a2000000-0000-0000-0000-000000000000', 'A2: recompor matemática') $$, 'gerente registra orientações');

set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_iniciais"]}';
select results_eq($$ select count(*)::int from public.selo_orientacoes $$, $$ values (2) $$, 'diretor vê as gerais e as da própria escola');
select is_empty($$ select 1 from public.selo_orientacoes where titulo like 'A2%' $$, 'diretor não vê a de outra escola');
select throws_ok($$ insert into public.selo_orientacoes (municipio_id, ano, titulo) values ('a0000000-0000-0000-0000-000000000000', 2026, 'Tentativa') $$, '42501', null, 'diretor não escreve');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select results_eq($$ select count(*)::int from public.selo_orientacoes $$, $$ values (3) $$, 'coordenação vê todas do município');
select throws_ok($$ insert into public.selo_orientacoes (municipio_id, ano, titulo) values ('a0000000-0000-0000-0000-000000000000', 2026, 'Tentativa') $$, '42501', null, 'coordenação não escreve');

set local request.jwt.claims = '{"papel":"gerente","municipio_id":"b0000000-0000-0000-0000-000000000000"}';
select is_empty($$ select 1 from public.selo_orientacoes $$, 'outro município não vê nada');

select * from finish();
rollback;
