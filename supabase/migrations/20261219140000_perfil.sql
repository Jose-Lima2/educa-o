-- ---------------------------------------------------------------------
-- Configurações do perfil: cada pessoa edita só o próprio nome e telefone.
-- membros segue fechada para escrita (só o dono); a troca passa por esta
-- função, que nunca toca em papel, município, segmento ou escola.
-- ---------------------------------------------------------------------
alter table public.membros
  add column telefone text,
  add constraint membros_telefone_ck check (telefone ~ '^[0-9]{10,11}$'),
  add constraint membros_nome_ck check (char_length(nome) between 2 and 120);

create function public.atualizar_perfil(p_nome text, p_telefone text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  update public.membros
     set nome = nullif(btrim(p_nome), ''),
         telefone = nullif(regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g'), '')
   where user_id = auth.uid();
end
$$;
revoke execute on function public.atualizar_perfil(text, text) from public, anon;
grant execute on function public.atualizar_perfil(text, text) to authenticated;
