-- ---------------------------------------------------------------------
-- Funil de vendas do dono: cada município do Pará em negociação.
-- Dado comercial: só o dono lê e escreve. Toda mudança vai para a auditoria.
-- ---------------------------------------------------------------------
create table public.prospeccoes (
  id             bigint generated always as identity primary key,
  codigo_ibge    char(7) not null unique references public.panorama_pa (codigo_ibge) on delete cascade,
  etapa          text not null default 'contato'
                 check (etapa in ('contato', 'reuniao', 'proposta', 'negociacao', 'fechado', 'perdido')),
  valor_mensal   numeric(12,2) check (valor_mensal >= 0),
  responsavel    text check (char_length(responsavel) <= 120),
  contato        text check (char_length(contato) <= 120),
  proximo_passo  text check (char_length(proximo_passo) <= 200),
  proximo_em     date,
  motivo_perda   text check (char_length(motivo_perda) <= 200),
  observacoes    text check (char_length(observacoes) <= 2000),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

alter table public.prospeccoes enable row level security;
create policy dono on public.prospeccoes for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');

create function app.tocar_atualizado() returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
create trigger tocar before update on public.prospeccoes
  for each row execute function app.tocar_atualizado();
create trigger auditar after insert or update or delete on public.prospeccoes
  for each row execute function app.auditar();
