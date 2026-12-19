# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(responsivo: computador, projeção em reuniões e celular — todos são cenários reais de uso)

## Users

- **Dono da plataforma** (um usuário): vende e opera o SaaS para vários municípios; acompanha todos os municípios contratados.
- **Secretário(a) de Educação**: visão somente leitura do município inteiro (Educação Infantil ao 9º ano).
- **Gerente de Ensino**: administra o município no sistema — vê tudo, convida usuários, define metas e agenda.
- **Coordenadores gerais por segmento**: Educação Infantil, Anos Iniciais (1º–5º) e Anos Finais (6º–9º); cada um só vê e lança dados do próprio segmento.
- **Diretores de escola**: só a própria escola.

Situação: analisar resultados na mesa da secretaria, projetar em reuniões com diretores/prefeito (leitura à distância), e consultas rápidas no celular durante visitas às escolas.

## Product Purpose

Registrar e acompanhar metas, resultados, métricas e agenda das avaliações educacionais (SAEB, IDEB, CAEd, CNCA, PARC) no nível de rede, escola, turma e aluno, para a secretaria municipal agir onde a rede está pior.

## Positioning

Ferramentas de referência (Power BI estadual) mostram o estado comparando municípios. Este produto desce ao nível que o município controla: suas escolas, turmas e alunos, com metas próprias e papéis por segmento.

## Operating Context

- Referência de uso: um painel Power BI estadual que o dono já usa; o dono vai indicar quais telas dele valem para o painel do 1º ao 5º.
- Dados chegam por importação de planilhas (ex.: planilhas do CAEd) e lançamento manual.
- Multi-tenant: até ~144 municípios, ~14 mil escolas.

## Capabilities and Constraints

- Stack: React 19, React Router 8, Vite 8, TypeScript 7, Tailwind 4, shadcn/ui (Radix), Lucide, TanStack Query, Supabase.
- Dados de alunos são de menores (LGPD): painéis mostram agregados; nome de aluno só no detalhe da turma.
- Sem Google Analytics/GTM.
- Indefinido: nome do produto (usar nome provisório neutro); telas exatas do painel 1º–5º (aguardando o dono a partir do Power BI).

## Brand Commitments

Sem nome nem marca definidos ainda. Pedido explícito do dono: visual premium, com transições e efeitos.

## Evidence on Hand

Nenhum dado real ainda no banco de produção. Usar apenas dados de demonstração claramente fictícios no ambiente local; não inventar números apresentados como reais.

## Product Principles

1. Mostrar primeiro onde agir (escola/turma abaixo da meta), depois o detalhe.
2. Cada papel vê só o seu escopo — a interface nunca sugere dados que o usuário não pode ver.
3. Legível de longe: números grandes e contraste alto funcionam também projetados.
4. Privacidade de criança por padrão: agregado antes de nominal.

## Accessibility & Inclusion

Usuários de secretarias municipais com variados níveis de familiaridade digital; contraste WCAG AA, alvos de toque adequados no celular, respeitar `prefers-reduced-motion`.
