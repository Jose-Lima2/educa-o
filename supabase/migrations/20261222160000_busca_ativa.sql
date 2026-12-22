-- Etapa 2 dos anos finais: alunos por turma, frequência, busca ativa, família e inclusão.
-- Dados de aluno ficam visíveis só para a escola dele e a coordenação do segmento (RLS de sempre).

-- ---------------------------------------------------------------------
-- Alunos: turma e contato do responsável (para a busca ativa)
-- ---------------------------------------------------------------------
alter table public.alunos
  add column turma_id uuid references public.turmas (id) on delete set null,
  add column responsavel text check (char_length(responsavel) <= 160),
  add column telefone_responsavel text check (telefone_responsavel ~ '^\d{10,11}$'),
  add constraint alunos_nome_tam check (char_length(btrim(nome)) between 2 and 160 and nome !~ '[[:cntrl:]]'),
  add constraint alunos_codigo_tam check (char_length(codigo) between 1 and 40);
alter table public.turmas
  add constraint turmas_nome_tam check (char_length(btrim(nome)) between 1 and 40),
  add constraint turmas_turno check (turno is null or turno in ('manha', 'tarde', 'noite', 'integral'));
create index on public.alunos (turma_id);

-- ---------------------------------------------------------------------
-- Frequência por aluno e bimestre (a escola lança ou cola da planilha)
-- ---------------------------------------------------------------------
create table public.frequencias (
  aluno_id             uuid not null,
  municipio_id         uuid not null,
  escola_id            uuid not null,
  segmento             public.segmento not null,
  ano_letivo           smallint not null check (ano_letivo between 2015 and 2100),
  bimestre             smallint not null check (bimestre between 1 and 4),
  aulas                smallint check (aulas between 0 and 400),
  faltas               smallint not null default 0 check (faltas between 0 and 400),
  faltas_consecutivas  smallint not null default 0 check (faltas_consecutivas between 0 and 400),
  atualizado_em        timestamptz not null default now(),
  lancado_por          uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (aluno_id, ano_letivo, bimestre),
  foreign key (aluno_id, municipio_id) references public.alunos (id, municipio_id) on delete cascade,
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check (aulas is null or faltas <= aulas)
);

-- Limiares dos alertas de infrequência (ajustáveis ao protocolo da rede)
create table public.busca_ativa_config (
  municipio_id         uuid not null references public.municipios (id),
  segmento             public.segmento not null,
  alerta_preventivo    smallint not null default 3 check (alerta_preventivo between 1 and 60),
  alerta_intervencao   smallint not null default 5 check (alerta_intervencao between 1 and 60),
  frequencia_minima    smallint not null default 75 check (frequencia_minima between 1 and 100),
  primary key (municipio_id, segmento),
  check (alerta_intervencao >= alerta_preventivo)
);

-- ---------------------------------------------------------------------
-- Busca ativa: um caso por aluno afastado, com as ações até o retorno
-- ---------------------------------------------------------------------
create table public.busca_ativa (
  id            uuid primary key default gen_random_uuid(),
  aluno_id      uuid not null,
  municipio_id  uuid not null,
  escola_id     uuid not null,
  segmento      public.segmento not null,
  status        text not null default 'aberto' check (status in ('aberto', 'em_acompanhamento', 'retornou', 'encerrado')),
  motivo        text check (motivo in ('saude', 'trabalho', 'familia', 'transporte', 'desinteresse', 'mudanca', 'violencia', 'gravidez', 'outro', 'nao_identificado')),
  observacao    text check (char_length(observacao) <= 1000),
  aberto_em     date not null default current_date,
  retorno_em    date,
  encerrado_em  date,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  foreign key (aluno_id, municipio_id) references public.alunos (id, municipio_id) on delete cascade,
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);
create index on public.busca_ativa (municipio_id, segmento, status);
-- Só um caso em andamento por aluno
create unique index busca_ativa_um_aberto on public.busca_ativa (aluno_id) where status in ('aberto', 'em_acompanhamento');

create table public.busca_ativa_acoes (
  id            uuid primary key default gen_random_uuid(),
  caso_id       uuid not null references public.busca_ativa (id) on delete cascade,
  municipio_id  uuid not null,
  escola_id     uuid not null,
  segmento      public.segmento not null,
  data          date not null default current_date,
  tipo          text not null check (tipo in ('contato_familia', 'visita_domiciliar', 'encaminhamento_psicossocial', 'conselho_tutelar', 'retorno', 'outra')),
  descricao     text not null check (char_length(btrim(descricao)) between 2 and 1000),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now()
);
create index on public.busca_ativa_acoes (caso_id);

-- Ação pertence ao mesmo aluno/escola do caso (não dá para pendurar ação em caso de outra escola)
create function app.acao_do_caso() returns trigger
language plpgsql as $$
begin
  select municipio_id, escola_id, segmento into new.municipio_id, new.escola_id, new.segmento
    from public.busca_ativa where id = new.caso_id;
  return new;
end $$;
create trigger acao_do_caso before insert or update on public.busca_ativa_acoes
  for each row execute function app.acao_do_caso();

-- ---------------------------------------------------------------------
-- Participação familiar: reuniões e eventos (por turma) ou atendimentos (por aluno)
-- ---------------------------------------------------------------------
create table public.familia_registros (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null,
  escola_id     uuid not null,
  segmento      public.segmento not null,
  turma_id      uuid references public.turmas (id) on delete set null,
  aluno_id      uuid,
  data          date not null default current_date,
  tipo          text not null check (tipo in ('reuniao', 'convocacao', 'atendimento', 'projeto', 'contato', 'encaminhamento')),
  titulo        text not null check (char_length(btrim(titulo)) between 2 and 160),
  esperados     integer check (esperados between 0 and 5000),
  presentes     integer check (presentes between 0 and 5000),
  resultado     text check (char_length(resultado) <= 1000),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  foreign key (aluno_id, municipio_id) references public.alunos (id, municipio_id) on delete cascade,
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check (presentes is null or esperados is null or presentes <= esperados)
);
create index on public.familia_registros (municipio_id, segmento, data);

-- ---------------------------------------------------------------------
-- Inclusão e demandas psicossociais: só números por escola e bimestre.
-- Sem nomes, diagnósticos ou relatos (LGPD e sigilo profissional).
-- ---------------------------------------------------------------------
create table public.inclusao_registros (
  escola_id         uuid not null,
  municipio_id      uuid not null,
  segmento          public.segmento not null,
  ano_letivo        smallint not null check (ano_letivo between 2015 and 2100),
  bimestre          smallint not null check (bimestre between 1 and 4),
  alunos_aee        integer check (alunos_aee between 0 and 5000),
  adaptacoes        integer check (adaptacoes between 0 and 5000),
  acoes_inclusivas  integer check (acoes_inclusivas between 0 and 5000),
  casos_bullying    integer check (casos_bullying between 0 and 5000),
  casos_violencia   integer check (casos_violencia between 0 and 5000),
  encaminhamentos   integer check (encaminhamentos between 0 and 5000),
  observacao        text check (char_length(observacao) <= 1000),
  atualizado_em     timestamptz not null default now(),
  lancado_por       uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (escola_id, segmento, ano_letivo, bimestre),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);

-- RLS: escola lança o que é dela; coordenação do segmento e gestão do município acompanham
do $$
declare t text;
begin
  foreach t in array array['frequencias', 'busca_ativa', 'busca_ativa_acoes', 'familia_registros', 'inclusao_registros'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, escola_id, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento)) with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;

alter table public.busca_ativa_config enable row level security;
create policy ler on public.busca_ativa_config for select to authenticated using (app.pode_ler(municipio_id, null, segmento));
create policy inserir on public.busca_ativa_config for insert to authenticated
  with check ((select app.papel()) in ('gerente', 'coordenador', 'dono') and app.pode_escrever(municipio_id, null, segmento));
create policy alterar on public.busca_ativa_config for update to authenticated
  using ((select app.papel()) in ('gerente', 'coordenador', 'dono') and app.pode_escrever(municipio_id, null, segmento))
  with check ((select app.papel()) in ('gerente', 'coordenador', 'dono') and app.pode_escrever(municipio_id, null, segmento));

-- Escola e segmento sempre vêm do próprio aluno (ninguém lança dado de aluno com escola/segmento trocados)
create function app.dados_do_aluno() returns trigger
language plpgsql as $$
begin
  if new.aluno_id is not null then
    select municipio_id, escola_id, segmento into new.municipio_id, new.escola_id, new.segmento
      from public.alunos where id = new.aluno_id;
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['frequencias', 'busca_ativa', 'familia_registros'] loop
    execute format('create trigger dados_do_aluno before insert or update on public.%I for each row execute function app.dados_do_aluno()', t);
  end loop;
end $$;
