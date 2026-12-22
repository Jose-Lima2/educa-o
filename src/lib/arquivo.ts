// Baixa um arquivo gerado no navegador (planilha, agenda, contatos)
export function baixar(conteudo: string, nome: string, tipo: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  a.download = nome
  a.click()
  // Safari e Firefox cancelam o download se o link for revogado na hora
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Célula de planilha: texto digitado que começa com =, +, - ou @ vira texto (o Excel não roda como fórmula)
function celula(v: unknown) {
  const s = String(v ?? '')
  const formula = /^\s*[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s.trim())
  return `"${(formula ? `'${s}` : s).replace(/"/g, '""')}"`
}

// Planilha CSV que abre no Excel com acentos
export function baixarCsv(linhas: unknown[][], nome: string) {
  baixar('﻿' + linhas.map((l) => l.map(celula).join(';')).join('\r\n'), nome, 'text/csv;charset=utf-8')
}
