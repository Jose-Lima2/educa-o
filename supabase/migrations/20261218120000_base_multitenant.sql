-- =====================================================================
-- Base multi-tenant da plataforma de educação
-- Tenant = município. Isolamento garantido por RLS + FKs compostas.
-- Dimensionado para ~144 municípios, ~14 mil escolas, milhões de alunos.
-- =====================================================================

-- Schema privado para helpers (NÃO exposto pela API do Supabase)
create schema app;
revoke all on schema app from public, anon;
grant usage on schema app to authenticated, supabase_auth_admin;

-- Partições ficam fora do schema exposto: ninguém lê partição direto pela API
-- (RLS do pai não vale para acesso direto à partição).
create schema particoes;
revoke all on schema particoes from public, anon, authenticated;

-- Defesa em profundidade: anon não tem nada no public
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon, public;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.papel as enum ('dono', 'secretario', 'gerente', 'coordenador', 'diretor');
create type public.segmento as enum ('infantil', 'anos_iniciais', 'anos_finais');

-- 0 = educação infantil; 1..5 = anos iniciais; 6..9 = anos finais
create function app.segmento_do_ano(ano_escolar smallint) returns public.segmento
language sql immutable set search_path = '' as $$
  select case when ano_escolar = 0 then 'infantil'::public.segmento
              when ano_escolar between 1 and 5 then 'anos_iniciais'::public.segmento
              else 'anos_finais'::public.segmento end
$$;

-- ---------------------------------------------------------------------
-- Claims do JWT (injetados pelo custom_access_token_hook)
-- ---------------------------------------------------------------------
create function app.papel() returns public.papel language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'papel', '')::public.papel $$;
create function app.municipio_id() returns uuid language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'municipio_id', '')::uuid $$;
create function app.segmento() returns public.segmento language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'segmento', '')::public.segmento $$;
create function app.escola_id() returns uuid language sql stable set search_path = '' as $$
  select nullif(auth.jwt() ->> 'escola_id', '')::uuid $$;

-- Regras de acesso centralizadas. Sem "set search_path" de propósito: assim o
-- Postgres consegue fazer inline no RLS; os (select ...) viram initplan (1x por query).
-- Todos os nomes são totalmente qualificados.
--   e nulo = registro da rede (ex.: meta municipal); s nulo = vale p/ todos os segmentos.
create function app.pode_ler(m uuid, e uuid, s public.segmento) returns boolean
language sql stable as $$
  select case (select app.papel())
    when 'dono'        then true
    when 'secretario'  then m = (select app.municipio_id())
    when 'gerente'     then m = (select app.municipio_id())
    when 'coordenador' then m = (select app.municipio_id()) and (s is null or s = (select app.segmento()))
    when 'diretor'     then m = (select app.municipio_id()) and (e is null or e = (select app.escola_id()))
    else false end
$$;

-- Secretário(a) só lê. Coordenador só escreve no próprio segmento; diretor só na própria escola.
create function app.pode_escrever(m uuid, e uuid, s public.segmento) returns boolean
language sql stable as $$
  select coalesce(case (select app.papel())
    when 'dono'        then true
    when 'gerente'     then m = (select app.municipio_id())
    when 'coordenador' then m = (select app.municipio_id()) and s = (select app.segmento())
    when 'diretor'     then m = (select app.municipio_id()) and e = (select app.escola_id())
    else false end, false)
$$;

-- ---------------------------------------------------------------------
-- Cadastro
-- ---------------------------------------------------------------------
create table public.municipios (
  id           uuid primary key default gen_random_uuid(),
  codigo_ibge  char(7) not null unique,
  nome         text not null,
  uf           char(2) not null,
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now()
);

create table public.escolas (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  codigo_inep   char(8) not null unique,
  nome          text not null,
  ativa         boolean not null default true,
  criado_em     timestamptz not null default now(),
  unique (id, municipio_id) -- alvo das FKs compostas (impede referência cruzada entre municípios)
);
create index on public.escolas (municipio_id, nome);

create table public.membros (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  municipio_id  uuid references public.municipios (id),
  papel         public.papel not null,
  segmento      public.segmento,
  escola_id     uuid,
  criado_em     timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check ((papel = 'dono') = (municipio_id is null)),
  check ((papel = 'coordenador') = (segmento is not null)),
  check ((papel = 'diretor') = (escola_id is not null))
);
create index on public.membros (municipio_id);

create table public.turmas (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null,
  escola_id     uuid not null,
  ano_letivo    smallint not null,
  ano_escolar   smallint not null check (ano_escolar between 0 and 9),
  segmento      public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  nome          text not null,
  turno         text,
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  unique (escola_id, ano_letivo, nome)
);
create index on public.turmas (municipio_id, ano_letivo, segmento);

-- Dados mínimos do aluno (LGPD, art. 14): sem CPF, endereço ou responsáveis.
create table public.alunos (
  id                  uuid primary key default gen_random_uuid(),
  municipio_id        uuid not null,
  escola_id           uuid not null, -- escola atual
  codigo              text not null, -- matrícula / código INEP do aluno
  nome                text not null,
  ano_escolar_atual   smallint not null check (ano_escolar_atual between 0 and 9),
  segmento            public.segmento not null generated always as (app.segmento_do_ano(ano_escolar_atual)) stored,
  ativo               boolean not null default true,
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  unique (municipio_id, codigo),
  unique (id, municipio_id)
);
create index on public.alunos (escola_id, segmento);

-- ---------------------------------------------------------------------
-- Configuração global das avaliações (igual para todos os municípios)
-- ---------------------------------------------------------------------
create table public.avaliacoes (
  id     smallint generated always as identity primary key,
  sigla  text not null unique,
  nome   text not null
);
insert into public.avaliacoes (sigla, nome) values
  ('SAEB', 'Sistema de Avaliação da Educação Básica'),
  ('IDEB', 'Índice de Desenvolvimento da Educação Básica'),
  ('CAED', 'Avaliações CAEd/UFJF'),
  ('CNCA', 'Compromisso Nacional Criança Alfabetizada'),
  ('PARC', 'Avaliação PARC');

create table public.niveis_desempenho (
  avaliacao_id  smallint not null references public.avaliacoes (id),
  componente    text not null,
  ano_escolar   smallint not null,
  ordem         smallint not null,
  nome          text not null,
  minimo        numeric(6,1),
  maximo        numeric(6,1),
  primary key (avaliacao_id, componente, ano_escolar, ordem)
);

-- ---------------------------------------------------------------------
-- Resultados por aluno — a tabela que mais cresce (dezenas de milhões/ano).
-- Particionada por ano letivo: consultas e arquivamento por ano ficam baratos.
-- ---------------------------------------------------------------------
create table public.resultados_aluno (
  id                 bigint generated always as identity,
  ano_letivo         smallint not null,
  municipio_id       uuid not null,
  escola_id          uuid not null,
  turma_id           uuid references public.turmas (id),
  aluno_id           uuid not null,
  avaliacao_id       smallint not null references public.avaliacoes (id),
  edicao             text not null, -- ex.: '2025.1' (1ª aplicação de 2025)
  componente         text not null, -- ex.: 'lingua_portuguesa', 'matematica'
  ano_escolar        smallint not null check (ano_escolar between 0 and 9),
  segmento           public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  proficiencia       numeric(6,1),
  nivel              text,
  percentual_acerto  numeric(5,2),
  criado_em          timestamptz not null default now(),
  primary key (id, ano_letivo),
  unique (aluno_id, avaliacao_id, edicao, componente, ano_letivo),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  foreign key (aluno_id, municipio_id) references public.alunos (id, municipio_id)
) partition by range (ano_letivo);
create index on public.resultados_aluno (municipio_id, avaliacao_id, edicao, escola_id);

do $$
begin
  for ano in 2015..2030 loop
    execute format('create table particoes.resultados_aluno_%s partition of public.resultados_aluno for values from (%s) to (%s)', ano, ano, ano + 1);
  end loop;
end $$;
create table particoes.resultados_aluno_padrao partition of public.resultados_aluno default;

-- Agregado por escola: é o que os painéis leem (rápido mesmo com 14 mil escolas).
-- origem 'calculado' = gerado de resultados_aluno; 'importado' = publicado pronto (IDEB, SAEB oficial).
create table public.resultados_escola (
  id                   bigint generated always as identity primary key,
  municipio_id         uuid not null,
  escola_id            uuid not null,
  ano_letivo           smallint not null,
  avaliacao_id         smallint not null references public.avaliacoes (id),
  edicao               text not null,
  componente           text not null,
  ano_escolar          smallint not null check (ano_escolar between 0 and 9),
  segmento             public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  origem               text not null check (origem in ('calculado', 'importado')),
  participantes        integer,
  media_proficiencia   numeric(6,1),
  valor                numeric(6,2), -- indicadores de valor único (ex.: nota IDEB)
  distribuicao_niveis  jsonb,
  atualizado_em        timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  unique (escola_id, avaliacao_id, edicao, componente, ano_escolar)
);
create index on public.resultados_escola (municipio_id, avaliacao_id, ano_letivo, segmento);

-- ---------------------------------------------------------------------
-- Metas e agenda
-- ---------------------------------------------------------------------
create table public.metas (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  escola_id     uuid, -- nulo = meta da rede
  ano_letivo    smallint not null,
  avaliacao_id  smallint not null references public.avaliacoes (id),
  componente    text not null,
  ano_escolar   smallint not null check (ano_escolar between 0 and 9),
  segmento      public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  indicador     text not null check (indicador in ('media_proficiencia', 'percentual_adequado', 'participacao', 'ideb')),
  valor_meta    numeric(6,2) not null,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  unique nulls not distinct (municipio_id, escola_id, ano_letivo, avaliacao_id, componente, ano_escolar, indicador)
);

create table public.agenda (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  escola_id     uuid,            -- nulo = toda a rede
  segmento      public.segmento, -- nulo = todos os segmentos
  titulo        text not null,
  descricao     text,
  inicio        timestamptz not null,
  fim           timestamptz,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check (fim is null or fim >= inicio)
);
create index on public.agenda (municipio_id, inicio);

-- ---------------------------------------------------------------------
-- Auditoria (quem mudou o quê). resultados_* não entram aqui: o volume da
-- importação explodiria a tabela — a auditoria deles será por lote de importação.
-- ---------------------------------------------------------------------
create table public.audit_log (
  id            bigint generated always as identity primary key,
  ocorrido_em   timestamptz not null default now(),
  usuario_id    uuid,
  municipio_id  uuid,
  tabela        text not null,
  operacao      text not null,
  registro_id   text,
  antes         jsonb,
  depois        jsonb
);
create index on public.audit_log (municipio_id, ocorrido_em desc);
create index on public.audit_log using brin (ocorrido_em);

create function app.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  novo jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  velho jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  reg jsonb := coalesce(novo, velho);
begin
  insert into public.audit_log (usuario_id, municipio_id, tabela, operacao, registro_id, antes, depois)
  values (auth.uid(),
          coalesce(reg ->> 'municipio_id', case when tg_table_name = 'municipios' then reg ->> 'id' end)::uuid,
          tg_table_name, tg_op, coalesce(reg ->> 'id', reg ->> 'user_id'), velho, novo);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['municipios', 'escolas', 'membros', 'turmas', 'alunos', 'metas', 'agenda'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Hook de token: coloca papel/município/segmento/escola no JWT.
-- Município inativo => sem claims => sem acesso a nenhum dado.
-- ---------------------------------------------------------------------
create function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  m public.membros;
  claims jsonb := (event -> 'claims') - array['papel', 'municipio_id', 'segmento', 'escola_id'];
begin
  select mb.* into m
  from public.membros mb
  left join public.municipios mu on mu.id = mb.municipio_id
  where mb.user_id = (event ->> 'user_id')::uuid
    and (mb.municipio_id is null or mu.ativo);

  if found then
    claims := claims || jsonb_build_object(
      'papel', m.papel, 'municipio_id', m.municipio_id, 'segmento', m.segmento, 'escola_id', m.escola_id);
  end if;
  return jsonb_set(event, '{claims}', claims);
end $$;

grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant select on public.membros, public.municipios to supabase_auth_admin;

-- ---------------------------------------------------------------------
-- Recalcula o agregado por escola após uma importação.
-- security invoker: roda com o RLS de quem chama (só grava onde pode escrever).
-- ---------------------------------------------------------------------
create function public.recalcular_resultados_escola(p_municipio uuid, p_avaliacao smallint, p_ano smallint, p_edicao text)
returns integer language sql security invoker set search_path = '' as $$
  with base as (
    select escola_id, componente, ano_escolar, nivel,
           count(*) as qtd, sum(proficiencia) as soma, count(proficiencia) as n_prof
    from public.resultados_aluno
    where municipio_id = p_municipio and avaliacao_id = p_avaliacao
      and ano_letivo = p_ano and edicao = p_edicao
    group by 1, 2, 3, 4
  ), agg as (
    select escola_id, componente, ano_escolar,
           sum(qtd)::int as participantes,
           round(sum(soma) / nullif(sum(n_prof), 0), 1) as media,
           jsonb_object_agg(coalesce(nivel, 'sem_nivel'), qtd) as dist
    from base group by 1, 2, 3
  ), gravados as (
    insert into public.resultados_escola
      (municipio_id, escola_id, ano_letivo, avaliacao_id, edicao, componente, ano_escolar,
       origem, participantes, media_proficiencia, distribuicao_niveis)
    select p_municipio, escola_id, p_ano, p_avaliacao, p_edicao, componente, ano_escolar,
           'calculado', participantes, media, dist
    from agg
    on conflict (escola_id, avaliacao_id, edicao, componente, ano_escolar) do update
      set participantes = excluded.participantes,
          media_proficiencia = excluded.media_proficiencia,
          distribuicao_niveis = excluded.distribuicao_niveis,
          atualizado_em = now()
    returning 1
  )
  select count(*)::int from gravados
$$;
revoke execute on function public.recalcular_resultados_escola from anon, public;
grant execute on function public.recalcular_resultados_escola to authenticated;

-- ---------------------------------------------------------------------
-- RLS — ligado em TODAS as tabelas
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;

alter table public.municipios        enable row level security;
alter table public.escolas           enable row level security;
alter table public.membros           enable row level security;
alter table public.turmas            enable row level security;
alter table public.alunos            enable row level security;
alter table public.avaliacoes        enable row level security;
alter table public.niveis_desempenho enable row level security;
alter table public.resultados_aluno  enable row level security;
alter table public.resultados_escola enable row level security;
alter table public.metas             enable row level security;
alter table public.agenda            enable row level security;
alter table public.audit_log         enable row level security;

-- Municípios: todos do tenant leem o próprio; só o dono altera.
create policy ler on public.municipios for select to authenticated
  using (app.pode_ler(id, null, null));
create policy dono_escreve on public.municipios for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');
create policy hook_le on public.municipios for select to supabase_auth_admin using (true);

-- Escolas: coordenador vê todas do município; diretor só a própria; gerente/dono escrevem.
create policy ler on public.escolas for select to authenticated
  using (app.pode_ler(municipio_id, id, null));
create policy gerente_escreve on public.escolas for all to authenticated
  using ((select app.papel()) in ('dono', 'gerente') and app.pode_escrever(municipio_id, null, null))
  with check ((select app.papel()) in ('dono', 'gerente') and app.pode_escrever(municipio_id, null, null));

-- Membros: cada um vê a si; gerente/secretário veem o município. Escrita só pelo dono
-- (convites da gerente passarão por Edge Function validada).
create policy ler on public.membros for select to authenticated
  using (user_id = (select auth.uid())
         or (select app.papel()) = 'dono'
         or (municipio_id = (select app.municipio_id()) and (select app.papel()) in ('gerente', 'secretario')));
create policy dono_escreve on public.membros for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');
create policy hook_le on public.membros for select to supabase_auth_admin using (true);

-- Configuração global: todos autenticados leem; só o dono altera.
create policy ler on public.avaliacoes for select to authenticated using (true);
create policy dono_escreve on public.avaliacoes for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');
create policy ler on public.niveis_desempenho for select to authenticated using (true);
create policy dono_escreve on public.niveis_desempenho for all to authenticated
  using ((select app.papel()) = 'dono') with check ((select app.papel()) = 'dono');

-- Tabelas com (municipio_id, escola_id, segmento): mesma regra para todas.
do $$
declare t text;
begin
  foreach t in array array['turmas', 'alunos', 'resultados_aluno', 'resultados_escola', 'metas', 'agenda'] loop
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, escola_id, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento)) with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento))', t);
  end loop;
end $$;

-- Auditoria: só leitura, para dono e gestão do município. Ninguém grava pela API.
create policy ler on public.audit_log for select to authenticated
  using ((select app.papel()) = 'dono'
         or (municipio_id = (select app.municipio_id()) and (select app.papel()) in ('gerente', 'secretario')));
revoke insert, update, delete, truncate on public.audit_log from authenticated;
