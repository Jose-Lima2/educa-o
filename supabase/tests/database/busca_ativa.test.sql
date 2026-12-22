-- Busca ativa: a escola só mexe nos próprios alunos; escola e segmento vêm do aluno.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.municipios (id, nome, uf, codigo_ibge) values ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_finais}'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000002', 'Escola A2', '{anos_iniciais}');
insert into public.alunos (id, municipio_id, escola_id, codigo, nome, ano_escolar_atual) values
  ('b1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', '1', 'Ana', 9),
  ('b2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', '2', 'Bia', 3);

set local role authenticated;
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select lives_ok($$ insert into public.frequencias (aluno_id, ano_letivo, bimestre, faltas, faltas_consecutivas) values ('b1000000-0000-0000-0000-000000000000', 2026, 1, 6, 5) $$, 'diretor lança frequência do próprio aluno');
select results_eq($$ select escola_id, segmento::text from public.frequencias $$, $$ values ('a1000000-0000-0000-0000-000000000000'::uuid, 'anos_finais') $$, 'escola e segmento vêm do aluno');
select throws_ok($$ insert into public.busca_ativa (aluno_id) values ('b2000000-0000-0000-0000-000000000000') $$, null, null, 'não abre caso de aluno de outra escola');
select lives_ok($$ insert into public.busca_ativa (id, aluno_id, motivo) values ('c1000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000', 'trabalho') $$, 'abre caso do próprio aluno');
select throws_ok($$ insert into public.busca_ativa (aluno_id) values ('b1000000-0000-0000-0000-000000000000') $$, '23505', null, 'um caso em andamento por aluno');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select is_empty($$ select 1 from public.busca_ativa $$, 'coordenação de outro segmento não vê o caso');
select throws_ok($$ insert into public.busca_ativa_acoes (caso_id, tipo, descricao) values ('c1000000-0000-0000-0000-000000000000', 'contato_familia', 'Ligação') $$, null, null, 'nem registra ação nele');

select * from finish();
rollback;
