-- Orientações para o Selo CNCA: a gestão diz o que precisa ser feito ou melhorado;
-- escolas e coordenação acompanham.
create table public.selo_orientacoes (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios (id),
  ano           smallint not null check (ano between 2023 and 2035),
  escola_id     uuid, -- nulo = vale para toda a rede
  publico       text not null default 'todos' check (publico in ('todos', 'diretores', 'coordenadores')),
  titulo        text not null check (length(btrim(titulo)) between 3 and 160),
  descricao     text check (length(descricao) <= 3000),
  prazo         date,
  status        text not null default 'pendente' check (status in ('pendente', 'andamento', 'feito')),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  foreign key (escola_id, municipio_id) references public.escolas (id, municipio_id)
);
create index on public.selo_orientacoes (municipio_id, ano);

alter table public.selo_orientacoes enable row level security;

-- Lê quem recebe o público escolhido; diretor só vê as gerais e as da própria escola
create policy ler on public.selo_orientacoes for select to authenticated
  using (app.recebe_comunicado(municipio_id, null, publico)
         and (escola_id is null or (select app.papel()) <> 'diretor' or escola_id = (select app.escola_id())));
-- Escreve só a gestão da rede (gerente) e o dono
create policy gerir on public.selo_orientacoes for all to authenticated
  using (app.pode_escrever(municipio_id, null, null))
  with check (app.pode_escrever(municipio_id, null, null));

create trigger tocar before update on public.selo_orientacoes
  for each row execute function app.tocar_atualizado();
create trigger auditar after insert or update or delete on public.selo_orientacoes
  for each row execute function app.auditar();
