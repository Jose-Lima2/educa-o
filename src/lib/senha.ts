// Regras de senha usadas no convite e nas configurações
export const REGRAS_SENHA = [
  { ok: (s: string) => s.length >= 8, texto: '8 caracteres ou mais' },
  { ok: (s: string) => /[a-z]/.test(s) && /[A-Z]/.test(s), texto: 'letras maiúsculas e minúsculas' },
  { ok: (s: string) => /\d/.test(s), texto: 'pelo menos um número' },
]
