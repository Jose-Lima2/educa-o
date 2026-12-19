-- Painel do dono: contratos, uso da plataforma, panorama do Pará e histórico de importações.
-- Tudo aqui é visível só para o dono (dados comerciais e de prospecção).

-- ---------------------------------------------------------------------
-- Contrato de cada município cliente
-- ---------------------------------------------------------------------
create table public.contratos (
  municipio_id   uuid primary key references public.municipios (id) on delete cascade,
  situacao       text not null default 'implantacao' check (situacao in ('implantacao', 'ativo', 'suspenso', 'encerrado')),
  inicio         date,
  fim            date check (fim is null or inicio is null or fim >= inicio),
  valor_mensal   numeric(12,2) check (valor_mensal >= 0),
  responsavel    text,   -- quem assina pela prefeitura
  contato        text,   -- telefone/e-mail do responsável
  observacoes    text,
  atualizado_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Panorama dos municípios do Pará (dados públicos do Alfabetiza Pará):
-- base para prospecção, mapa e ranking estadual.
-- ica / metas: {"2023": 59.3, ...} · selo: {"2024": "ouro", ...}
-- ---------------------------------------------------------------------
create table public.panorama_pa (
  codigo_ibge    char(7) primary key,
  nome           text not null,
  regiao         text,
  dre            text,
  adesao         boolean,
  matriculas     integer,
  escolas        integer,
  ica            jsonb not null default '{}',
  metas          jsonb not null default '{}',
  selo           jsonb not null default '{}',
  atualizado_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Histórico das importações feitas pelo dono
-- ---------------------------------------------------------------------
create table public.importacoes (
  id            bigint generated always as identity primary key,
  municipio_id  uuid references public.municipios (id) on delete cascade, -- nulo = panorama do estado
  fonte         text not null default 'Alfabetiza Pará (Power BI)',
  iniciado_por  uuid references auth.users (id) on delete set null,
  iniciado_em   timestamptz not null default now(),
  concluido_em  timestamptz,
  status        text not null default 'executando' check (status in ('executando', 'concluida', 'erro')),
  resumo        jsonb,
  erro          text
);
create index on public.importacoes (iniciado_em desc);

alter table public.contratos   enable row level security;
alter table public.panorama_pa enable row level security;
alter table public.importacoes enable row level security;

create policy dono on public.contratos for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');
create policy dono_le on public.panorama_pa for select to authenticated using ((select app.papel()) = 'dono');
create policy dono_le on public.importacoes for select to authenticated using ((select app.papel()) = 'dono');

create trigger auditar after insert or update or delete on public.contratos
  for each row execute function app.auditar();

-- Município novo já nasce com contrato em implantação
create function app.contrato_inicial() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.contratos (municipio_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger contrato_inicial after insert on public.municipios
  for each row execute function app.contrato_inicial();
insert into public.contratos (municipio_id) select id from public.municipios on conflict do nothing;

-- ---------------------------------------------------------------------
-- Uso da plataforma por município (lê auth.users, por isso security definer).
-- Só o dono recebe linhas.
-- ---------------------------------------------------------------------
create function public.uso_municipios()
returns table (municipio_id uuid, pessoas bigint, aguardando bigint, ativos_30d bigint, ultimo_acesso timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.municipio_id,
         count(*),
         count(*) filter (where u.last_sign_in_at is null),
         count(*) filter (where u.last_sign_in_at > now() - interval '30 days'),
         max(u.last_sign_in_at)
  from public.membros m
  join auth.users u on u.id = m.user_id
  where m.municipio_id is not null and (select app.papel()) = 'dono'
  group by m.municipio_id
$$;
revoke execute on function public.uso_municipios() from public, anon;
grant execute on function public.uso_municipios() to authenticated;
