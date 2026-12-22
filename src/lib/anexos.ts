import { supabase } from './supabase'

// Tipos aceitos nos anexos (o bucket também barra no servidor)
export const ACEITA = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png'
const LIMITE = 10 * 1024 * 1024

// Envia o arquivo para <municipio>/<escola ou "rede">/ e devolve o caminho e o nome original
export async function enviarAnexo(arquivo: File | null, municipio: string, pasta: string) {
  if (!arquivo || !arquivo.size) return { anexo: null, anexo_nome: null }
  if (arquivo.size > LIMITE) throw new Error('O arquivo passa de 10 MB.')
  const ext = (arquivo.name.split('.').pop() ?? '').toLowerCase()
  if (!ACEITA.split(',').includes(`.${ext}`)) throw new Error('Tipo de arquivo não aceito. Use PDF, Word, Excel, PowerPoint ou imagem.')
  const caminho = `${municipio}/${pasta}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('anexos').upload(caminho, arquivo, { contentType: arquivo.type, upsert: false })
  if (error) throw new Error('Não foi possível enviar o arquivo.')
  return { anexo: caminho, anexo_nome: arquivo.name.slice(0, 200) }
}

// Baixa o anexo por um link temporário (1 minuto); como é download, a página não sai do lugar
export async function abrirAnexo(caminho: string, nome?: string | null) {
  const { data, error } = await supabase.storage.from('anexos').createSignedUrl(caminho, 60, { download: nome ?? true })
  if (error) throw error
  window.location.assign(data.signedUrl)
}
