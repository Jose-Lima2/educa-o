-- Rendimento: escola lança só o que é dela; números coerentes; outro segmento não vê
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into public.municipios (id, nome, uf, codigo_ibge) values ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_finais}'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000002', 'Escola A2', '{anos_finais}');

set local role authenticated;
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select lives_ok($$ insert into public.rendimento_turmas (escola_id, municipio_id, ano_letivo, bimestre, turma, ano_escolar, matriculados, aprovados, reprovados, abandono) values ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 2026, 5, '9º A', 9, 30, 25, 3, 1) $$, 'escola lança o rendimento da turma');
select throws_ok($$ insert into public.rendimento_turmas (escola_id, municipio_id, ano_letivo, bimestre, turma, ano_escolar, matriculados, aprovados) values ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 2026, 5, '9º B', 9, 20, 25) $$, '23514', null, 'aprovados não passam de matriculados');
select throws_ok($$ insert into public.rendimento_turmas (escola_id, municipio_id, ano_letivo, bimestre, turma, ano_escolar, matriculados) values ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 2026, 5, '9º A', 9, 30) $$, null, null, 'não lança em outra escola');
select lives_ok($$ insert into public.rendimento_componentes (escola_id, municipio_id, ano_letivo, bimestre, turma, ano_escolar, componente, media, avaliados, abaixo_media) values ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 2026, 1, '9º A', 9, 'matematica', 5.4, 30, 14) $$, 'escola lança notas por componente');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select is_empty($$ select 1 from public.rendimento_turmas $$, 'coordenação de outro segmento não vê');

select * from finish();
rollback;
