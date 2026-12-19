-- Funil de vendas: só o dono enxerga e mexe.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into public.panorama_pa (codigo_ibge, nome) values ('9999999', 'Município Teste');
insert into public.prospeccoes (codigo_ibge, etapa, valor_mensal) values ('9999999', 'proposta', 5000);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","papel":"dono"}';
select results_eq($$ select etapa from public.prospeccoes where codigo_ibge = '9999999' $$, $$ values ('proposta') $$, 'dono lê o funil');
select lives_ok($$ update public.prospeccoes set etapa = 'negociacao' where codigo_ibge = '9999999' $$, 'dono move de etapa');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","papel":"gerente","municipio_id":"a0000000-0000-0000-0000-000000000000"}';
select is_empty($$ select 1 from public.prospeccoes $$, 'gerente não vê o funil');
select throws_ok($$ insert into public.prospeccoes (codigo_ibge) values ('9999999') $$, '42501', null, 'gerente não escreve no funil');

select * from finish();
rollback;
