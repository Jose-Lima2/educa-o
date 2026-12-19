---
version: 1
slug: "src-routes-app"
primary_target: "src/routes/app"
related_targets: []
---

# Painéis autenticados (dono, gestão municipal, 1º ao 5º)

Mode: operate. Audience: dono da plataforma, secretário(a)/gerente de ensino, coordenador(a) dos anos iniciais. Job: ver onde a rede está abaixo da meta e agir; acompanhar alfabetização (ICA, SEA, fluência), avaliações externas, metas, rotinas e formações. Constraints: PRODUCT.md (LGPD, multi-tenant, legível projetado e no celular). Dados de demonstração rotulados como fictícios.

## Direction contract

THESIS: o município é uma carta topográfica da rede; cada escola é um lote no mapa, tingido pela distância até a meta. Recusa o dashboard de cartões soltos com donut e número gigante isolado.

OWN-WORLD: shell em azul-tinta de carta náutica com seções expansíveis; chão branco-gelo frio com grade fina de coordenadas; escala hipsométrica sequencial (âmbar baixo → verde → azul-profundo alto) usada em todo dado de desempenho; Geist com numerais tabulares, legendas pequenas em caixa normal; bordas finas, sombras curtas com deslocamento.

STORY: o usuário abre, vê o mosaico da rede com as escolas abaixo da meta em tons quentes, lê meta × resultado do ano e a curva até 2030, clica numa escola ou entra pelo menu lateral na seção (Alfabetização, Avaliações, Formações).

FIRST VIEWPORT: menu lateral à esquerda (260px, recolhível em ícones); topo com breadcrumb e filtros (ano, edição); faixa "meta × resultado" com régua de altitude; à direita o Mapa da rede (mosaico de lotes) ocupando 60% da largura; abaixo, ranking das escolas mais distantes da meta.

FORM: grounded list position 4 (cartografia municipal / carta topográfica da rede); seed:22ac84cab46845e2.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Raises: (wayfinding) cada nível de drill mostra só as escolhas à frente no breadcrumb; (catálogo) mosaico em células inteiras que reempacota no celular; (fólio) evolução em pequenos múltiplos de escala fixa.
