import type { Claims, Segmento } from './supabase'

// Espelho do RLS só para mostrar/esconder botões. Quem decide de verdade é o banco.
export const NOME_SEGMENTO: Record<Segmento, string> = {
  infantil: 'Educação Infantil',
  anos_iniciais: '1º ao 5º ano',
  anos_finais: '6º ao 9º ano',
}

// Gerente gere tudo do município; coordenação só o próprio segmento.
export function podeGerir(c: Claims | null, segmento: Segmento | null) {
  if (!c?.municipioId) return false
  if (c.papel === 'gerente') return true
  return c.papel === 'coordenador' && segmento !== null && c.segmento === segmento
}

// Lançar resultado: quem gere o segmento ou o diretor (na própria escola)
export function podeLancar(c: Claims | null, segmento: Segmento, escolaId: string) {
  return podeGerir(c, segmento) || (c?.papel === 'diretor' && c.escolaId === escolaId)
}
