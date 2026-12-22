-- Anos finais (6º ao 9º): mapa de habilidades (diagnósticas, CAEd, simulados SAEB) e ficha de cada escola

-- ---------------------------------------------------------------------
-- Resultado por habilidade/descritor: a escola (ou a coordenação) lança uma vez,
-- e o painel, o mapa de habilidades e a página da escola leem daqui
-- ---------------------------------------------------------------------
create table public.habilidades_resultados (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null,
  escola_id     uuid not null,
  ano_letivo    smallint not null check (ano_letivo between 2015 and 2100),
  avaliacao     text not null check (avaliacao in ('diagnostica', 'caed', 'simulado', 'saeb')),
  edicao        text not null check (char_length(btrim(edicao)) between 1 and 60), -- ex.: 'Simulado 1'
  bimestre      smallint check (bimestre between 1 and 4),
  componente    text not null check (componente in ('lingua_portuguesa', 'matematica')),
  ano_escolar   smallint not null check (ano_escolar between 6 and 9),
  segmento      public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  habilidade    text not null check (char_length(btrim(habilidade)) between 1 and 20), -- ex.: 'H3', 'D12'
  descricao     text check (char_length(descricao) <= 300),
  percentual    numeric(5,2) not null check (percentual between 0 and 100),
  participantes integer check (participantes >= 0),
  lancado_por   uuid default auth.uid() references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  unique (escola_id, ano_letivo, avaliacao, edicao, componente, ano_escolar, habilidade)
);
create index on public.habilidades_resultados (municipio_id, ano_letivo, segmento);

-- ---------------------------------------------------------------------
-- Ficha da escola no segmento: equipe gestora, números e o que está sendo feito
-- ---------------------------------------------------------------------
create table public.escola_fichas (
  escola_id      uuid not null,
  municipio_id   uuid not null,
  segmento       public.segmento not null,
  diretor        text check (char_length(diretor) <= 160),
  coordenador    text check (char_length(coordenador) <= 160),
  alunos         integer check (alunos between 0 and 100000),
  turmas         integer check (turmas between 0 and 1000),
  professores    integer check (professores between 0 and 5000),
  projetos       text check (char_length(projetos) <= 3000),
  dificuldades   text check (char_length(dificuldades) <= 3000),
  intervencao    text check (char_length(intervencao) <= 3000),
  atualizado_por uuid default auth.uid() references auth.users (id) on delete set null,
  atualizado_em  timestamptz not null default now(),
  primary key (escola_id, segmento),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);

do $$
declare t text;
begin
  foreach t in array array['habilidades_resultados', 'escola_fichas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, escola_id, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento)) with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;
