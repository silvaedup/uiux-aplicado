# Componentes interativos acessíveis

Base: WAI-ARIA Authoring Practices Guide (APG, https://www.w3.org/WAI/ARIA/apg/). Regra 1 do ARIA: se existe elemento nativo, use-o. ARIA errado é pior que nenhum ARIA. Se o projeto já usa biblioteca acessível (Radix, React Aria, Headless UI, Angular CDK/Material, Reka/Headless Vue, Bits UI), corrija dentro dela.

## Diálogo modal
- `<dialog>` com `showModal()` (foco preso e Esc nativos) ou `role="dialog" aria-modal="true" aria-labelledby`.
- Ao abrir: foco no primeiro elemento útil (ou no título se o conteúdo for longo). Ao fechar: foco volta ao elemento que abriu.
- Conteúdo de fundo inerte (`inert` ou nativo do `showModal`); Esc fecha, salvo perda de dados (pergunte).
- Não use modal para o que não exige interrupção.

## Abas
- `role="tablist"`, `tab` (com `aria-selected`, `aria-controls`), `tabpanel` (`aria-labelledby`).
- Setas movem entre abas (tabindex móvel: só a aba ativa com `tabindex=0`); Home/End; Tab sai para o painel.
- Se cada "aba" é uma página, use navegação com links e `aria-current="page"`, não tabs.

## Menu e disclosure
- Menu de navegação do site **não** é `role="menu"`; use lista de links + botão disclosure com `aria-expanded`.
- `role="menu"` só para menus de ação estilo aplicativo (setas, Esc, foco volta ao botão).

## Combobox / autocomplete
- Input com `role="combobox"`, `aria-expanded`, `aria-controls` → `listbox`; opção ativa com `aria-activedescendant`.
- Setas navegam, Enter escolhe, Esc fecha; quantidade de resultados anunciada em `role="status"`.
- Prefira `<select>` ou `<datalist>` quando atenderem.

## Tabela de dados
- `<table>` com `<caption>`, `<th scope="col|row">`. Ordenação: botão no cabeçalho + `aria-sort` no `th`.
- Linha clicável: o clique está num link/botão dentro da célula principal; a linha inteira pode estender a área com CSS.
- Seleção em lote: checkbox por linha com nome ("Selecionar apólice 123"), "selecionar todos" com estado misto.
- Grade editável (`role="grid"`) só quando há navegação por setas de célula em célula; caso contrário, tabela comum.

## Aviso (toast) e mensagens de status
- Região `role="status"` (educada) ou `role="alert"` (urgente) presente no DOM antes da mensagem. Pausa em hover/foco; ação alcançável por teclado; erro não some sozinho.

## Arrastar e soltar (2.5.7)
- Alternativa sem arrastar: botões "mover para cima/baixo", menu "Mover para…", ou selecionar e escolher destino. Anuncie o resultado.

## Carrossel
- Sem avanço automático, ou com pausa visível (2.2.2). Controles com nome; slide atual anunciado; não esconda conteúdo essencial nele.

## Tooltip e conteúdo em hover (1.4.13)
- Aparece em foco e hover; Esc dispensa; o ponteiro pode ir até o conteúdo; não contém ações essenciais.

## Botão de ícone
- Nome acessível (`aria-label` ou texto oculto) que inclua o objeto: "Excluir gasto: Mercado". Ícone decorativo com `aria-hidden="true"`.

## Navegação e estrutura
- Landmarks (`header`, `nav`, `main`, `footer`), um `h1`, títulos em ordem, link "Pular para o conteúdo".
- Em SPA, ao trocar de rota: atualize `document.title`, mova o foco para o `h1` (ou anuncie a nova página).
