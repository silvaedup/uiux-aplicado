# Tailwind CSS

Carregue junto com a referência do framework quando o projeto usa Tailwind.

- **Tokens**: use as cores e espaçamentos do tema do projeto (`@theme` no v4, `theme.extend` no v3); não espalhe valores arbitrários (`text-[#5b5b5b]`). Novo token entra no tema com nome de função (`--color-danger`).
- **Foco**: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[--color-focus]`; nunca `outline-none` sem substituto (`focus:outline-none` é o erro mais comum).
- **Alvos**: `min-h-6 min-w-6` (24 px) no mínimo; `min-h-11` (44 px) em toque quando couber; área ampliada com `relative after:absolute after:-inset-2 after:content-['']`.
- **Texto oculto acessível**: `sr-only` para nomes de botões de ícone (ou `aria-label`).
- **Números**: `tabular-nums text-right` em colunas.
- **Movimento**: `motion-safe:` para animação; `motion-reduce:transition-none`.
- **Tema escuro**: siga a estratégia do projeto (`dark:` por classe ou media); confira contraste nos dois temas com `scripts/contrast_check.py`.
- **Conteúdo longo**: `min-w-0` em filhos flex, `break-words`/`wrap-anywhere`, `line-clamp-*`, `truncate` com acesso ao texto completo.
- **Componentes**: extraia componente do framework quando a mesma lista de classes se repete; `@apply` só para casos isolados.
- **Plugins** (`@tailwindcss/forms`, `typography`, `container-queries` no v3 — nativo no v4): só se já estiverem no projeto ou houver justificativa.
- **Responsivo**: utilitários sem prefixo valem para todas as larguras; `sm:`/`md:` sobem a partir dali. Use `@container` para componentes que aparecem em larguras diferentes.
