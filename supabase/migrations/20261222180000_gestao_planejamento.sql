-- Etapa 3 do 6º ao 9º: duplas gestoras, planejamento unificado e central de comunicação
-- (comunicados para escolas escolhidas, com prazo, anexo e resposta; solicitações à SEMED)

-- ---------------------------------------------------------------------
-- Anexos: bucket privado. Caminho = <municipio>/<escola ou "rede">/<arquivo>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('anexos', 'anexos', false, 10485760, array[
    'application/pdf', 'image/jpeg', 'image/png',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']);

-- Lê quem lê a escola (ou a rede) da pasta; envia quem escreve nela (arquivos da rede: só a gestão)
create function app.pode_anexo(caminho text, escrever boolean) returns boolean
language plpgsql stable as $$
declare m uuid; e uuid;
begin
  if caminho !~ '^[0-9a-f-]{36}/([0-9a-f-]{36}|rede)/[A-Za-z0-9._-]{1,120}$' then return false; end if;
  m := split_part(caminho, '/', 1)::uuid;
  e := nullif(split_part(caminho, '/', 2), 'rede')::uuid;
  if escrever then
    return app.pode_escrever(m, e, (select app.segmento())) and (e is not null or (select app.papel()) <> 'diretor');
  end if;
  return app.pode_ler(m, e, null);
end $$;

create policy anexos_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and app.pode_anexo(name, false));
create policy anexos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and app.pode_anexo(name, true));
create policy anexos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and app.pode_anexo(name, true));

-- ---------------------------------------------------------------------
-- Duplas gestoras: o que a escola entrega (fichas, relatórios, atas) e o
-- que a coordenação registra (orientações, devolutivas, visitas técnicas)
-- ---------------------------------------------------------------------
create table public.gestao_registros (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null,
  escola_id     uuid not null,
  segmento      public.segmento not null,
  tipo          text not null check (tipo in ('ficha_mensal', 'relatorio_mensal', 'relatorio_bimestral', 'ata', 'acao_pedagogica',
                                              'orientacao', 'devolutiva', 'visita_tecnica')),
  referencia    date not null default current_date, -- mês a que se refere
  titulo        text not null check (char_length(btrim(titulo)) between 2 and 160),
  texto         text check (char_length(texto) <= 5000),
  anexo         text check (anexo like municipio_id::text || '/' || escola_id::text || '/%'),
  anexo_nome    text check (char_length(anexo_nome) <= 200),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);
create index on public.gestao_registros (municipio_id, segmento, referencia);

alter table public.gestao_registros enable row level security;
create policy ler on public.gestao_registros for select to authenticated
  using (app.pode_ler(municipio_id, escola_id, segmento));
-- A escola não registra orientação, devolutiva ou visita "da coordenação"
create policy inserir on public.gestao_registros for insert to authenticated
  with check (app.pode_escrever(municipio_id, escola_id, segmento)
              and ((select app.papel()) <> 'diretor' or tipo in ('ficha_mensal', 'relatorio_mensal', 'relatorio_bimestral', 'ata', 'acao_pedagogica')));
-- A escola só altera ou apaga o que ela mesma registrou
create policy alterar on public.gestao_registros for update to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento) and ((select app.papel()) <> 'diretor' or criado_por = (select auth.uid())))
  with check (app.pode_escrever(municipio_id, escola_id, segmento)
              and ((select app.papel()) <> 'diretor' or tipo in ('ficha_mensal', 'relatorio_mensal', 'relatorio_bimestral', 'ata', 'acao_pedagogica')));
create policy excluir on public.gestao_registros for delete to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento) and ((select app.papel()) <> 'diretor' or criado_por = (select auth.uid())));

-- ---------------------------------------------------------------------
-- Solicitações: a escola encaminha uma demanda e acompanha a resposta
-- ---------------------------------------------------------------------
create table public.solicitacoes (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null,
  escola_id      uuid not null,
  segmento       public.segmento not null,
  titulo         text not null check (char_length(btrim(titulo)) between 3 and 160),
  texto          text not null check (char_length(btrim(texto)) between 1 and 3000),
  status         text not null default 'aberta' check (status in ('aberta', 'respondida', 'concluida')),
  resposta       text check (char_length(resposta) <= 3000),
  respondido_por uuid references auth.users (id) on delete set null,
  respondido_em  timestamptz,
  criado_por     uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em      timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);
create index on public.solicitacoes (municipio_id, segmento, criado_em desc);

-- Só a coordenação/gestão responde; quem respondeu e quando é carimbado aqui
create function app.responder_solicitacao() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'aberta'; new.resposta := null; new.respondido_por := null; new.respondido_em := null;
  elsif (select app.papel()) = 'diretor' then
    new.resposta := old.resposta; new.respondido_por := old.respondido_por; new.respondido_em := old.respondido_em;
  elsif new.resposta is distinct from old.resposta then
    new.respondido_por := auth.uid(); new.respondido_em := now();
    if new.status = 'aberta' then new.status := 'respondida'; end if;
  end if;
  return new;
end $$;
create trigger responder before insert or update on public.solicitacoes
  for each row execute function app.responder_solicitacao();

-- ---------------------------------------------------------------------
-- Planejamento unificado: a coordenação publica; cada escola confirma o
-- recebimento e registra a execução
-- ---------------------------------------------------------------------
create table public.planejamentos (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  segmento      public.segmento not null,
  ano_letivo    smallint not null check (ano_letivo between 2015 and 2100),
  tipo          text not null check (tipo in ('matriz', 'bncc', 'bimestral', 'sequencia', 'metodologia', 'recomposicao', 'material', 'orientacao')),
  componente    text check (componente in ('lingua_portuguesa', 'matematica', 'ciencias', 'historia', 'geografia', 'ingles', 'arte', 'educacao_fisica', 'ensino_religioso')),
  ano_escolar   smallint check (ano_escolar between 1 and 9),
  bimestre      smallint check (bimestre between 1 and 4),
  titulo        text not null check (char_length(btrim(titulo)) between 3 and 160),
  descricao     text check (char_length(descricao) <= 3000),
  link          text check (link ~ '^https://' and char_length(link) <= 500),
  anexo         text check (anexo like municipio_id::text || '/rede/%'),
  anexo_nome    text check (char_length(anexo_nome) <= 200),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now()
);
create index on public.planejamentos (municipio_id, segmento, ano_letivo);

alter table public.planejamentos enable row level security;
create policy ler on public.planejamentos for select to authenticated
  using (app.pode_ler(municipio_id, null, segmento));
create policy gerir on public.planejamentos for all to authenticated
  using ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento))
  with check ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento));

create table public.planejamento_execucao (
  planejamento_id uuid not null references public.planejamentos (id) on delete cascade,
  escola_id       uuid not null,
  municipio_id    uuid not null,
  segmento        public.segmento not null,
  situacao        text not null default 'recebido' check (situacao in ('recebido', 'em_execucao', 'concluido')),
  observacao      text check (char_length(observacao) <= 1000),
  recebido_em     timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  atualizado_por  uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (planejamento_id, escola_id),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);

-- Município e segmento vêm do planejamento; a data de recebimento não muda
create function app.dados_do_planejamento() returns trigger
language plpgsql as $$
begin
  select municipio_id, segmento into new.municipio_id, new.segmento from public.planejamentos where id = new.planejamento_id;
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  if tg_op = 'UPDATE' then new.recebido_em := old.recebido_em; end if;
  return new;
end $$;
create trigger dados_do_planejamento before insert or update on public.planejamento_execucao
  for each row execute function app.dados_do_planejamento();

-- RLS padrão: escola lança o que é dela; coordenação do segmento e gestão acompanham
do $$
declare t text;
begin
  foreach t in array array['solicitacoes', 'planejamento_execucao'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, escola_id, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento)) with check (app.pode_escrever(municipio_id, escola_id, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, escola_id, segmento))', t);
  end loop;
  foreach t in array array['gestao_registros', 'solicitacoes', 'planejamentos', 'planejamento_execucao'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
  foreach t in array array['gestao_registros', 'solicitacoes', 'planejamentos'] loop
    execute format('create trigger carimbar_autor before insert or update on public.%I for each row execute function app.carimbar_autor()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Comunicados: escolas escolhidas, prazo, anexo e pedido de informação
-- ---------------------------------------------------------------------
alter table public.comunicados
  add column escolas       uuid[] check (cardinality(escolas) between 1 and 500), -- nulo = todas
  add column prazo         date,
  add column pede_resposta boolean not null default false,
  add column anexo         text check (anexo like municipio_id::text || '/rede/%'),
  add column anexo_nome    text check (char_length(anexo_nome) <= 200);
alter table public.comunicado_leituras
  add column resposta      text check (char_length(resposta) <= 3000),
  add column respondido_em timestamptz;

-- Diretor só vê o comunicado se a escola dele estiver entre as escolhidas
drop policy ler on public.comunicados;
create policy ler on public.comunicados for select to authenticated
  using (app.recebe_comunicado(municipio_id, segmento, publico)
         and (escolas is null or (select app.papel()) <> 'diretor' or (select app.escola_id()) = any (escolas)));

-- Cada um responde só na própria confirmação de leitura
create policy responder on public.comunicado_leituras for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.comunicados c where c.id = comunicado_id));
