# Design system: tokens, temas e componentes

## 1. Primeiro, o que existe
Procure: variáveis CSS, tema Tailwind, `theme` de MUI/Vuetify/PrimeVue, Storybook, pasta `components/ui`, `DESIGN.md`. Mapeie antes de criar. Não substitua o design system do projeto; estenda dentro dele e registre.

## 2. Tokens em três camadas
1. **Primitivos**: a paleta e as escalas (`--blue-600`, `--space-4`, `--radius-2`).
2. **Semânticos**: função (`--color-bg`, `--color-text`, `--color-text-muted`, `--color-action`, `--color-danger`, `--color-focus`, `--color-border`). Componentes só usam estes.
3. **De componente** (opcional): `--button-primary-bg`, quando um componente precisa variar sem afetar os outros.
Formato portátil quando houver troca entre ferramentas: W3C Design Tokens (DTCG, `$value`/`$type`). Nomeie pela função, nunca pela aparência (`--color-danger`, não `--red`).

## 3. Temas e modo escuro
- O tema troca só os semânticos. `color-scheme: light dark` e `prefers-color-scheme` + escolha manual persistida.
- Reconfira contraste por tema (`scripts/contrast_check.py --pairs tokens.json`). Elevação no escuro por superfície mais clara, não sombra.
- Alto contraste do sistema (`forced-colors: active`): não esconda bordas e foco; use `CanvasText`/`Highlight` quando precisar.

## 4. Escalas
- Espaçamento: 4 ou 8 px de base (ou a do projeto). Tipografia: razão consistente; `rem` para tamanhos (respeita a preferência do navegador). Raios e sombras: poucos níveis com significado (controle, cartão, sobreposição).
- Densidade como token (`--row-height`, `--control-height`) para modos confortável/compacto.

## 5. Componentes
Cada componente documenta: propósito, quando não usar, anatomia, variantes, **todos os estados** (padrão, hover, foco, ativo, desabilitado, carregando, erro, sucesso, vazio), acessibilidade (papel, nome, teclado), conteúdo (comprimento mínimo/máximo), responsividade.
- API: variantes explícitas (`variant="danger"`) em vez de vários booleanos; composição (`<Dialog.Title>`) para estruturas; repassar `id`, `aria-*` e `ref`.
- Prefira primitivas acessíveis já presentes (Radix, React Aria, CDK, Reka, Bits UI) a reimplementar foco e teclado.
- Componente novo entra no catálogo (Storybook ou página de exemplos) com estados e um teste de acessibilidade.

## 6. Interfaces corporativas
Consistência > novidade: mesmos padrões de lista, filtro, formulário e confirmação em todos os módulos; densidade ajustável; atalhos documentados; estados de permissão; formatos de número, data e documento centralizados. Ver `references/frontend/data-heavy-ui.md`.

## 7. Governança
Mudança de token tem dono, changelog e verificação visual (capturas antes/depois). Depreciar antes de remover. Medir adoção (componentes locais que duplicam o do sistema são sinal de lacuna).

## 8. Container queries e responsividade de componente
Componentes que aparecem em barra lateral e área principal usam `@container` (largura do contêiner), não `@media` (largura da tela).
