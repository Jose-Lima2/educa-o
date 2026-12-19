-- Comunicados, leituras, plano de ação e contatos: cada um só vê o próprio município.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into public.municipios (id, nome, uf, codigo_ibge) values
  ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001'),
  ('b0000000-0000-0000-0000-000000000000', 'Beta', 'PA', '9000002');
insert into public.escolas (id, municipio_id, codigo_inep, nome, segmentos) values
  ('a1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000000', '90000001', 'Escola A1', '{anos_iniciais}');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'gerente.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000d1', 'diretor.a1@teste.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'gerente.b@teste.local');
insert into public.membros (user_id, municipio_id, escola_id, papel, nome, telefone) values
  ('00000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-000000000000', null, 'gerente', 'Gerente A', '91999990000'),
  ('00000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'diretor', 'Diretor A1', '91988880000'),
  ('00000000-0000-0000-0000-0000000000b1', 'b0000000-0000-0000-0000-000000000000', null, 'gerente', 'Gerente B', null);

set local role authenticated;
-- Gerente A publica um aviso para diretores e outro só para coordenadores
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select lives_ok($$ insert into public.comunicados (id, municipio_id, publico, titulo, texto) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000000', 'diretores', 'Reunião de diretores', 'Pauta: SisPAE'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000000', 'coordenadores', 'Só coordenação', 'Interno') $$, 'gerente publica comunicados');
select lives_ok($$ insert into public.tarefas (id, municipio_id, escola_id, titulo, responsavel_id) values
  ('70000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'Enviar plano de recomposição', '00000000-0000-0000-0000-0000000000d1') $$, 'gerente cria tarefa para o diretor');
select results_eq($$ select count(*)::int from public.contatos_rede() $$, $$ values (2) $$, 'gerente vê os contatos do próprio município');

-- Diretor: vê o aviso de diretores, não o da coordenação; marca leitura; mexe só no status da tarefa
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","papel":"diretor","municipio_id":"a0000000-0000-0000-0000-000000000000","escola_id":"a1000000-0000-0000-0000-000000000000","escola_segmentos":["anos_iniciais"]}';
select results_eq($$ select titulo from public.comunicados $$, $$ values ('Reunião de diretores') $$, 'diretor só vê o que é para diretores');
select lives_ok($$ insert into public.comunicado_leituras (comunicado_id) values ('c0000000-0000-0000-0000-000000000001') $$, 'diretor confirma leitura');
select throws_ok($$ insert into public.comunicados (municipio_id, titulo, texto) values ('a0000000-0000-0000-0000-000000000000', 'Aviso', 'x') $$, '42501', null, 'diretor não publica comunicado');
select lives_ok($$ select public.andamento_tarefa('70000000-0000-0000-0000-000000000001', 'feito') $$, 'responsável conclui a própria tarefa');
select results_eq($$ select email from public.contatos_rede() where papel = 'gerente' $$, $$ values (null::text) $$, 'diretor não vê e-mail dos colegas');

-- Gerente A confere quem leu
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select results_eq($$ select count(*)::int from public.comunicado_leituras $$, $$ values (1) $$, 'gerente vê quem confirmou leitura');
select results_eq($$ select status from public.tarefas $$, $$ values ('feito') $$, 'andamento chegou para a gerente');

-- Gerente B (outro município) não vê nada de A
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","papel":"gerente","municipio_id":"b0000000-0000-0000-0000-000000000000"}';
select is_empty($$ select 1 from public.comunicados union all select 1 from public.tarefas union all select 1 from public.comunicado_leituras $$, 'outro município não vê comunicados, tarefas nem leituras');
select throws_ok($$ select public.andamento_tarefa('70000000-0000-0000-0000-000000000001', 'a_fazer') $$, '42501', null, 'outro município não muda a tarefa');

select * from finish();
rollback;
