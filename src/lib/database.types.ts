
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "agenda": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"descricao": string | null,"escola_id": string | null,"fim": string | null,"id": string,"inicio": string,"local": string | null,"municipio_id": string,"palestrante_id": string | null,"presentes": number | null,"previstos": number | null,"publico": string | null,"segmento": Database["public"]['Enums']["segmento"] | null,"tipo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"fim"?: string | null,"id"?: string,"inicio": string,"local"?: string | null,"municipio_id": string,"palestrante_id"?: string | null,"presentes"?: number | null,"previstos"?: number | null,"publico"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"] | null,"tipo"?: string,"titulo": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"fim"?: string | null,"id"?: string,"inicio"?: string,"local"?: string | null,"municipio_id"?: string,"palestrante_id"?: string | null,"presentes"?: number | null,"previstos"?: number | null,"publico"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"] | null,"tipo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agenda_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "agenda_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agenda_palestrante_id_municipio_id_fkey"
      columns: ["palestrante_id","municipio_id"]
isOneToOne: false
      referencedRelation: "palestrantes"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"alunos": {
                  Row: {
                    "ano_escolar_atual": number,"ativo": boolean,"codigo": string,"escola_id": string,"id": string,"municipio_id": string,"nome": string,"responsavel": string | null,"segmento": Database["public"]['Enums']["segmento"],"telefone_responsavel": string | null,"turma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar_atual": number,"ativo"?: boolean,"codigo": string,"escola_id": string,"id"?: string,"municipio_id": string,"nome": string,"responsavel"?: string | null,"segmento"?: never,"telefone_responsavel"?: string | null,"turma_id"?: string | null
                  }
                  Update: {
                    "ano_escolar_atual"?: number,"ativo"?: boolean,"codigo"?: string,"escola_id"?: string,"id"?: string,"municipio_id"?: string,"nome"?: string,"responsavel"?: string | null,"segmento"?: never,"telefone_responsavel"?: string | null,"turma_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "alunos_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "alunos_turma_id_fkey"
      columns: ["turma_id"]
isOneToOne: false
      referencedRelation: "turmas"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "antes": Json | null,"depois": Json | null,"id": number,"municipio_id": string | null,"ocorrido_em": string,"operacao": string,"registro_id": string | null,"tabela": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "antes"?: Json | null,"depois"?: Json | null,"id"?: never,"municipio_id"?: string | null,"ocorrido_em"?: string,"operacao": string,"registro_id"?: string | null,"tabela": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "antes"?: Json | null,"depois"?: Json | null,"id"?: never,"municipio_id"?: string | null,"ocorrido_em"?: string,"operacao"?: string,"registro_id"?: string | null,"tabela"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"avaliacoes": {
                  Row: {
                    "id": number,"nome": string,"sigla": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"nome": string,"sigla": string
                  }
                  Update: {
                    "id"?: never,"nome"?: string,"sigla"?: string
                  }
                  Relationships: [
                    
                  ]
                },"avaliacoes_formacao": {
                  Row: {
                    "ano": number,"atualizado_em": string,"comentarios": NonNullable<Json>,"formacao": string,"id": string,"modulo": string,"municipio_id": string,"notas": NonNullable<Json>,"respostas": number,"segmento": Database["public"]['Enums']["segmento"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"atualizado_em"?: string,"comentarios"?: NonNullable<Json>,"formacao": string,"id"?: string,"modulo": string,"municipio_id": string,"notas"?: NonNullable<Json>,"respostas"?: number,"segmento"?: Database["public"]['Enums']["segmento"] | null
                  }
                  Update: {
                    "ano"?: number,"atualizado_em"?: string,"comentarios"?: NonNullable<Json>,"formacao"?: string,"id"?: string,"modulo"?: string,"municipio_id"?: string,"notas"?: NonNullable<Json>,"respostas"?: number,"segmento"?: Database["public"]['Enums']["segmento"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "avaliacoes_formacao_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"busca_ativa": {
                  Row: {
                    "aberto_em": string,"aluno_id": string,"criado_por": string | null,"encerrado_em": string | null,"escola_id": string,"id": string,"motivo": string | null,"municipio_id": string,"observacao": string | null,"retorno_em": string | null,"segmento": Database["public"]['Enums']["segmento"],"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aberto_em"?: string,"aluno_id": string,"criado_por"?: string | null,"encerrado_em"?: string | null,"escola_id": string,"id"?: string,"motivo"?: string | null,"municipio_id": string,"observacao"?: string | null,"retorno_em"?: string | null,"segmento": Database["public"]['Enums']["segmento"],"status"?: string
                  }
                  Update: {
                    "aberto_em"?: string,"aluno_id"?: string,"criado_por"?: string | null,"encerrado_em"?: string | null,"escola_id"?: string,"id"?: string,"motivo"?: string | null,"municipio_id"?: string,"observacao"?: string | null,"retorno_em"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"],"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "busca_ativa_aluno_id_municipio_id_fkey"
      columns: ["aluno_id","municipio_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "busca_ativa_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"busca_ativa_acoes": {
                  Row: {
                    "caso_id": string,"criado_em": string,"criado_por": string | null,"data": string,"descricao": string,"escola_id": string,"id": string,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "caso_id": string,"criado_em"?: string,"criado_por"?: string | null,"data"?: string,"descricao": string,"escola_id": string,"id"?: string,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"tipo": string
                  }
                  Update: {
                    "caso_id"?: string,"criado_em"?: string,"criado_por"?: string | null,"data"?: string,"descricao"?: string,"escola_id"?: string,"id"?: string,"municipio_id"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "busca_ativa_acoes_caso_id_fkey"
      columns: ["caso_id"]
isOneToOne: false
      referencedRelation: "busca_ativa"
      referencedColumns: ["id"]
    }
                  ]
                },"busca_ativa_config": {
                  Row: {
                    "alerta_intervencao": number,"alerta_preventivo": number,"frequencia_minima": number,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  ComputedFields: never
                  Insert: {
                    "alerta_intervencao"?: number,"alerta_preventivo"?: number,"frequencia_minima"?: number,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  Update: {
                    "alerta_intervencao"?: number,"alerta_preventivo"?: number,"frequencia_minima"?: number,"municipio_id"?: string,"segmento"?: Database["public"]['Enums']["segmento"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "busca_ativa_config_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"comunicado_leituras": {
                  Row: {
                    "comunicado_id": string,"lido_em": string,"respondido_em": string | null,"resposta": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comunicado_id": string,"lido_em"?: string,"respondido_em"?: string | null,"resposta"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "comunicado_id"?: string,"lido_em"?: string,"respondido_em"?: string | null,"resposta"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comunicado_leituras_comunicado_id_fkey"
      columns: ["comunicado_id"]
isOneToOne: false
      referencedRelation: "comunicados"
      referencedColumns: ["id"]
    }
                  ]
                },"comunicados": {
                  Row: {
                    "anexo": string | null,"anexo_nome": string | null,"criado_em": string,"criado_por": string | null,"escolas": (string)[] | null,"id": string,"importante": boolean,"municipio_id": string,"pede_resposta": boolean,"prazo": string | null,"publico": string,"segmento": Database["public"]['Enums']["segmento"] | null,"texto": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"escolas"?: (string)[] | null,"id"?: string,"importante"?: boolean,"municipio_id": string,"pede_resposta"?: boolean,"prazo"?: string | null,"publico"?: string,"segmento"?: Database["public"]['Enums']["segmento"] | null,"texto": string,"titulo": string
                  }
                  Update: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"escolas"?: (string)[] | null,"id"?: string,"importante"?: boolean,"municipio_id"?: string,"pede_resposta"?: boolean,"prazo"?: string | null,"publico"?: string,"segmento"?: Database["public"]['Enums']["segmento"] | null,"texto"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comunicados_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"contratos": {
                  Row: {
                    "atualizado_em": string,"contato": string | null,"fim": string | null,"inicio": string | null,"municipio_id": string,"observacoes": string | null,"responsavel": string | null,"situacao": string,"valor_mensal": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"contato"?: string | null,"fim"?: string | null,"inicio"?: string | null,"municipio_id": string,"observacoes"?: string | null,"responsavel"?: string | null,"situacao"?: string,"valor_mensal"?: number | null
                  }
                  Update: {
                    "atualizado_em"?: string,"contato"?: string | null,"fim"?: string | null,"inicio"?: string | null,"municipio_id"?: string,"observacoes"?: string | null,"responsavel"?: string | null,"situacao"?: string,"valor_mensal"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contratos_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: true
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"escola_fichas": {
                  Row: {
                    "alunos": number | null,"atualizado_em": string,"atualizado_por": string | null,"coordenador": string | null,"dificuldades": string | null,"diretor": string | null,"escola_id": string,"intervencao": string | null,"municipio_id": string,"professores": number | null,"projetos": string | null,"segmento": Database["public"]['Enums']["segmento"],"turmas": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alunos"?: number | null,"atualizado_em"?: string,"atualizado_por"?: string | null,"coordenador"?: string | null,"dificuldades"?: string | null,"diretor"?: string | null,"escola_id": string,"intervencao"?: string | null,"municipio_id": string,"professores"?: number | null,"projetos"?: string | null,"segmento": Database["public"]['Enums']["segmento"],"turmas"?: number | null
                  }
                  Update: {
                    "alunos"?: number | null,"atualizado_em"?: string,"atualizado_por"?: string | null,"coordenador"?: string | null,"dificuldades"?: string | null,"diretor"?: string | null,"escola_id"?: string,"intervencao"?: string | null,"municipio_id"?: string,"professores"?: number | null,"projetos"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"],"turmas"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "escola_fichas_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"escolas": {
                  Row: {
                    "ativa": boolean,"codigo_inep": string,"criado_em": string,"id": string,"localizacao": string | null,"municipio_id": string,"nome": string,"segmentos": (Database["public"]['Enums']["segmento"])[]
                  }
                  ComputedFields: never
                  Insert: {
                    "ativa"?: boolean,"codigo_inep": string,"criado_em"?: string,"id"?: string,"localizacao"?: string | null,"municipio_id": string,"nome": string,"segmentos"?: (Database["public"]['Enums']["segmento"])[]
                  }
                  Update: {
                    "ativa"?: boolean,"codigo_inep"?: string,"criado_em"?: string,"id"?: string,"localizacao"?: string | null,"municipio_id"?: string,"nome"?: string,"segmentos"?: (Database["public"]['Enums']["segmento"])[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "escolas_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"familia_registros": {
                  Row: {
                    "aluno_id": string | null,"criado_por": string | null,"data": string,"escola_id": string,"esperados": number | null,"id": string,"municipio_id": string,"presentes": number | null,"resultado": string | null,"segmento": Database["public"]['Enums']["segmento"],"tipo": string,"titulo": string,"turma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id"?: string | null,"criado_por"?: string | null,"data"?: string,"escola_id": string,"esperados"?: number | null,"id"?: string,"municipio_id": string,"presentes"?: number | null,"resultado"?: string | null,"segmento": Database["public"]['Enums']["segmento"],"tipo": string,"titulo": string,"turma_id"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string | null,"criado_por"?: string | null,"data"?: string,"escola_id"?: string,"esperados"?: number | null,"id"?: string,"municipio_id"?: string,"presentes"?: number | null,"resultado"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"],"tipo"?: string,"titulo"?: string,"turma_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "familia_registros_aluno_id_municipio_id_fkey"
      columns: ["aluno_id","municipio_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "familia_registros_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "familia_registros_turma_id_fkey"
      columns: ["turma_id"]
isOneToOne: false
      referencedRelation: "turmas"
      referencedColumns: ["id"]
    }
                  ]
                },"frequencias": {
                  Row: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em": string,"aulas": number | null,"bimestre": number,"escola_id": string,"faltas": number,"faltas_consecutivas": number,"lancado_por": string | null,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_letivo": number,"atualizado_em"?: string,"aulas"?: number | null,"bimestre": number,"escola_id": string,"faltas"?: number,"faltas_consecutivas"?: number,"lancado_por"?: string | null,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  Update: {
                    "aluno_id"?: string,"ano_letivo"?: number,"atualizado_em"?: string,"aulas"?: number | null,"bimestre"?: number,"escola_id"?: string,"faltas"?: number,"faltas_consecutivas"?: number,"lancado_por"?: string | null,"municipio_id"?: string,"segmento"?: Database["public"]['Enums']["segmento"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "frequencias_aluno_id_municipio_id_fkey"
      columns: ["aluno_id","municipio_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "frequencias_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"gestao_registros": {
                  Row: {
                    "anexo": string | null,"anexo_nome": string | null,"criado_em": string,"criado_por": string | null,"escola_id": string,"id": string,"municipio_id": string,"referencia": string,"segmento": Database["public"]['Enums']["segmento"],"texto": string | null,"tipo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"escola_id": string,"id"?: string,"municipio_id": string,"referencia"?: string,"segmento": Database["public"]['Enums']["segmento"],"texto"?: string | null,"tipo": string,"titulo": string
                  }
                  Update: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"escola_id"?: string,"id"?: string,"municipio_id"?: string,"referencia"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"texto"?: string | null,"tipo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gestao_registros_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"habilidades_resultados": {
                  Row: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em": string,"avaliacao": string,"bimestre": number | null,"componente": string,"descricao": string | null,"edicao": string,"escola_id": string,"habilidade": string,"id": string,"lancado_por": string | null,"municipio_id": string,"participantes": number | null,"percentual": number,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em"?: string,"avaliacao": string,"bimestre"?: number | null,"componente": string,"descricao"?: string | null,"edicao": string,"escola_id": string,"habilidade": string,"id"?: string,"lancado_por"?: string | null,"municipio_id": string,"participantes"?: number | null,"percentual": number,"segmento"?: never
                  }
                  Update: {
                    "ano_escolar"?: number,"ano_letivo"?: number,"atualizado_em"?: string,"avaliacao"?: string,"bimestre"?: number | null,"componente"?: string,"descricao"?: string | null,"edicao"?: string,"escola_id"?: string,"habilidade"?: string,"id"?: string,"lancado_por"?: string | null,"municipio_id"?: string,"participantes"?: number | null,"percentual"?: number,"segmento"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "habilidades_resultados_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"ia_uso": {
                  Row: {
                    "criado_em": string,"id": number,"municipio_id": string | null,"ok": boolean,"recurso": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"id"?: never,"municipio_id"?: string | null,"ok"?: boolean,"recurso": string,"user_id"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"id"?: never,"municipio_id"?: string | null,"ok"?: boolean,"recurso"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ia_uso_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"importacoes": {
                  Row: {
                    "concluido_em": string | null,"erro": string | null,"fonte": string,"id": number,"iniciado_em": string,"iniciado_por": string | null,"municipio_id": string | null,"resumo": Json | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "concluido_em"?: string | null,"erro"?: string | null,"fonte"?: string,"id"?: never,"iniciado_em"?: string,"iniciado_por"?: string | null,"municipio_id"?: string | null,"resumo"?: Json | null,"status"?: string
                  }
                  Update: {
                    "concluido_em"?: string | null,"erro"?: string | null,"fonte"?: string,"id"?: never,"iniciado_em"?: string,"iniciado_por"?: string | null,"municipio_id"?: string | null,"resumo"?: Json | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "importacoes_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"inclusao_registros": {
                  Row: {
                    "acoes_inclusivas": number | null,"adaptacoes": number | null,"alunos_aee": number | null,"ano_letivo": number,"atualizado_em": string,"bimestre": number,"casos_bullying": number | null,"casos_violencia": number | null,"encaminhamentos": number | null,"escola_id": string,"lancado_por": string | null,"municipio_id": string,"observacao": string | null,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  ComputedFields: never
                  Insert: {
                    "acoes_inclusivas"?: number | null,"adaptacoes"?: number | null,"alunos_aee"?: number | null,"ano_letivo": number,"atualizado_em"?: string,"bimestre": number,"casos_bullying"?: number | null,"casos_violencia"?: number | null,"encaminhamentos"?: number | null,"escola_id": string,"lancado_por"?: string | null,"municipio_id": string,"observacao"?: string | null,"segmento": Database["public"]['Enums']["segmento"]
                  }
                  Update: {
                    "acoes_inclusivas"?: number | null,"adaptacoes"?: number | null,"alunos_aee"?: number | null,"ano_letivo"?: number,"atualizado_em"?: string,"bimestre"?: number,"casos_bullying"?: number | null,"casos_violencia"?: number | null,"encaminhamentos"?: number | null,"escola_id"?: string,"lancado_por"?: string | null,"municipio_id"?: string,"observacao"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "inclusao_registros_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"indicadores": {
                  Row: {
                    "ano_escolar": number | null,"ano_letivo": number,"criado_em": string,"criado_por": string | null,"descricao": string | null,"id": string,"municipio_id": string,"periodicidade": string,"segmento": Database["public"]['Enums']["segmento"],"titulo": string,"unidade": string,"valor_meta": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar"?: number | null,"ano_letivo": number,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"municipio_id": string,"periodicidade"?: string,"segmento": Database["public"]['Enums']["segmento"],"titulo": string,"unidade"?: string,"valor_meta": number
                  }
                  Update: {
                    "ano_escolar"?: number | null,"ano_letivo"?: number,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"municipio_id"?: string,"periodicidade"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"titulo"?: string,"unidade"?: string,"valor_meta"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "indicadores_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"lancamentos": {
                  Row: {
                    "atualizado_em": string,"escola_id": string,"id": string,"indicador_id": string,"lancado_por": string | null,"municipio_id": string,"observacao": string | null,"periodo": number,"segmento": Database["public"]['Enums']["segmento"],"valor": number
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"escola_id": string,"id"?: string,"indicador_id": string,"lancado_por"?: string | null,"municipio_id": string,"observacao"?: string | null,"periodo": number,"segmento": Database["public"]['Enums']["segmento"],"valor": number
                  }
                  Update: {
                    "atualizado_em"?: string,"escola_id"?: string,"id"?: string,"indicador_id"?: string,"lancado_por"?: string | null,"municipio_id"?: string,"observacao"?: string | null,"periodo"?: number,"segmento"?: Database["public"]['Enums']["segmento"],"valor"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lancamentos_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "lancamentos_indicador_id_municipio_id_segmento_fkey"
      columns: ["indicador_id","municipio_id","segmento"]
isOneToOne: false
      referencedRelation: "indicadores"
      referencedColumns: ["id","municipio_id","segmento"]
    }
                  ]
                },"membros": {
                  Row: {
                    "criado_em": string,"email": string | null,"escola_id": string | null,"municipio_id": string | null,"nome": string | null,"papel": Database["public"]['Enums']["papel"],"segmento": Database["public"]['Enums']["segmento"] | null,"telefone": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"email"?: string | null,"escola_id"?: string | null,"municipio_id"?: string | null,"nome"?: string | null,"papel": Database["public"]['Enums']["papel"],"segmento"?: Database["public"]['Enums']["segmento"] | null,"telefone"?: string | null,"user_id": string
                  }
                  Update: {
                    "criado_em"?: string,"email"?: string | null,"escola_id"?: string | null,"municipio_id"?: string | null,"nome"?: string | null,"papel"?: Database["public"]['Enums']["papel"],"segmento"?: Database["public"]['Enums']["segmento"] | null,"telefone"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membros_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "membros_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"metas": {
                  Row: {
                    "ano_escolar": number,"ano_letivo": number,"avaliacao_id": number,"componente": string,"criado_em": string,"criado_por": string | null,"escola_id": string | null,"id": string,"indicador": string,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"valor_meta": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"ano_letivo": number,"avaliacao_id": number,"componente": string,"criado_em"?: string,"criado_por"?: string | null,"escola_id"?: string | null,"id"?: string,"indicador": string,"municipio_id": string,"segmento"?: never,"valor_meta": number
                  }
                  Update: {
                    "ano_escolar"?: number,"ano_letivo"?: number,"avaliacao_id"?: number,"componente"?: string,"criado_em"?: string,"criado_por"?: string | null,"escola_id"?: string | null,"id"?: string,"indicador"?: string,"municipio_id"?: string,"segmento"?: never,"valor_meta"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "metas_avaliacao_id_fkey"
      columns: ["avaliacao_id"]
isOneToOne: false
      referencedRelation: "avaliacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "metas_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "metas_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"municipios": {
                  Row: {
                    "ativo": boolean,"codigo_ibge": string,"criado_em": string,"id": string,"nome": string,"uf": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ativo"?: boolean,"codigo_ibge": string,"criado_em"?: string,"id"?: string,"nome": string,"uf": string
                  }
                  Update: {
                    "ativo"?: boolean,"codigo_ibge"?: string,"criado_em"?: string,"id"?: string,"nome"?: string,"uf"?: string
                  }
                  Relationships: [
                    
                  ]
                },"niveis_desempenho": {
                  Row: {
                    "ano_escolar": number,"avaliacao_id": number,"componente": string,"maximo": number | null,"minimo": number | null,"nome": string,"ordem": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"avaliacao_id": number,"componente": string,"maximo"?: number | null,"minimo"?: number | null,"nome": string,"ordem": number
                  }
                  Update: {
                    "ano_escolar"?: number,"avaliacao_id"?: number,"componente"?: string,"maximo"?: number | null,"minimo"?: number | null,"nome"?: string,"ordem"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "niveis_desempenho_avaliacao_id_fkey"
      columns: ["avaliacao_id"]
isOneToOne: false
      referencedRelation: "avaliacoes"
      referencedColumns: ["id"]
    }
                  ]
                },"palestrantes": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"email": string | null,"id": string,"instituicao": string | null,"mini_curriculo": string | null,"municipio_id": string,"nome": string,"segmento": Database["public"]['Enums']["segmento"] | null,"telefone": string | null,"titulacao": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"email"?: string | null,"id"?: string,"instituicao"?: string | null,"mini_curriculo"?: string | null,"municipio_id": string,"nome": string,"segmento"?: Database["public"]['Enums']["segmento"] | null,"telefone"?: string | null,"titulacao"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"email"?: string | null,"id"?: string,"instituicao"?: string | null,"mini_curriculo"?: string | null,"municipio_id"?: string,"nome"?: string,"segmento"?: Database["public"]['Enums']["segmento"] | null,"telefone"?: string | null,"titulacao"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "palestrantes_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"panorama_pa": {
                  Row: {
                    "adesao": boolean | null,"atualizado_em": string,"codigo_ibge": string,"dre": string | null,"escolas": number | null,"ica": NonNullable<Json>,"matriculas": number | null,"metas": NonNullable<Json>,"nome": string,"regiao": string | null,"selo": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "adesao"?: boolean | null,"atualizado_em"?: string,"codigo_ibge": string,"dre"?: string | null,"escolas"?: number | null,"ica"?: NonNullable<Json>,"matriculas"?: number | null,"metas"?: NonNullable<Json>,"nome": string,"regiao"?: string | null,"selo"?: NonNullable<Json>
                  }
                  Update: {
                    "adesao"?: boolean | null,"atualizado_em"?: string,"codigo_ibge"?: string,"dre"?: string | null,"escolas"?: number | null,"ica"?: NonNullable<Json>,"matriculas"?: number | null,"metas"?: NonNullable<Json>,"nome"?: string,"regiao"?: string | null,"selo"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"planejamento_execucao": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"escola_id": string,"municipio_id": string,"observacao": string | null,"planejamento_id": string,"recebido_em": string,"segmento": Database["public"]['Enums']["segmento"],"situacao": string
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"escola_id": string,"municipio_id": string,"observacao"?: string | null,"planejamento_id": string,"recebido_em"?: string,"segmento": Database["public"]['Enums']["segmento"],"situacao"?: string
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"escola_id"?: string,"municipio_id"?: string,"observacao"?: string | null,"planejamento_id"?: string,"recebido_em"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"situacao"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "planejamento_execucao_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "planejamento_execucao_planejamento_id_fkey"
      columns: ["planejamento_id"]
isOneToOne: false
      referencedRelation: "planejamentos"
      referencedColumns: ["id"]
    }
                  ]
                },"planejamentos": {
                  Row: {
                    "anexo": string | null,"anexo_nome": string | null,"ano_escolar": number | null,"ano_letivo": number,"bimestre": number | null,"componente": string | null,"criado_em": string,"criado_por": string | null,"descricao": string | null,"id": string,"link": string | null,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"tipo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"ano_escolar"?: number | null,"ano_letivo": number,"bimestre"?: number | null,"componente"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"link"?: string | null,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"tipo": string,"titulo": string
                  }
                  Update: {
                    "anexo"?: string | null,"anexo_nome"?: string | null,"ano_escolar"?: number | null,"ano_letivo"?: number,"bimestre"?: number | null,"componente"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"id"?: string,"link"?: string | null,"municipio_id"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"tipo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "planejamentos_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"prospeccoes": {
                  Row: {
                    "atualizado_em": string,"codigo_ibge": string,"contato": string | null,"criado_em": string,"etapa": string,"id": number,"motivo_perda": string | null,"observacoes": string | null,"proximo_em": string | null,"proximo_passo": string | null,"responsavel": string | null,"valor_mensal": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"codigo_ibge": string,"contato"?: string | null,"criado_em"?: string,"etapa"?: string,"id"?: never,"motivo_perda"?: string | null,"observacoes"?: string | null,"proximo_em"?: string | null,"proximo_passo"?: string | null,"responsavel"?: string | null,"valor_mensal"?: number | null
                  }
                  Update: {
                    "atualizado_em"?: string,"codigo_ibge"?: string,"contato"?: string | null,"criado_em"?: string,"etapa"?: string,"id"?: never,"motivo_perda"?: string | null,"observacoes"?: string | null,"proximo_em"?: string | null,"proximo_passo"?: string | null,"responsavel"?: string | null,"valor_mensal"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prospeccoes_codigo_ibge_fkey"
      columns: ["codigo_ibge"]
isOneToOne: true
      referencedRelation: "panorama_pa"
      referencedColumns: ["codigo_ibge"]
    }
                  ]
                },"rendimento_componentes": {
                  Row: {
                    "abaixo_media": number,"ano_escolar": number,"ano_letivo": number,"atualizado_em": string,"avaliados": number,"bimestre": number,"componente": string,"escola_id": string,"lancado_por": string | null,"media": number | null,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"turma": string
                  }
                  ComputedFields: never
                  Insert: {
                    "abaixo_media": number,"ano_escolar": number,"ano_letivo": number,"atualizado_em"?: string,"avaliados": number,"bimestre": number,"componente": string,"escola_id": string,"lancado_por"?: string | null,"media"?: number | null,"municipio_id": string,"segmento"?: never,"turma": string
                  }
                  Update: {
                    "abaixo_media"?: number,"ano_escolar"?: number,"ano_letivo"?: number,"atualizado_em"?: string,"avaliados"?: number,"bimestre"?: number,"componente"?: string,"escola_id"?: string,"lancado_por"?: string | null,"media"?: number | null,"municipio_id"?: string,"segmento"?: never,"turma"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rendimento_componentes_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"rendimento_turmas": {
                  Row: {
                    "abandono": number,"ano_escolar": number,"ano_letivo": number,"aprovados": number,"atualizado_em": string,"bimestre": number,"distorcao": number,"escola_id": string,"lancado_por": string | null,"matriculados": number,"municipio_id": string,"recuperacao": number,"reprovados": number,"segmento": Database["public"]['Enums']["segmento"],"transferidos": number,"turma": string
                  }
                  ComputedFields: never
                  Insert: {
                    "abandono"?: number,"ano_escolar": number,"ano_letivo": number,"aprovados"?: number,"atualizado_em"?: string,"bimestre": number,"distorcao"?: number,"escola_id": string,"lancado_por"?: string | null,"matriculados": number,"municipio_id": string,"recuperacao"?: number,"reprovados"?: number,"segmento"?: never,"transferidos"?: number,"turma": string
                  }
                  Update: {
                    "abandono"?: number,"ano_escolar"?: number,"ano_letivo"?: number,"aprovados"?: number,"atualizado_em"?: string,"bimestre"?: number,"distorcao"?: number,"escola_id"?: string,"lancado_por"?: string | null,"matriculados"?: number,"municipio_id"?: string,"recuperacao"?: number,"reprovados"?: number,"segmento"?: never,"transferidos"?: number,"turma"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rendimento_turmas_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"resultados_aluno": {
                  Row: {
                    "aluno_id": string,"ano_escolar": number,"ano_letivo": number,"avaliacao_id": number,"componente": string,"criado_em": string,"edicao": string,"escola_id": string,"id": number,"municipio_id": string,"nivel": string | null,"percentual_acerto": number | null,"proficiencia": number | null,"segmento": Database["public"]['Enums']["segmento"],"turma_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aluno_id": string,"ano_escolar": number,"ano_letivo": number,"avaliacao_id": number,"componente": string,"criado_em"?: string,"edicao": string,"escola_id": string,"id"?: never,"municipio_id": string,"nivel"?: string | null,"percentual_acerto"?: number | null,"proficiencia"?: number | null,"segmento"?: never,"turma_id"?: string | null
                  }
                  Update: {
                    "aluno_id"?: string,"ano_escolar"?: number,"ano_letivo"?: number,"avaliacao_id"?: number,"componente"?: string,"criado_em"?: string,"edicao"?: string,"escola_id"?: string,"id"?: never,"municipio_id"?: string,"nivel"?: string | null,"percentual_acerto"?: number | null,"proficiencia"?: number | null,"segmento"?: never,"turma_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "resultados_aluno_aluno_id_municipio_id_fkey"
      columns: ["aluno_id","municipio_id"]
isOneToOne: false
      referencedRelation: "alunos"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "resultados_aluno_avaliacao_id_fkey"
      columns: ["avaliacao_id"]
isOneToOne: false
      referencedRelation: "avaliacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resultados_aluno_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "resultados_aluno_turma_id_fkey"
      columns: ["turma_id"]
isOneToOne: false
      referencedRelation: "turmas"
      referencedColumns: ["id"]
    }
                  ]
                },"resultados_escola": {
                  Row: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em": string,"avaliacao_id": number,"componente": string,"distribuicao_niveis": Json | null,"edicao": string,"escola_id": string,"id": number,"media_proficiencia": number | null,"municipio_id": string,"origem": string,"participantes": number | null,"segmento": Database["public"]['Enums']["segmento"],"valor": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em"?: string,"avaliacao_id": number,"componente": string,"distribuicao_niveis"?: Json | null,"edicao": string,"escola_id": string,"id"?: never,"media_proficiencia"?: number | null,"municipio_id": string,"origem": string,"participantes"?: number | null,"segmento"?: never,"valor"?: number | null
                  }
                  Update: {
                    "ano_escolar"?: number,"ano_letivo"?: number,"atualizado_em"?: string,"avaliacao_id"?: number,"componente"?: string,"distribuicao_niveis"?: Json | null,"edicao"?: string,"escola_id"?: string,"id"?: never,"media_proficiencia"?: number | null,"municipio_id"?: string,"origem"?: string,"participantes"?: number | null,"segmento"?: never,"valor"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "resultados_escola_avaliacao_id_fkey"
      columns: ["avaliacao_id"]
isOneToOne: false
      referencedRelation: "avaliacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resultados_escola_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"resultados_rede": {
                  Row: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em": string,"avaliacao_id": number,"componente": string,"distribuicao_niveis": Json | null,"edicao": string,"id": number,"media_proficiencia": number | null,"municipio_id": string,"participantes": number | null,"percentual_avaliados": number | null,"segmento": Database["public"]['Enums']["segmento"],"valor": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"ano_letivo": number,"atualizado_em"?: string,"avaliacao_id": number,"componente": string,"distribuicao_niveis"?: Json | null,"edicao": string,"id"?: never,"media_proficiencia"?: number | null,"municipio_id": string,"participantes"?: number | null,"percentual_avaliados"?: number | null,"segmento"?: never,"valor"?: number | null
                  }
                  Update: {
                    "ano_escolar"?: number,"ano_letivo"?: number,"atualizado_em"?: string,"avaliacao_id"?: number,"componente"?: string,"distribuicao_niveis"?: Json | null,"edicao"?: string,"id"?: never,"media_proficiencia"?: number | null,"municipio_id"?: string,"participantes"?: number | null,"percentual_avaliados"?: number | null,"segmento"?: never,"valor"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "resultados_rede_avaliacao_id_fkey"
      columns: ["avaliacao_id"]
isOneToOne: false
      referencedRelation: "avaliacoes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resultados_rede_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"rotinas": {
                  Row: {
                    "ano_escolar": string | null,"criado_em": string,"criado_por": string | null,"descricao": string | null,"dia": number,"horario": string | null,"id": string,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"semana": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"dia": number,"horario"?: string | null,"id"?: string,"municipio_id": string,"segmento": Database["public"]['Enums']["segmento"],"semana": string,"titulo": string
                  }
                  Update: {
                    "ano_escolar"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"dia"?: number,"horario"?: string | null,"id"?: string,"municipio_id"?: string,"segmento"?: Database["public"]['Enums']["segmento"],"semana"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rotinas_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"selo_cnca": {
                  Row: {
                    "ano": number,"atualizado_em": string,"criterios": NonNullable<Json>,"id": string,"municipio_id": string,"nivel": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"atualizado_em"?: string,"criterios"?: NonNullable<Json>,"id"?: string,"municipio_id": string,"nivel"?: string
                  }
                  Update: {
                    "ano"?: number,"atualizado_em"?: string,"criterios"?: NonNullable<Json>,"id"?: string,"municipio_id"?: string,"nivel"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "selo_cnca_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"selo_orientacoes": {
                  Row: {
                    "ano": number,"atualizado_em": string,"criado_em": string,"criado_por": string | null,"descricao": string | null,"escola_id": string | null,"id": string,"municipio_id": string,"prazo": string | null,"publico": string,"status": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"atualizado_em"?: string,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"id"?: string,"municipio_id": string,"prazo"?: string | null,"publico"?: string,"status"?: string,"titulo": string
                  }
                  Update: {
                    "ano"?: number,"atualizado_em"?: string,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"id"?: string,"municipio_id"?: string,"prazo"?: string | null,"publico"?: string,"status"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "selo_orientacoes_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "selo_orientacoes_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitacoes": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"escola_id": string,"id": string,"municipio_id": string,"respondido_em": string | null,"respondido_por": string | null,"resposta": string | null,"segmento": Database["public"]['Enums']["segmento"],"status": string,"texto": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"escola_id": string,"id"?: string,"municipio_id": string,"respondido_em"?: string | null,"respondido_por"?: string | null,"resposta"?: string | null,"segmento": Database["public"]['Enums']["segmento"],"status"?: string,"texto": string,"titulo": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"escola_id"?: string,"id"?: string,"municipio_id"?: string,"respondido_em"?: string | null,"respondido_por"?: string | null,"resposta"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"],"status"?: string,"texto"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitacoes_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                },"tarefas": {
                  Row: {
                    "agenda_id": string | null,"atualizado_em": string,"criado_em": string,"criado_por": string | null,"descricao": string | null,"escola_id": string | null,"id": string,"municipio_id": string,"prazo": string | null,"responsavel_id": string | null,"segmento": Database["public"]['Enums']["segmento"] | null,"status": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda_id"?: string | null,"atualizado_em"?: string,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"id"?: string,"municipio_id": string,"prazo"?: string | null,"responsavel_id"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"] | null,"status"?: string,"titulo": string
                  }
                  Update: {
                    "agenda_id"?: string | null,"atualizado_em"?: string,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"escola_id"?: string | null,"id"?: string,"municipio_id"?: string,"prazo"?: string | null,"responsavel_id"?: string | null,"segmento"?: Database["public"]['Enums']["segmento"] | null,"status"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tarefas_agenda_id_fkey"
      columns: ["agenda_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tarefas_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    },{
      foreignKeyName: "tarefas_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"turmas": {
                  Row: {
                    "ano_escolar": number,"ano_letivo": number,"escola_id": string,"id": string,"municipio_id": string,"nome": string,"segmento": Database["public"]['Enums']["segmento"],"turno": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ano_escolar": number,"ano_letivo": number,"escola_id": string,"id"?: string,"municipio_id": string,"nome": string,"segmento"?: never,"turno"?: string | null
                  }
                  Update: {
                    "ano_escolar"?: number,"ano_letivo"?: number,"escola_id"?: string,"id"?: string,"municipio_id"?: string,"nome"?: string,"segmento"?: never,"turno"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "turmas_escola_id_municipio_id_fkey"
      columns: ["escola_id","municipio_id"]
isOneToOne: false
      referencedRelation: "escolas"
      referencedColumns: ["id","municipio_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "andamento_tarefa":
{ Args: { "p_id": string,"p_status": string }; Returns: undefined
                           },
"atualizar_perfil":
{ Args: { "p_nome": string,"p_telefone": string }; Returns: undefined
                           },
"contatos_rede":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"escola_id": string,"nome": string,"papel": Database["public"]['Enums']["papel"],"segmento": Database["public"]['Enums']["segmento"],"telefone": string,"user_id": string
            }[]
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"recalcular_resultados_escola":
{ Args: { "p_ano": number,"p_avaliacao": number,"p_edicao": string,"p_municipio": string }; Returns: number
                           },
"uso_municipios":
{ Args: Record<PropertyKey, never>; Returns: {
              "aguardando": number,"ativos_30d": number,"municipio_id": string,"pessoas": number,"ultimo_acesso": string
            }[]
                           }
          }
          Enums: {
            "papel": "dono"|"secretario"|"gerente"|"coordenador"|"diretor","segmento": "infantil"|"anos_iniciais"|"anos_finais"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "papel": ["dono", "secretario", "gerente", "coordenador", "diretor"],"segmento": ["infantil", "anos_iniciais", "anos_finais"]
          }
        }
} as const
