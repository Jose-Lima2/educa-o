-- Etapa 6: registro de uso do assistente de IA (controle de custo e auditoria).
-- Só a função do servidor grava (chave secreta); a gestão do município e o dono consultam.
create table public.ia_uso (
  id            bigint generated always as identity primary key,
  municipio_id  uuid references public.municipios (id),
  user_id       uuid references auth.users (id) on delete set null,
  recurso       text not null check (recurso in ('relatorio', 'habilidades', 'rendimento', 'busca_ativa', 'pergunta')),
  ok            boolean not null default true,
  criado_em     timestamptz not null default now()
);
create index on public.ia_uso (municipio_id, criado_em);
create index on public.ia_uso (user_id, criado_em);

alter table public.ia_uso enable row level security;
create policy ler on public.ia_uso for select to authenticated
  using ((select app.papel()) = 'dono' or (municipio_id = (select app.municipio_id()) and (select app.papel()) = 'gerente'));
-- Sem política de escrita: usuários não gravam nem apagam o próprio uso
