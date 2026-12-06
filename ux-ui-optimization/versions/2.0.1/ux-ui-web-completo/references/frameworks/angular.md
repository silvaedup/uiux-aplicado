# Angular

Use o que o projeto já tem: Reactive Forms, Angular Material/CDK (a11y, overlay, listbox), PrimeNG, signals.

## Erro de campo (Reactive Forms)
```html
<label for="valor">Valor (R$)</label>
<input id="valor" formControlName="valor" inputmode="decimal" #campoValor
       [attr.aria-invalid]="mostrarErro('valor') ? 'true' : null"
       [attr.aria-describedby]="mostrarErro('valor') ? 'valor-erro' : 'valor-dica'">
@if (mostrarErro('valor')) {
  <p id="valor-erro" class="form-err">{{ mensagem('valor') }}</p>
} @else {
  <p id="valor-dica" class="dica">Ex.: 45,90</p>
}
```
```ts
enviado = false;
mostrarErro(c: string) { const ctl = this.form.get(c)!; return ctl.invalid && (ctl.touched || this.enviado); }
salvar() {
  this.enviado = true;
  if (this.form.invalid) {
    this.form.markAllAsTouched();
    queueMicrotask(() => (this.el.nativeElement.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
    return;
  }
}
```
Validador de dinheiro: `ValidatorFn` que chama `parseMoney` e devolve `{ money: r.code }`; mapeie o código para a mensagem.

## Exclusão com desfazer
Angular Material: `snackBar.open("Gasto excluído.", "Desfazer", { duration: 6000, politeness: "polite" })`. Faça a exclusão lógica **antes** de abrir o aviso; `onAction()` → restaurar; `afterDismissed()` sem `dismissedByAction` → remoção definitiva (ou nada, se o servidor retém). Atenção: o `duration` do snackbar não pausa em hover/foco por padrão — use `deferred-delete.mjs` num service para que o prazo real e o visível sejam o mesmo, ou componha um snackbar com pausa.

## Acessibilidade com CDK
`cdkTrapFocus` em diálogos customizados (MatDialog já faz); `LiveAnnouncer` para mensagens de status; `FocusMonitor` para foco visível; `cdk/a11y` `ListKeyManager` para listas navegáveis por setas.

## Roteamento
Após `NavigationEnd`: defina o título (`TitleStrategy`) e mova o foco para o `h1`.

## Armadilhas
`[innerHTML]` com conteúdo não confiável (o sanitizador ajuda, mas `bypassSecurityTrust*` desliga); `trackBy`/`track` por índice em listas mutáveis; detecção de mudança disparada a cada tecla em listas grandes (use `OnPush`/signals).
