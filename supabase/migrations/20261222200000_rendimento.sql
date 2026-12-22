-- Etapa 4 do 6º ao 9º: monitoramento do rendimento escolar.
-- Lançado por turma (nome + ano escolar, sem depender do cadastro), por bimestre
-- (1 a 4) ou resultado final (5). Sem dados de aluno.

create table public.rendimento_turmas (
  escola_id     uuid not null,
  municipio_id  uuid not null,
  ano_letivo    smallint not null check (ano_letivo between 2015 and 2100),
  bimestre      smallint not null check (bimestre between 1 and 5), -- 5 = resultado final
  turma         text not null check (char_length(btrim(turma)) between 1 and 40),
  ano_escolar   smallint not null check (ano_escolar between 1 and 9),
  segmento      public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  matriculados  integer not null check (matriculados between 1 and 200),
  aprovados     integer not null default 0 check (aprovados >= 0),
  reprovados    integer not null default 0 check (reprovados >= 0),
  recuperacao   integer not null default 0 check (recuperacao >= 0),
  abandono      integer not null default 0 check (abandono >= 0),
  transferidos  integer not null default 0 check (transferidos >= 0),
  distorcao     integer not null default 0 check (distorcao >= 0),
  atualizado_em timestamptz not null default now(),
  lancado_por   uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (escola_id, ano_letivo, bimestre, turma),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check (aprovados + reprovados + abandono + transferidos <= matriculados),
  check (recuperacao <= matriculados and distorcao <= matriculados)
);
create index on public.rendimento_turmas (municipio_id, segmento, ano_letivo);

create table public.rendimento_componentes (
  escola_id     uuid not null,
  municipio_id  uuid not null,
  ano_letivo    smallint not null check (ano_letivo between 2015 and 2100),
  bimestre      smallint not null check (bimestre between 1 and 5),
  turma         text not null check (char_length(btrim(turma)) between 1 and 40),
  ano_escolar   smallint not null check (ano_escolar between 1 and 9),
  segmento      public.segmento not null generated always as (app.segmento_do_ano(ano_escolar)) stored,
  componente    text not null check (componente in ('lingua_portuguesa', 'matematica', 'ciencias', 'historia', 'geografia', 'ingles', 'arte', 'educacao_fisica', 'ensino_religioso')),
  media         numeric(4, 2) check (media between 0 and 10),
  avaliados     integer not null check (avaliados between 1 and 200),
  abaixo_media  integer not null check (abaixo_media >= 0),
  atualizado_em timestamptz not null default now(),
  lancado_por   uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (escola_id, ano_letivo, bimestre, turma, componente),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  check (abaixo_media <= avaliados)
);
create index on public.rendimento_componentes (municipio_id, segmento, ano_letivo);

-- RLS: escola lança o que é dela; coordenação do segmento e gestão acompanham
do $$
declare t text;
begin
  foreach t in array array['rendimento_turmas', 'rendimento_componentes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, escola_id, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento)) with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create trigger tocar before update on public.%I for each row execute function app.tocar_atualizado()', t);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;
