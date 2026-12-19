-- =====================================================================
-- Dados reais: sondagens municipais, rotinas semanais, selo CNCA e
-- avaliação das formações. Resultados por escola continuam em
-- resultados_escola (lançados à mão ou colados da planilha).
-- =====================================================================

-- Sondagens aplicadas pela própria rede (ICA fica sob CNCA)
insert into public.avaliacoes (sigla, nome) values
  ('SEA', 'Sondagem do Sistema de Escrita Alfabética'),
  ('FLUENCIA', 'Avaliação de Fluência Leitora'),
  ('SISPAE', 'Sistema Paraense de Avaliação Educacional (CAEd)');

-- Localização da escola (Urbana/Rural), como no Censo
alter table public.escolas add column localizacao text check (localizacao in ('Urbana', 'Rural'));

-- Presença nas formações
alter table public.agenda add column previstos integer check (previstos >= 0),
                          add column presentes integer check (presentes >= 0);

-- ---------------------------------------------------------------------
-- Resultado oficial do município (ICA, IDEB, SAEB, SisPAE...). Diferente de
-- resultados_escola: vem pronto da fonte oficial, não da soma das escolas.
-- ---------------------------------------------------------------------
create table public.resultados_rede (
  id                   bigint generated always as identity primary key,
  municipio_id         uuid not null references public.municipios (id),
  ano_letivo           smallint not null,
  avaliacao_id         smallint not null references public.avaliacoes (id),
  edicao               text not null,
  componente           text not null,
  ano_escolar          smallint not null check (ano_escolar between 0 and 9),
  segmento             public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  participantes        integer,
  percentual_avaliados numeric(5,2),
  media_proficiencia   numeric(6,1),
  valor                numeric(6,2),
  distribuicao_niveis  jsonb,
  atualizado_em        timestamptz not null default now(),
  unique (municipio_id, avaliacao_id, edicao, componente, ano_escolar)
);

-- ---------------------------------------------------------------------
-- Avaliação das formações pelos participantes, consolidada por módulo.
-- notas: {"Didática": 9.1, ...} (escala 0–10); comentarios: ["...", ...]
-- ---------------------------------------------------------------------
create table public.avaliacoes_formacao (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  segmento      public.segmento, -- nulo = formação de gestão (rede)
  ano           smallint not null,
  formacao      text not null,
  modulo        text not null,
  respostas     integer not null default 0 check (respostas >= 0),
  notas         jsonb not null default '{}',
  comentarios   jsonb not null default '[]',
  atualizado_em timestamptz not null default now(),
  unique (municipio_id, ano, formacao, modulo)
);

-- ---------------------------------------------------------------------
-- Rotina pedagógica semanal de referência (por segmento)
-- ---------------------------------------------------------------------
create table public.rotinas (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  segmento      public.segmento not null,
  semana        date not null check (extract(isodow from semana) = 1), -- sempre a segunda-feira
  dia           smallint not null check (dia between 1 and 5),       -- 1 = segunda ... 5 = sexta
  horario       text,
  ano_escolar   text,  -- ex.: '1º e 2º ano'
  titulo        text not null check (length(btrim(titulo)) > 1),
  descricao     text,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now()
);
create index on public.rotinas (municipio_id, segmento, semana);

-- ---------------------------------------------------------------------
-- Selo Compromisso Nacional Criança Alfabetizada (um registro por ano)
-- criterios: [{"nome": "...", "atingido": true}]
-- ---------------------------------------------------------------------
create table public.selo_cnca (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  ano           smallint not null,
  nivel         text not null default 'nenhum' check (nivel in ('nenhum', 'bronze', 'prata', 'ouro')),
  criterios     jsonb not null default '[]',
  atualizado_em timestamptz not null default now(),
  unique (municipio_id, ano)
);

alter table public.rotinas             enable row level security;
alter table public.selo_cnca           enable row level security;
alter table public.resultados_rede     enable row level security;
alter table public.avaliacoes_formacao enable row level security;

do $$
declare t text;
begin
  foreach t in array array['resultados_rede', 'avaliacoes_formacao'] loop
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, null, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, null, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, null, segmento)) with check (app.pode_escrever(municipio_id, null, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, null, segmento))', t);
  end loop;
end $$;

create policy ler on public.rotinas for select to authenticated using (app.pode_ler(municipio_id, null, segmento));
create policy inserir on public.rotinas for insert to authenticated with check (app.pode_escrever(municipio_id, null, segmento));
create policy alterar on public.rotinas for update to authenticated
  using (app.pode_escrever(municipio_id, null, segmento)) with check (app.pode_escrever(municipio_id, null, segmento));
create policy excluir on public.rotinas for delete to authenticated using (app.pode_escrever(municipio_id, null, segmento));

-- Selo: todo o município lê; só a gestão (gerente/dono) altera.
create policy ler on public.selo_cnca for select to authenticated using (app.pode_ler(municipio_id, null, null));
create policy gerir on public.selo_cnca for all to authenticated
  using (app.pode_escrever(municipio_id, null, null)) with check (app.pode_escrever(municipio_id, null, null));

do $$
declare t text;
begin
  foreach t in array array['rotinas', 'selo_cnca', 'avaliacoes_formacao'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;
