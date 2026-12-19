# Plataforma de Resultados Educacionais — Especificação

Sistema multi-tenant para secretarias municipais de educação acompanharem
metas, resultados e agenda das avaliações **SAEB, IDEB, CAED, CNCA e PARC**
no nível de **rede, escola, turma e aluno**.

## Escala-alvo

| Item | Estimativa |
|---|---|
| Municípios (tenants) | 144 |
| Escolas | ~14.400 (50–100 por município) |
| Alunos | ~3–5 milhões |
| Resultados por aluno | ~10–20 linhas/ano (avaliações × componentes × aplicações) |
| `resultados_aluno` | **~50–80 milhões de linhas/ano** |

## Stack (versões mais recentes no início do projeto)

- **Front:** React 19, React Router 8 (SPA), Vite 8, TypeScript 7 (`strict` + `noUncheckedIndexedAccess`)
- **Dados:** TanStack Query, Zod 4 (validação na borda)
- **UI:** Tailwind 4, shadcn/ui (Radix), Lucide
- **Back:** Supabase (Postgres 17, Auth, Storage, Edge Functions), região São Paulo
- **Hospedagem:** Cloudflare Pages + WAF + Turnstile + Web Analytics (sem GA/GTM, por LGPD)

## Papéis

| Papel | Escopo | Escrita |
|---|---|---|
| `dono` | Todos os municípios | Tudo; cadastra municípios e membros |
| `secretario` | Município inteiro | Somente leitura |
| `gerente` | Município inteiro | Escolas, dados, metas, agenda; convida usuários |
| `coordenador` | Município, só o **seu segmento** | Dados/metas/agenda do segmento |
| `diretor` | Só a **sua escola** | Dados da escola |

Segmentos: `infantil` (ano 0), `anos_iniciais` (1º–5º), `anos_finais` (6º–9º).
O segmento é **coluna gerada** a partir do `ano_escolar` — nunca fica inconsistente.

## Segurança

1. **RLS em todas as tabelas.** As regras ficam em duas funções (`app.pode_ler` e
   `app.pode_escrever`) aplicadas igualmente a todas as tabelas de dados.
2. **FKs compostas `(escola_id, municipio_id)`:** o próprio banco impede que um
   registro aponte para a escola de outro município.
3. **Claims no JWT** via *Custom Access Token Hook* (papel, município, segmento e
   escola). Não usamos `user_metadata`, que o usuário pode editar. Um município
   inativo fica sem claims e, portanto, sem acesso.
4. **JWT de 15 minutos:** mudanças de papel passam a valer rápido.
5. **Cadastro público desligado.** A entrada é só por convite, com senha forte
   (≥ 8 caracteres, com maiúsculas, minúsculas e números) e MFA TOTP habilitado.
6. **Schemas não expostos:** `app` guarda os helpers e `particoes` guarda as
   partições. `anon` não tem acesso a nenhuma tabela.
7. **Auditoria** (`audit_log`) em cadastros, metas e agenda. Os resultados são
   auditados por lote de importação.
8. **Testes pgTAP** de isolamento entre municípios e entre papéis
   (`supabase/tests`).
9. A chave `service_role` **nunca** vai para o front. As ações privilegiadas
   (convites) passam por Edge Function.

### LGPD (dados de alunos menores)

- O aluno tem só os dados mínimos: código/matrícula, nome e ano escolar. Sem CPF,
  endereço ou responsáveis.
- Os painéis leem agregados (`resultados_escola`). O nome do aluno só aparece no
  detalhe da turma.
- Contrato: a prefeitura é a **controladora** e a plataforma é a **operadora**.
  É preciso um termo de tratamento de dados.
- Pendente: auditoria de **leitura** do detalhe do aluno.

## Estratégia de escala

| Problema | Solução |
|---|---|
| Tabela gigante de resultados | `resultados_aluno` **particionada por ano letivo** (2015–2030 + partição padrão); dá para arquivar um ano inteiro de uma vez |
| Painéis lentos | Os painéis leem `resultados_escola` (~14 mil escolas × avaliações), recalculado após cada importação por `recalcular_resultados_escola()` |
| RLS caro em milhões de linhas | Os claims vêm do JWT (sem *join*), e os `(select app.x())` viram *initplan* (avaliados uma vez por consulta) |
| Índices | Todo índice começa por `municipio_id` ou `escola_id`, alinhado ao filtro do RLS |
| Importações grandes | Próxima fase: upload para o Storage → fila (`pgmq`) → Edge Function em lotes → recálculo do agregado |
| Conexões | Supavisor (pooler) em modo *transaction* para as Edge Functions |
| Crescimento futuro | Réplica de leitura para os painéis; `pg_partman` para criar partições automaticamente |
| Listagens | Paginação por cursor (*keyset*), nunca `offset` em tabelas grandes |

## Modelo de dados

```
municipios ─┬─ escolas ─┬─ turmas
            │           ├─ alunos ── resultados_aluno (particionada por ano)
            │           └─ resultados_escola (agregado / IDEB)
            ├─ membros (user ↔ papel/segmento/escola)
            ├─ metas (rede ou escola)
            └─ agenda (rede, escola ou segmento)
avaliacoes, niveis_desempenho  (configuração global)
audit_log
```

## Roadmap

1. ✅ Base: schema, RLS, hook, testes de isolamento, login
2. Convites (Edge Function) + MFA obrigatório para dono/gerente + layout por papel
3. Importação de planilhas (prévia com validação linha a linha) + lançamento manual
4. Painéis: rede → escola → turma → aluno; comparação com metas
5. Agenda e metas
6. Cloudflare Pages + headers de segurança (CSP) + PWA
