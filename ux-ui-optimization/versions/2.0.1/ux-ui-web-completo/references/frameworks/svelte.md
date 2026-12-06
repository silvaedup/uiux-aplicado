# Svelte 5 e SvelteKit

Use o que o projeto já tem: Superforms + Zod, Bits UI/Melt UI, svelte-sonner.

## Erro de campo (runes)
```svelte
<script>
  import { tick } from "svelte";
  import { parseMoney } from "$lib/money"; // cópia de assets/patterns/money.mjs
  let valor = $state(""); let erro = $state(""); let input;
  async function salvar(e) {
    e.preventDefault();
    const r = parseMoney(valor);
    if (!r.ok) { erro = r.message; await tick(); input.focus(); return; }
    erro = "";
  }
</script>
<form onsubmit={salvar} novalidate>
  <label for="valor">Valor (R$)</label>
  <input id="valor" bind:this={input} bind:value={valor} inputmode="decimal"
         aria-invalid={erro ? "true" : undefined}
         aria-describedby={erro ? "valor-erro" : "valor-dica"} oninput={() => (erro = "")} />
  {#if erro}<p id="valor-erro" class="form-err">{erro}</p>{:else}<p id="valor-dica">Ex.: 45,90</p>{/if}
  <button>Salvar gasto</button>
</form>
```
Svelte 4: `on:submit|preventDefault`, `let` reativo e `$:` no lugar das runes.

## SvelteKit
- Form actions com `fail(400, { erros, valores })` preservam o que foi digitado; `use:enhance` para envio progressivo.
- `+error.svelte` por rota; `load` com estados de carregamento via streaming quando lento.
- Troca de rota: SvelteKit anuncia a navegação; confira o `<title>` por página e mova o foco quando o layout exigir.

## Exclusão com desfazer
`createDeferredDelete` em um módulo `.svelte.js` com `$state` para `pendingIds`; `{#each itens as item (item.id)}` com chave por id.

## Armadilhas
`{@html}` com dado do usuário é XSS. Avisos do compilador (`a11y_*`) não são opcionais: corrija em vez de silenciar.
