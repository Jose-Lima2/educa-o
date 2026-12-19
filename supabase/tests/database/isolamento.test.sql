-- Testes de isolamento multi-tenant e de papéis (pgTAP).
-- Rodar: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- ---------- Dados: município A (2 escolas) e B (1 escola) ----------
insert into public.municipios (id, codigo_ibge, nome, uf) values
  ('a0000000-0000-0000-0000-000000000000', '1111111', 'Município A', 'CE'),
  ('b0000000-0000-0000-0000-000000000000', '2222222', 'Município B', 'CE');

insert into public.escolas (id, municipio_id, codigo_inep, nome) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '11111111', 'Escola A1'),
  ('a2000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '11111112', 'Escola A2'),
  ('b1000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', '22222221', 'Escola B1');

insert into public.alunos (id, municipio_id, escola_id, codigo, nome, ano_escolar_atual) values
  ('aa100000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'A-1', 'Aluno A1 3º', 3),
  ('aa200000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'A-2', 'Aluno A1 7º', 7),
  ('aa300000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', 'A-3', 'Aluno A2 3º', 3),
  ('bb100000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000', 'B-1', 'Aluno B1 3º', 3);

insert into public.resultados_aluno (ano_letivo, municipio_id, escola_id, aluno_id, avaliacao_id, edicao, componente, ano_escolar, proficiencia, nivel)
select 2025, a.municipio_id, a.escola_id, a.id, (select id from public.avaliacoes where sigla = 'CAED'),
       '2025.1', 'matematica', a.ano_escolar_atual, 200, 'adequado'
from public.alunos a;

-- ---------- Gerente do A ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';

select is((select count(*)::int from public.escolas), 2, 'gerente A vê só as 2 escolas do A');
select is((select count(*)::int from public.resultados_aluno), 3, 'gerente A vê só resultados do A');
select throws_ok(
  $$ insert into public.escolas (municipio_id, codigo_inep, nome) values ('b0000000-0000-0000-0000-000000000000', '99999999', 'Intrusa') $$,
  '42501', null, 'gerente A não cria escola no município B');
select lives_ok(
  $$ update public.alunos set nome = 'invadido' where municipio_id = 'b0000000-0000-0000-0000-000000000000' $$,
  'update do gerente A no B não falha, mas não afeta nada (conferido no fim)');
select is(public.recalcular_resultados_escola('a0000000-0000-0000-0000-000000000000', (select id from public.avaliacoes where sigla = 'CAED'), 2025::smallint, '2025.1'),
  3, 'gerente A recalcula agregados (2 anos na A1 + 1 na A2)');
select is((select count(*)::int from public.resultados_escola), 3, 'agregado visível ao gerente A');

-- ---------- Coordenador anos iniciais do A ----------
set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select is((select count(*)::int from public.resultados_aluno), 2, 'coordenador vê só o próprio segmento');
select is((select count(*)::int from public.escolas), 2, 'coordenador vê todas as escolas do município');
select throws_ok(
  $$ insert into public.alunos (municipio_id, escola_id, codigo, nome, ano_escolar_atual) values ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'A-9', 'X', 8) $$,
  '42501', null, 'coordenador anos iniciais não grava no 8º ano');

-- ---------- Diretor da escola A2 ----------
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a2000000-0000-0000-0000-000000000000"}';
select is((select count(*)::int from public.alunos), 1, 'diretor vê só alunos da própria escola');

-- ---------- Secretário do A: lê tudo, não grava ----------
set local request.jwt.claims = '{"papel":"secretario","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select is((select count(*)::int from public.resultados_aluno), 3, 'secretário vê o município inteiro');
select throws_ok(
  $$ insert into public.agenda (municipio_id, titulo, inicio) values ('a0000000-0000-0000-0000-000000000000', 'Reunião', now()) $$,
  '42501', null, 'secretário é somente leitura');

-- ---------- Sem vínculo (JWT sem papel) e anônimo ----------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ff"}';
select is((select count(*)::int from public.escolas), 0, 'usuário sem vínculo não vê nada');

reset role;
set local role anon;
select throws_ok('select count(*) from public.escolas', '42501', null, 'anon não tem acesso às tabelas');

reset role;
select is((select count(*)::int from public.alunos where nome = 'invadido'), 0, 'alunos do B continuam intactos');

-- ---------- Hook de token ----------
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'gerente.a@teste.local');
insert into public.membros (user_id, municipio_id, papel) values ('00000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-000000000000', 'gerente');
select is(public.custom_access_token_hook('{"user_id":"00000000-0000-0000-0000-0000000000a1","claims":{}}') -> 'claims' ->> 'papel',
  'gerente', 'hook injeta o papel no JWT');
update public.municipios set ativo = false where id = 'a0000000-0000-0000-0000-000000000000';
select is(public.custom_access_token_hook('{"user_id":"00000000-0000-0000-0000-0000000000a1","claims":{"papel":"dono"}}') -> 'claims' ->> 'papel',
  null, 'município inativo: hook remove os claims (inclusive forjados)');


-- ---------- Coordenação: metas, lançamentos e agenda por segmento ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1', 'diretor.a1@teste.local');
update public.escolas set segmentos = '{anos_iniciais}' where id = 'a1000000-0000-0000-0000-000000000000';
update public.escolas set segmentos = '{anos_finais}'   where id = 'a2000000-0000-0000-0000-000000000000';
set local role authenticated;
set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select lives_ok(
  $$ insert into public.indicadores (id, municipio_id, segmento, ano_letivo, titulo, valor_meta) values
     ('1d000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', 'anos_iniciais', 2026, 'Leitores fluentes', 70) $$,
  'coordenador anos iniciais cria meta do segmento');
select throws_ok(
  $$ insert into public.indicadores (municipio_id, segmento, ano_letivo, titulo, valor_meta) values
     ('a0000000-0000-0000-0000-000000000000', 'anos_finais', 2026, 'Meta alheia', 50) $$,
  '42501', null, 'coordenador anos iniciais não cria meta dos anos finais');
insert into public.agenda (municipio_id, segmento, titulo, inicio, tipo) values
  ('a0000000-0000-0000-0000-000000000000', 'anos_iniciais', 'Formação 1º ano', now(), 'formacao');

-- Diretor da A1 (atende 1º ao 5º)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_iniciais"]}';
select is((select count(*)::int from public.agenda where tipo = 'formacao'), 1, 'escola de anos iniciais acompanha a agenda do segmento');
select lives_ok(
  $$ insert into public.lancamentos (municipio_id, escola_id, indicador_id, segmento, periodo, valor) values
     ('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', '1d000000-0000-0000-0000-000000000000', 'anos_iniciais', 1, 64) $$,
  'diretor lança resultado da própria escola');
select throws_ok(
  $$ insert into public.lancamentos (municipio_id, escola_id, indicador_id, segmento, periodo, valor) values
     ('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000', '1d000000-0000-0000-0000-000000000000', 'anos_iniciais', 1, 99) $$,
  '42501', null, 'diretor não lança resultado de outra escola');

-- Diretor da A2 (só anos finais)
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a2000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select is((select count(*)::int from public.agenda where tipo = 'formacao') + (select count(*)::int from public.indicadores), 0,
  'escola só de anos finais não vê agenda nem metas dos anos iniciais');

reset role;
select is((select lancado_por from public.lancamentos where indicador_id = '1d000000-0000-0000-0000-000000000000'), '00000000-0000-0000-0000-0000000000d1'::uuid, 'lançamento carimba quem lançou');

-- ---------- Selo e rotinas ----------
set local role authenticated;
set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_iniciais"}';
select throws_ok(
  $$ insert into public.selo_cnca (municipio_id, ano, nivel) values ('a0000000-0000-0000-0000-000000000000', 2026, 'ouro') $$,
  '42501', null, 'coordenação não altera o selo');
select lives_ok(
  $$ insert into public.rotinas (municipio_id, segmento, semana, dia, titulo) values ('a0000000-0000-0000-0000-000000000000', 'anos_iniciais', '2026-12-14', 1, 'Leitura deleite') $$,
  'coordenação cria rotina do segmento');
set local request.jwt.claims = '{"papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a2000000-0000-0000-0000-000000000000","escola_segmentos":["anos_finais"]}';
select is((select count(*)::int from public.rotinas), 0, 'escola de anos finais não vê rotina dos anos iniciais');
reset role;

-- ---------- Painel do dono: contrato e uso só para o dono ----------
set local role authenticated;
set local request.jwt.claims = '{"papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select is((select count(*)::int from public.contratos), 0, 'gerente não vê contrato');
select is((select count(*)::int from public.uso_municipios()), 0, 'gerente não vê uso da plataforma');
set local request.jwt.claims = '{"papel":"dono"}';
select ok((select count(*) from public.contratos) > 0, 'dono vê os contratos (criados com o município)');
reset role;

select * from finish();
rollback;
