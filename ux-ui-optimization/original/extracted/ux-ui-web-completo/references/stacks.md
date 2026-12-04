# Padrões de correção por stack

Os mesmos três padrões do `checklist.md` (erro inline, exclusão com "Desfazer", toast acessível) em React, Vue e Angular, e com API em vez de armazenamento local. Adapte ao que o projeto já usa: se ele já tem biblioteca de formulários (React Hook Form, VeeValidate, Reactive Forms), toast (Sonner, vue-toastification, Angular Material Snackbar) ou componentes (shadcn/ui, Vuetify, Angular Material), corrija dentro dela em vez de criar outra.

## Regras que valem para qualquer stack

- O contêiner do toast existe no DOM desde o início (`role="status"`, `aria-live="polite"`). Se ele for criado junto com a mensagem, leitores de tela podem não anunciar.
- Erro de campo: `aria-invalid`, `aria-describedby` ou `aria-errormessage` apontando para o texto do erro, e foco no primeiro campo inválido.
- Exclusão adiada: o item some da interface na hora; a remoção real só acontece quando o prazo de "Desfazer" acaba.
- Com API: atualização otimista só quando é seguro desfazer. Se o servidor falhar, restaure o item e explique o que fazer.

## React

### Erro inline

```tsx
function CampoValor({ erro, ...props }: { erro?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = props.id ?? "valor";
  return (
    <div className="campo">
      <label htmlFor={id}>Valor (R$)</label>
      <input id={id} inputMode="decimal" aria-invalid={!!erro || undefined}
             aria-describedby={erro ? `${id}-erro` : `${id}-dica`} {...props} />
      {erro ? <p id={`${id}-erro`} className="form-err" role="alert">{erro}</p>
            : <p id={`${id}-dica`} className="dica">Ex.: 45,90</p>}
    </div>
  );
}
```

No submit, guarde o erro em estado e foque o campo com `ref.current?.focus()` dentro de um `useEffect` que depende do erro. Com React Hook Form, use `setFocus` e `errors[campo].message`.

### Exclusão com Desfazer

```tsx
const [pendentes, setPendentes] = useState<Set<string>>(new Set());
const timers = useRef(new Map<string, number>());

function excluir(id: string) {
  setPendentes((p) => new Set(p).add(id));
  toast.mostrar({ texto: "Gasto excluído.", acao: "Desfazer", duracao: 6000,
    aoAgir: () => desfazer(id) });
  timers.current.set(id, window.setTimeout(() => confirmar(id), 6000));
}
function desfazer(id: string) {
  clearTimeout(timers.current.get(id)); timers.current.delete(id);
  setPendentes((p) => { const n = new Set(p); n.delete(id); return n; });
}
async function confirmar(id: string) {
  timers.current.delete(id);
  try { await api.delete(`/gastos/${id}`); remover(id); }
  catch { desfazer(id); toast.erro("Não deu para excluir. Confira a conexão e tente de novo."); }
}
// na lista: itens.filter((i) => !pendentes.has(i.id))
// useEffect de desmontagem e "pagehide": confirmar pendentes com fetch keepalive
```

### Toast

Um provider no topo da árvore renderiza sempre `<div role="status" aria-live="polite" className="toasts">`. Pausa o timer em `onMouseEnter`/`onFocus` e retoma em `onMouseLeave`/`onBlur`.

### Composição

Evite componente com muitas props booleanas (`<Botao primario grande perigo carregando />`). Prefira variantes explícitas (`variant="perigo"`) ou componentes compostos (`<Dialogo.Titulo>`, `<Dialogo.Acoes>`).

## Vue 3

### Erro inline

```vue
<script setup>
import { ref, nextTick } from "vue";
const valor = ref(""); const erro = ref(""); const inputValor = ref(null);
async function salvar() {
  const v = parseValor(valor.value);
  if (!(v > 0)) { erro.value = "Informe um valor maior que zero. Ex.: 45,90"; await nextTick(); inputValor.value.focus(); return; }
  erro.value = ""; /* ... */
}
</script>
<template>
  <label for="valor">Valor (R$)</label>
  <input id="valor" ref="inputValor" v-model="valor" inputmode="decimal"
         :aria-invalid="erro ? 'true' : undefined"
         :aria-describedby="erro ? 'valor-erro' : 'valor-dica'" @input="erro = ''">
  <p v-if="erro" id="valor-erro" class="form-err" role="alert">{{ erro }}</p>
  <p v-else id="valor-dica" class="dica">Ex.: 45,90</p>
</template>
```

### Exclusão com Desfazer

Mesmo fluxo do React: um `ref(new Set())` de pendentes, um `computed` que filtra a lista, `setTimeout` para confirmar e `onBeforeUnmount` mais `pagehide` para concluir pendentes.

### Toast

Um componente montado no `App.vue` com `<div role="status" aria-live="polite">` fixo, alimentado por um composable (`useToast`) ou store (Pinia).

## Angular

### Erro inline (Reactive Forms)

```html
<label for="valor">Valor (R$)</label>
<input id="valor" formControlName="valor" inputmode="decimal" #campoValor
       [attr.aria-invalid]="form.controls.valor.invalid && enviado ? 'true' : null"
       [attr.aria-describedby]="form.controls.valor.invalid && enviado ? 'valor-erro' : 'valor-dica'">
@if (form.controls.valor.invalid && enviado) {
  <p id="valor-erro" class="form-err" role="alert">Informe um valor maior que zero. Ex.: 45,90</p>
} @else {
  <p id="valor-dica" class="dica">Ex.: 45,90</p>
}
```

No submit, marque `enviado = true` e foque o primeiro controle inválido via `@ViewChild` ou `document.querySelector('[aria-invalid="true"]')`.

### Exclusão com Desfazer

Com Angular Material: `snackBar.open("Gasto excluído.", "Desfazer", { duration: 6000, politeness: "polite" })`. Use `onAction()` para desfazer e `afterDismissed()` (quando `dismissedByAction` for falso) para confirmar a exclusão no servidor.

## Com API em vez de armazenamento local

- Mostre carregando em ações acima de 400 ms; desabilite o botão durante o envio para evitar duplo clique.
- Mapeie erros do servidor para mensagens humanas: 400 com campo → erro no campo; 401 → "Sua sessão expirou. Entre de novo."; 409 → explique o conflito; 5xx ou rede → "Sem conexão com o servidor. Confira a internet e tente de novo."
- Nunca mostre código HTTP, stack trace ou nome de tabela para o usuário.
- Teste contra servidor de teste, mock ou banco em memória, nunca contra produção.
