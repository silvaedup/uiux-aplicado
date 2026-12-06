# Performance web

Meça antes e depois, no mesmo ambiente. Otimização sem medida é suposição.

## 1. Métricas (Core Web Vitals, limiares "bom" no percentil 75 do campo)
- **LCP** (maior elemento visível) ≤ 2,5 s. Causas: servidor lento (TTFB), recurso de bloqueio, imagem principal sem prioridade, fonte bloqueando, renderização no cliente.
- **INP** (latência da interação, substituiu o FID em 2024) ≤ 200 ms. Causas: tarefas longas no main thread, handlers pesados, re-render grande, hidratação.
- **CLS** (deslocamento de layout) ≤ 0,1. Causas: imagem/iframe/anúncio sem dimensão, fonte trocando métricas, conteúdo injetado acima.
Dado de laboratório (Lighthouse, DevTools) diagnostica; dado de campo (CrUX, RUM com `web-vitals`) decide.

## 2. Diagnóstico rápido
- DevTools → Performance (com CPU 4× mais lenta e rede 4G) → tarefas longas > 50 ms, layout forçado, recálculo de estilo.
- Lighthouse para checklist; Coverage para JS/CSS não usado; análise de bundle (`source-map-explorer`, `rollup-plugin-visualizer`, `@next/bundle-analyzer`) se já disponível.
- `scripts/browser_audit.cjs` coleta LCP/CLS e tempo de carregamento básicos (indicativo, não substitui campo).

## 3. Correções por causa
| Causa | Correção |
|---|---|
| Imagem principal lenta | `fetchpriority="high"`, sem `loading="lazy"` nela, formato moderno (AVIF/WebP), `srcset`/`sizes`, CDN |
| Imagens abaixo da dobra | `loading="lazy"`, dimensões explícitas |
| Fontes | Subconjunto, `woff2`, `font-display: swap` ou `optional`, `preload` só das críticas, fallback com métricas ajustadas (`size-adjust`) |
| JS grande | Code splitting por rota, import dinâmico para o raro, remover dependências pesadas por alternativas nativas, tree-shaking |
| Hidratação cara | Server Components/ilhas, hidratação parcial ou adiada, menos estado no cliente |
| Handler pesado (INP) | Quebrar tarefa (`scheduler.yield()` quando disponível, senão `setTimeout`), mover para Web Worker, `startTransition` (React) |
| Re-render excessivo | Estado mais local, seletores, memoização medida, listas com chave estável |
| Lista enorme | Paginação no servidor, virtualização, `content-visibility: auto` com `contain-intrinsic-size` |
| Muitas requisições | Agregar no servidor (BFF), cache HTTP (`Cache-Control`, ETag), `stale-while-revalidate`, evitar cascata (buscar em paralelo) |
| CLS | Reservar espaço (dimensões, `aspect-ratio`, skeleton do mesmo tamanho), não inserir acima do conteúdo visível |

## 4. Cache
HTML: curto ou revalidado. Assets com hash no nome: `max-age=31536000, immutable`. API: `ETag` + `If-None-Match`; dados por usuário nunca em cache compartilhado (`Cache-Control: private`). Service worker com estratégia por tipo e versão.

## 5. Tabelas e dashboards
Agregue no servidor; pagine; virtualize acima de algumas centenas de linhas; gráficos com milhares de pontos em canvas e com amostragem; atualize widgets independentemente; debounce em filtros.

## 6. Orçamento
Defina orçamento (ex.: JS inicial, LCP, INP) e verifique no CI quando o projeto tiver pipeline (Lighthouse CI ou script). Regressão de performance é regressão.
