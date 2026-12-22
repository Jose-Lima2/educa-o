-- Correções da auditoria de segurança (dez/2026)

-- ---------------------------------------------------------------------
-- 1) Comunicados: só o autor (ou gerente/dono) altera ou apaga, e o autor
--    é sempre quem está logado (ninguém publica em nome de outra pessoa)
-- ---------------------------------------------------------------------
drop policy alterar on public.comunicados;
drop policy excluir on public.comunicados;
create policy alterar on public.comunicados for update to authenticated
  using ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento)
         and (criado_por = (select auth.uid()) or (select app.papel()) in ('gerente', 'dono')))
  with check ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento));
create policy excluir on public.comunicados for delete to authenticated
  using ((select app.papel()) <> 'diretor' and app.pode_escrever(municipio_id, null, segmento)
         and (criado_por = (select auth.uid()) or (select app.papel()) in ('gerente', 'dono')));

-- Carimba o autor: na criação é quem está logado; na edição não muda
create function app.carimbar_autor() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(auth.uid(), new.criado_por);
  else
    new.criado_por := old.criado_por;
  end if;
  return new;
end $$;
create trigger carimbar_autor before insert or update on public.comunicados
  for each row execute function app.carimbar_autor();

-- ---------------------------------------------------------------------
-- 2) Auditoria: o contrato com a plataforma é só do dono; a gestão do
--    município não lê o histórico dele
-- ---------------------------------------------------------------------
drop policy ler on public.audit_log;
create policy ler on public.audit_log for select to authenticated
  using ((select app.papel()) = 'dono'
         or (municipio_id = (select app.municipio_id()) and (select app.papel()) in ('gerente', 'secretario')
             and tabela <> 'contratos'));

-- ---------------------------------------------------------------------
-- 3) Limites de tamanho nos textos livres (not valid: não barra dados antigos)
-- ---------------------------------------------------------------------
alter table public.agenda
  add constraint agenda_titulo_tam check (char_length(titulo) <= 200) not valid,
  add constraint agenda_descricao_tam check (char_length(descricao) <= 5000) not valid;
alter table public.rotinas
  add constraint rotinas_titulo_tam check (char_length(titulo) <= 200) not valid,
  add constraint rotinas_descricao_tam check (char_length(descricao) <= 3000) not valid,
  add constraint rotinas_horario_tam check (char_length(horario) <= 20) not valid,
  add constraint rotinas_ano_tam check (char_length(ano_escolar) <= 80) not valid;
alter table public.palestrantes
  add constraint palestrantes_nome_tam check (char_length(nome) <= 160) not valid,
  add constraint palestrantes_email_tam check (char_length(email) <= 254) not valid,
  add constraint palestrantes_telefone_tam check (char_length(telefone) <= 30) not valid,
  add constraint palestrantes_instituicao_tam check (char_length(instituicao) <= 200) not valid,
  add constraint palestrantes_titulacao_tam check (char_length(titulacao) <= 200) not valid,
  add constraint palestrantes_curriculo_tam check (char_length(mini_curriculo) <= 3000) not valid;

-- Nome de membro sem quebras de linha nem caracteres de controle
alter table public.membros
  add constraint membros_nome_sem_controle check (nome !~ '[[:cntrl:]]') not valid;
