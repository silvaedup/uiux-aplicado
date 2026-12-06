# Vue 3 e Nuxt

Use o que o projeto já tem: VeeValidate/FormKit, Pinia, vue-toastification/Nuxt UI/Vuetify/PrimeVue/Reka UI.

## Erro de campo
```vue
<script setup>
import { ref, nextTick } from "vue";
import { parseMoney } from "@/lib/money"; // cópia de assets/patterns/money.mjs
const valor = ref(""); const erro = ref(""); const inputValor = ref(null);
async function salvar() {
  const r = parseMoney(valor.value);
  if (!r.ok) { erro.value = r.message; await nextTick(); inputValor.value?.focus(); return; }
  erro.value = ""; /* enviar r.cents */
}
</script>
<template>
  <label for="valor">Valor (R$)</label>
  <input id="valor" ref="inputValor" v-model="valor" inputmode="decimal"
         :aria-invalid="erro ? 'true' : undefined"
         :aria-describedby="erro ? 'valor-erro' : 'valor-dica'" @input="erro = ''">
  <p v-if="erro" id="valor-erro" class="form-err">{{ erro }}</p>
  <p v-else id="valor-dica" class="dica">Ex.: 45,90</p>
</template>
```
VeeValidate: `useForm` + `handleSubmit(onSuccess, ({ errors }) => focar primeiro)`; `errorMessage` do `useField`.

## Exclusão com desfazer
Instância de `createDeferredDelete` num composable (`useExclusaoAdiada`) ou store Pinia; `pendingIds` reativo (`ref(new Set())` substituído a cada `onChange`); lista visível via `computed`; `:key="item.id"` sempre. Conclua o lote em logout com `commitNow()`; não dependa de `onBeforeUnmount`/`pagehide` para persistir.

## Toast
Componente no `App.vue` (ou `app.vue` no Nuxt) com região `role="status"` fixa, alimentado por composable ou Pinia.

## Nuxt
- `useFetch`/`useAsyncData` expõem `pending`, `error`, `refresh`: mostre os três estados.
- Erros de rota com `error.vue`; `createError` no servidor com mensagem humana.
- `<NuxtImg>` com dimensões; fontes com `@nuxt/fonts` ou preload.
- Troca de rota: foco no `h1` no hook `page:finish` ou use `useRouteAnnouncer`.

## Armadilhas
`v-html` com dado do usuário é XSS. `v-if` + `v-for` no mesmo elemento. Reatividade perdida ao desestruturar `props` (use `toRefs` ou acesso direto). `key` por índice em listas que mudam.
