-- Anos finais: cada escola lança só o que é dela; a coordenação de outro segmento não vê.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into public.municipios (id, nome, uf, codigo_ibge) values
  ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_finais}'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000002', 'Escola A2', '{anos_finais}');

set local role authenticated;
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select lives_ok($$ insert into public.habilidades_resultados (municipio_id, escola_id, ano_letivo, avaliacao, edicao, componente, ano_escolar, habilidade, percentual)
  values ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 2026, 'simulado', 'Simulado 1', 'matematica', 9, 'H3', 38) $$, 'diretor lança na própria escola');
select throws_ok($$ insert into public.habilidades_resultados (municipio_id, escola_id, ano_letivo, avaliacao, edicao, componente, ano_escolar, habilidade, percentual)
  values ('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', 2026, 'simulado', 'Simulado 1', 'matematica', 9, 'H3', 90) $$, '42501', null, 'diretor não lança em outra escola');
select lives_ok($$ insert into public.escola_fichas (escola_id, municipio_id, segmento, alunos) values ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_finais', 350) $$, 'diretor preenche a ficha da escola');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_finais"}';
select lives_ok($$ insert into public.habilidades_resultados (municipio_id, escola_id, ano_letivo, avaliacao, edicao, componente, ano_escolar, habilidade, percentual)
  values ('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', 2026, 'simulado', 'Simulado 1', 'matematica', 9, 'H3', 61) $$, 'coordenação dos anos finais lança por qualquer escola');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select is_empty($$ select 1 from public.habilidades_resultados $$, 'coordenação dos anos iniciais não vê');
select throws_ok($$ insert into public.escola_fichas (escola_id, municipio_id, segmento) values ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_finais') $$, '42501', null, 'nem escreve');

select * from finish();
rollback;
