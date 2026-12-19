-- Comunicação da rede: comunicados com confirmação de leitura e plano de ação (tarefas)

-- ---------------------------------------------------------------------
-- Comunicados: a gestão (ou a coordenação do segmento) avisa escolas e coordenadores
-- ---------------------------------------------------------------------
create table public.comunicados (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  segmento      public.segmento, -- nulo = toda a rede
  publico       text not null default 'todos' check (publico in ('todos', 'diretores', 'coordenadores')),
  titulo        text not null check (length(btrim(titulo)) between 3 and 140),
  texto         text not null check (length(btrim(texto)) between 1 and 5000),
  importante    boolean not null default false,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now()
);
create index on public.comunicados (municipio_id, criado_em desc);

-- Quem recebe: diretor só vê os de "todos"/"diretores"; coordenador os de "todos"/"coordenadores"
create function app.recebe_comunicado(m uuid, s public.segmento, p text) returns boolean
language sql stable as $$
  select app.pode_ler(m, null, s) and case (select app.papel())
    when 'diretor'     then p in ('todos', 'diretores')
    when 'coordenador' then p in ('todos', 'coordenadores')
    else true end
$$;

create table public.comunicado_leituras (
  comunicado_id uuid not null references public.comunicados (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lido_em       timestamptz not null default now(),
  primary key (comunicado_id, user_id)
);

alter table public.comunicados enable row level security;
alter table public.comunicado_leituras enable row level security;

create policy ler on public.comunicados for select to authenticated
  using (app.recebe_comunicado(municipio_id, segmento, publico));
create policy inserir on public.comunicados for insert to authenticated
  with check ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento));
create policy alterar on public.comunicados for update to authenticated
  using ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento))
  with check ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento));
create policy excluir on public.comunicados for delete to authenticated
  using ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento));

-- Cada um marca a própria leitura; quem escreve o comunicado vê quem já leu
create policy marcar on public.comunicado_leituras for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.comunicados c where c.id = comunicado_id));
create policy ler on public.comunicado_leituras for select to authenticated
  using (user_id = (select auth.uid())
    or exists (select 1 from public.comunicados c where c.id = comunicado_id
               and (select app.papel()) <> 'diretor' and app.pode_escrever(c.municipio_id, null, c.segmento)));

create trigger auditar after insert or update or delete on public.comunicados
  for each row execute function app.auditar();

-- ---------------------------------------------------------------------
-- Plano de ação: encaminhamentos com responsável e prazo
-- ---------------------------------------------------------------------
create table public.tarefas (
  id              uuid primary key default gen_random_uuid(),
  municipio_id    uuid not null references public.municipios (id),
  escola_id       uuid,
  segmento        public.segmento,
  titulo          text not null check (length(btrim(titulo)) between 3 and 200),
  descricao       text check (length(descricao) <= 3000),
  responsavel_id  uuid references auth.users (id) on delete set null,
  prazo           date,
  status          text not null default 'a_fazer' check (status in ('a_fazer', 'fazendo', 'feito')),
  agenda_id       uuid references public.agenda (id) on delete set null,
  criado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);
create index on public.tarefas (municipio_id, status, prazo);
create index on public.tarefas (responsavel_id);

alter table public.tarefas enable row level security;

create policy ler on public.tarefas for select to authenticated
  using (app.pode_ler(municipio_id, escola_id, segmento) or responsavel_id = (select auth.uid()));
create policy inserir on public.tarefas for insert to authenticated
  with check (app.pode_escrever(municipio_id, escola_id, segmento));
create policy alterar on public.tarefas for update to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento))
  with check (app.pode_escrever(municipio_id, escola_id, segmento));
create policy excluir on public.tarefas for delete to authenticated
  using (app.pode_escrever(municipio_id, escola_id, segmento));

create trigger tocar before update on public.tarefas
  for each row execute function app.tocar_atualizado();
create trigger auditar after insert or update or delete on public.tarefas
  for each row execute function app.auditar();

-- O responsável só muda o andamento da própria tarefa (nada além do status)
create function public.andamento_tarefa(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('a_fazer', 'fazendo', 'feito') then raise exception 'status inválido'; end if;
  update public.tarefas set status = p_status
   where id = p_id and (responsavel_id = auth.uid() or app.pode_escrever(municipio_id, escola_id, segmento));
  if not found then raise exception 'sem permissão' using errcode = '42501'; end if;
end $$;
revoke execute on function public.andamento_tarefa(uuid, text) from public, anon;
grant execute on function public.andamento_tarefa(uuid, text) to authenticated;

-- Contatos: coordenadores e diretores precisam ver o nome/telefone da gestão e
-- vice-versa. Função restrita aos colegas do mesmo município (sem expor e-mail a diretores).
create function public.contatos_rede() returns table (user_id uuid, nome text, papel public.papel, segmento public.segmento, escola_id uuid, telefone text, email text)
language sql stable security definer set search_path = '' as $$
  select mb.user_id, mb.nome, mb.papel, mb.segmento, mb.escola_id, mb.telefone,
         case when (select app.papel()) in ('dono', 'gerente', 'secretario', 'coordenador') then mb.email end
    from public.membros mb
   where mb.municipio_id = (select app.municipio_id())
     and mb.papel <> 'dono'
     and (select app.papel()) is not null
$$;
revoke execute on function public.contatos_rede() from public, anon;
grant execute on function public.contatos_rede() to authenticated;
