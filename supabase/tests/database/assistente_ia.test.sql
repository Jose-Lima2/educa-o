-- Uso da IA: ninguém grava pelo site; gerente lê só o próprio município
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);
insert into public.municipios (id, nome, uf, codigo_ibge) values
  ('a0000000-0000-0000-0000-000000000000', 'Alfa', 'PA', '9000001'), ('b0000000-0000-0000-0000-000000000000', 'Beta', 'PA', '9000002');
insert into public.ia_uso (municipio_id, recurso) values ('a0000000-0000-0000-0000-000000000000', 'relatorio'), ('b0000000-0000-0000-0000-000000000000', 'relatorio');
set local role authenticated;
set local request.jwt.claims = '{"papel":"coordenador","municipio_id":"a0000000-0000-0000-0000-000000000000","segmento":"anos_finais"}';
select throws_ok($$ insert into public.ia_uso (municipio_id, recurso) values ('a0000000-0000-0000-0000-000000000000', 'pergunta') $$, null, null, 'site não grava uso (só o servidor)');
select is_empty($$ select 1 from public.ia_uso $$, 'coordenação não lê o uso');
set local request.jwt.claims = '{"papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select is((select count(*)::int from public.ia_uso), 1, 'gerente vê só o uso do próprio município');
select * from finish();
rollback;
