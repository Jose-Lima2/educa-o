-- Etapa 3: duplas gestoras, solicitações, planejamento, comunicados por escola e anexos
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into public.municipios (id, nome, uf, codigo_ibge) values ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_finais}'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000002', 'Escola A2', '{anos_finais}');
insert into public.comunicados (id, municipio_id, segmento, titulo, texto, escolas) values
  ('c1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_finais', 'Só A2', 'Texto', '{a2000000-0000-0000-0000-000000000000}');

set local role authenticated;
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select lives_ok($$ insert into public.gestao_registros (municipio_id, escola_id, segmento, tipo, titulo) values ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'anos_finais', 'ficha_mensal', 'Ficha de março') $$, 'escola entrega a ficha mensal');
select throws_ok($$ insert into public.gestao_registros (municipio_id, escola_id, segmento, tipo, titulo) values ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'anos_finais', 'devolutiva', 'Devolutiva') $$, null, null, 'escola não registra devolutiva da coordenação');
select throws_ok($$ insert into public.gestao_registros (municipio_id, escola_id, segmento, tipo, titulo) values ('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', 'anos_finais', 'ata', 'Ata') $$, null, null, 'nem registra em outra escola');
select throws_ok($$ insert into public.gestao_registros (municipio_id, escola_id, segmento, tipo, titulo, anexo) values ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'anos_finais', 'ata', 'Ata', 'a0000000-0000-0000-0000-000000000000/a2000000-0000-0000-0000-000000000000/x.pdf') $$, '23514', null, 'anexo precisa estar na pasta da própria escola');
select lives_ok($$ insert into public.solicitacoes (id, municipio_id, escola_id, segmento, titulo, texto, resposta) values ('d1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'anos_finais', 'Falta professor', 'Sem professor de Arte', 'auto-resposta') $$, 'escola abre solicitação');
select is((select resposta from public.solicitacoes), null, 'escola não escreve a resposta');
select is_empty($$ select 1 from public.comunicados $$, 'diretor não vê comunicado de outra escola');
select ok(not app.pode_anexo('a0000000-0000-0000-0000-000000000000/rede/x.pdf', true), 'diretor não envia arquivo da rede');
select ok(not app.pode_anexo('a0000000-0000-0000-0000-000000000000/a2000000-0000-0000-0000-000000000000/x.pdf', false), 'nem lê arquivo de outra escola');

set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_finais"}';
update public.solicitacoes set resposta = 'Vamos lotar na segunda.';
select is((select status from public.solicitacoes), 'respondida', 'coordenação responde e a situação muda');
select lives_ok($$ insert into public.planejamentos (id, municipio_id, segmento, ano_letivo, tipo, titulo) values ('e1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_finais', 2026, 'bimestral', 'Matemática 9º · 1º bim') $$, 'coordenação publica planejamento');

set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select lives_ok($$ insert into public.planejamento_execucao (planejamento_id, escola_id) values ('e1000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000') $$, 'escola confirma o recebimento');

select * from finish();
rollback;
