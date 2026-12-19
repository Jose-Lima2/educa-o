-- =====================================================================
-- Coordenação: palestrantes, agenda/formações, metas (indicadores) e
-- lançamentos de resultados pelas escolas. Também dados para convites.
-- =====================================================================

-- Escola informa quais segmentos atende (ex.: só 1º ao 5º).
alter table public.escolas add column segmentos public.segmento[] not null default '{}';

-- Nome e e-mail ficam no vínculo para a gestão listar a equipe sem ler auth.users.
alter table public.membros add column nome text, add column email text;

-- Segmentos da escola do diretor (vem do JWT; atualiza a cada renovação do token).
create function app.escola_segmentos() returns public.segmento[] language sql stable set search_path = '' as $$
  select coalesce(array(select jsonb_array_elements_text(auth.jwt() -> 'escola_segmentos'))::public.segmento[], '{}') $$;

-- Diretor: vê o que é da própria escola e, do que é da rede, só o que vale para
-- todos ou para um segmento que a escola atende.
create or replace function app.pode_ler(m uuid, e uuid, s public.segmento) returns boolean
language sql stable as $$
  select case (select app.papel())
    when 'dono'        then true
    when 'secretario'  then m = (select app.municipio_id())
    when 'gerente'     then m = (select app.municipio_id())
    when 'coordenador' then m = (select app.municipio_id()) and (s is null or s = (select app.segmento()))
    when 'diretor'     then m = (select app.municipio_id())
                            and (e = (select app.escola_id())
                                 or (e is null and (s is null or array[s] <@ (select app.escola_segmentos()))))
    else false end
$$;

-- Hook passa a incluir os segmentos da escola do diretor.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  m public.membros;
  segs public.segmento[];
  claims jsonb := (event -> 'claims') - array['papel', 'municipio_id', 'segmento', 'escola_id', 'escola_segmentos'];
begin
  select mb.* into m
  from public.membros mb
  left join public.municipios mu on mu.id = mb.municipio_id
  where mb.user_id = (event ->> 'user_id')::uuid
    and (mb.municipio_id is null or mu.ativo);

  if found then
    select e.segmentos into segs from public.escolas e where e.id = m.escola_id;
    claims := claims || jsonb_build_object(
      'papel', m.papel, 'municipio_id', m.municipio_id, 'segmento', m.segmento,
      'escola_id', m.escola_id, 'escola_segmentos', coalesce(to_jsonb(segs), '[]'));
  end if;
  return jsonb_set(event, '{claims}', claims);
end $$;
grant select on public.escolas to supabase_auth_admin;
create policy hook_le on public.escolas for select to supabase_auth_admin using (true);

-- ---------------------------------------------------------------------
-- Palestrantes / formadores
-- ---------------------------------------------------------------------
create table public.palestrantes (
  id              uuid primary key default gen_random_uuid(),
  municipio_id    uuid not null references public.municipios (id),
  segmento        public.segmento, -- nulo = cadastrado pela gestão (vale para a rede)
  nome            text not null check (length(btrim(nome)) > 1),
  email           text,
  telefone        text,
  instituicao     text,
  titulacao       text,
  mini_curriculo  text,
  criado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em       timestamptz not null default now(),
  unique (id, municipio_id)
);
create index on public.palestrantes (municipio_id, nome);

-- Agenda ganha tipo (formação, reunião...), local, público e palestrante.
alter table public.agenda
  add column tipo text not null default 'outro'
    check (tipo in ('formacao', 'reuniao', 'visita', 'avaliacao', 'entrega', 'outro')),
  add column local text,
  add column publico text,
  add column palestrante_id uuid,
  add foreign key (palestrante_id, municipio_id) references public.palestrantes (id, municipio_id);
create index on public.agenda (palestrante_id);

-- ---------------------------------------------------------------------
-- Metas definidas pela coordenação (indicadores) e lançamentos das escolas
-- ---------------------------------------------------------------------
create table public.indicadores (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios (id),
  segmento       public.segmento not null,
  ano_letivo     smallint not null,
  ano_escolar    smallint check (ano_escolar between 0 and 9), -- nulo = todo o segmento
  titulo         text not null check (length(btrim(titulo)) > 2),
  descricao      text,
  unidade        text not null default '%' check (unidade in ('%', 'pontos', 'número')),
  valor_meta     numeric(8,2) not null,
  periodicidade  text not null default 'bimestral'
                 check (periodicidade in ('mensal', 'bimestral', 'trimestral', 'semestral', 'anual')),
  criado_por     uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em      timestamptz not null default now(),
  unique (id, municipio_id, segmento)
);
create index on public.indicadores (municipio_id, segmento, ano_letivo);

create table public.lancamentos (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null,
  escola_id      uuid not null,
  indicador_id   uuid not null,
  segmento       public.segmento not null, -- cópia do indicador (garantida pela FK), usada no RLS
  periodo        smallint not null check (periodo between 1 and 12),
  valor          numeric(8,2) not null,
  observacao     text,
  lancado_por    uuid references auth.users (id) on delete set null,
  atualizado_em  timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id),
  foreign key (indicador_id, municipio_id, segmento)
    references public.indicadores (id, municipio_id, segmento) on delete cascade,
  unique (indicador_id, escola_id, periodo)
);
create index on public.lancamentos (municipio_id, escola_id);

-- Quem lançou é sempre quem está logado (não dá para forjar pela API).
create function app.carimbar_lancamento() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.lancado_por := auth.uid();
  new.atualizado_em := now();
  return new;
end $$;
create trigger carimbar before insert or update on public.lancamentos
  for each row execute function app.carimbar_lancamento();

-- ---------------------------------------------------------------------
-- RLS e auditoria das tabelas novas
-- ---------------------------------------------------------------------
alter table public.palestrantes enable row level security;
alter table public.indicadores  enable row level security;
alter table public.lancamentos  enable row level security;

do $$
declare t text;
begin
  -- Tabelas sem escola: registro da rede (escola nula) com segmento
  foreach t in array array['palestrantes', 'indicadores'] loop
    execute format('create policy ler on public.%I for select to authenticated using (app.pode_ler(municipio_id, null, segmento))', t);
    execute format('create policy inserir on public.%I for insert to authenticated with check (app.pode_escrever(municipio_id, null, segmento))', t);
    execute format('create policy alterar on public.%I for update to authenticated using (app.pode_escrever(municipio_id, null, segmento)) with check (app.pode_escrever(municipio_id, null, segmento))', t);
    execute format('create policy excluir on public.%I for delete to authenticated using (app.pode_escrever(municipio_id, null, segmento))', t);
  end loop;
  foreach t in array array['palestrantes', 'indicadores', 'lancamentos'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t);
  end loop;
end $$;

-- Lançamentos: diretor só na própria escola; coordenação no seu segmento; gerente na rede.
create policy ler on public.lancamentos for select to authenticated
  using (app.pode_ler(municipio_id, escola_id, segmento));
create policy inserir on public.lancamentos for insert to authenticated
  with check (app.pode_escrever(municipio_id, escola_id, segmento));
create policy alterar on public.lancamentos for update to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento))
  with check (app.pode_escrever(municipio_id, escola_id, segmento));
create policy excluir on public.lancamentos for delete to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento));
