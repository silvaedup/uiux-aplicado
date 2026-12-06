# Checklist técnica de interface web

Adaptado de "Web Interface Guidelines" (Vercel Labs, MIT, commit 434b7f9). Mudanças em relação à fonte estão marcadas com **[ajuste]** e justificadas. Use como roteiro de auditoria (modo A, Completo/Profundo). Relate no formato `arquivo:linha — problema → correção`, agrupado por arquivo, sem preâmbulo. Atualização: compare com a fonte e registre a data e o commit em `SOURCES.md`.

## Acessibilidade
- Botão só de ícone tem nome acessível; ícone decorativo com `aria-hidden="true"`.
- Controle de formulário tem `<label>` (ou nome equivalente).
- `<button>` para ação, `<a href>` para navegação; nada de `div` com `onClick`.
- **[ajuste]** Teclado: elementos nativos já respondem a Enter/Espaço. Só controles customizados precisam de `onKeyDown` (a fonte pede handlers em todo interativo, o que gera código redundante).
- Imagens com `alt` (vazio se decorativa). Mídia com legenda/transcrição.
- Atualizações assíncronas (toast, validação) em região `aria-live`.
- Títulos hierárquicos; link para pular ao conteúdo; `scroll-margin-top` em âncoras sob cabeçalho fixo.

## Foco
- Foco visível (`:focus-visible`); nunca `outline: none` sem substituto.
- `:focus-within` para controles compostos.
- Cabeçalho, rodapé e banners fixos não cobrem o elemento focado (WCAG 2.4.11).

## Formulários
- `name` significativo; `type` e `inputmode` corretos.
- **[ajuste]** `autocomplete`: use o token de propósito em campos sobre a pessoa (exigência de WCAG 1.3.5). `autocomplete="off"` só onde preenchimento automático atrapalha (busca, valor de lançamento). A fonte sugere `off` em todo campo que não seja de login, o que contraria 1.3.5.
- Nunca bloquear colar. `spellcheck="false"` em e-mail, código, usuário.
- Checkbox/radio: rótulo e controle formam um só alvo.
- Botão de envio habilitado até o envio começar; indicador durante.
- Erro junto ao campo; foco no primeiro erro.
- **[ajuste]** Placeholder mostra exemplo do formato; reticências são opcionais (convenção tipográfica do inglês).
- Avisar antes de sair com alterações não salvas (`beforeunload` ou guarda do roteador). **Avisar** é adequado; **concluir operações** nesse evento não é (ver `references/usability/destructive-actions.md`).

## Animação
- Respeitar `prefers-reduced-motion`.
- Animar `transform`/`opacity` quando possível; nunca `transition: all`.
- `transform-origin` correto; animações interrompíveis.
- Movimento automático > 5 s junto a outro conteúdo precisa de pausa (WCAG 2.2.2).

## Tipografia
- `font-variant-numeric: tabular-nums` em colunas e comparações numéricas.
- `text-wrap: balance` em títulos, `pretty` em parágrafos (progressivo).
- Espaço não separável entre número e unidade ("10&nbsp;MB").
- **[ajuste]** Aspas, reticências e capitalização seguem o idioma da interface (em pt-BR: maiúscula só na primeira palavra; a fonte recomenda Title Case, que é do inglês).

## Conteúdo
- Contêineres aguentam texto curto, médio e muito longo (`overflow-wrap: anywhere`, `line-clamp`); filhos flex com `min-width: 0`.
- Estados vazios sem interface quebrada.

## Imagens
- `<img>` com `width`/`height` (evita CLS); `loading="lazy"` abaixo da dobra; `fetchpriority="high"` na imagem principal acima da dobra.

## Performance
- Listas grandes: virtualização ou `content-visibility: auto` (meça antes; ver `references/performance/web-performance.md`).
- Sem leitura de layout durante render; agrupe leituras e escritas no DOM.
- Inputs controlados baratos por tecla.
- `preconnect` para origens críticas; fontes críticas com `preload` e `font-display: swap`.

## Navegação e estado
- URL reflete filtros, abas, paginação e painéis abertos (link compartilhável, voltar funciona).
- Links são `<a>` (Ctrl/Cmd+clique, botão do meio).
- Ação destrutiva tem desfazer ou confirmação, nunca imediata sem volta.

## Toque e layout
- `touch-action: manipulation`; `overscroll-behavior: contain` em modais e gavetas.
- Gestos (arrastar, deslizar, pinçar) com alternativa por clique e teclado (WCAG 2.5.1, 2.5.7).
- `autofocus` com moderação (desktop, um campo principal).
- `env(safe-area-inset-*)` em layouts de borda a borda; sem rolagem horizontal indesejada.

## Tema e localização
- `color-scheme` no `<html>` para tema escuro; `<meta name="theme-color">` coerente.
- `<select>` nativo com cor de fundo e texto explícitas no tema escuro (Windows).
- `Intl.DateTimeFormat`/`Intl.NumberFormat`; idioma por `navigator.languages`/`Accept-Language`, não por IP; `translate="no"` em marcas e códigos.

## Hidratação (SSR)
- Input com `value` tem `onChange` (ou `defaultValue`); datas renderizadas igual no servidor e no cliente; `suppressHydrationWarning` só onde necessário.

## Estados interativos
- Hover, ativo e foco com contraste maior que o repouso; nunca só hover para revelar ação essencial.

## Anti-padrões para sinalizar
`user-scalable=no`/`maximum-scale=1`; `onPaste` com `preventDefault`; `transition: all`; `outline: none` sem substituto; `div`/`span` clicável; imagem sem dimensões; formulário sem rótulo; botão de ícone sem nome; formato de data/número fixo no código; gesto sem alternativa.
