// Traduz erros do banco para mensagens que a equipe entende.
export function mensagemErro(e: unknown): string {
  const err = e as { code?: string; message?: string }
  if (err?.code === '42501') return 'Seu perfil não tem permissão para essa ação.'
  if (err?.code === '23505') return 'Já existe um cadastro com esses dados.'
  if (err?.code === '23503') return 'Esse registro está em uso e não pode ser removido.'
  if (err?.code === '23514') return 'Algum campo está fora do formato esperado.'
  return err?.message && !/[A-Z_]{4,}/.test(err.message) ? err.message : 'Algo deu errado. Tente de novo.'
}
