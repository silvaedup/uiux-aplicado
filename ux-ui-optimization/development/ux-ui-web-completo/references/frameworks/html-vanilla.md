# HTML, CSS e JavaScript sem framework

Exemplo completo e testado: `evals/functional/melhora-ux-geral/referencia/gastos.html` (erro inline, exclusão com desfazer por id, toast acessível, alvos, foco). Padrões sem dependência em `assets/patterns/` (`money.mjs`, `deferred-delete.mjs`) — copie para o projeto ou importe como módulo (`<script type="module">`).

## Erro de formulário reutilizável
```js
function limparErro(form) {
  form.querySelector(".form-err")?.remove();
  form.querySelectorAll("[aria-invalid]").forEach((el) => { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-errormessage"); });
}
function mostrarErro(form, campo, mensagem) {
  limparErro(form);
  const el = form.elements[campo];
  const p = Object.assign(document.createElement("p"), { className: "form-err", id: `${campo}-erro`, textContent: mensagem });
  p.setAttribute("role", "alert");
  el.after(p);
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-errormessage", p.id);
  el.focus();
  el.addEventListener("input", () => limparErro(form), { once: true });
}
```
Use `novalidate` no `<form>` quando o app faz a própria validação (mensagens nativas não são personalizáveis nem consistentes).

## Renderização segura
- `textContent` para dados; `innerHTML` só com conteúdo controlado. Template literal com dado do usuário em `innerHTML` é XSS (o app original de gastos fazia isso com `g.desc`).
- `onclick="apagar(${i})"` em string acopla o DOM ao índice; use `addEventListener` com o `id` do item.

## Estado e armazenamento
- `localStorage` é síncrono, limitado (~5 MB), por origem e sem transação: trate `JSON.parse` com `try/catch`, migre formatos antigos sem apagar dados e versione a chave quando o esquema mudar.
- Itens com `id` estável (`crypto.randomUUID()`), valores em centavos.

## CSS essencial
```css
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
html { scroll-padding-bottom: calc(var(--altura-barra-fixa) + 16px); }
.icon-btn { position: relative; min-width: 24px; min-height: 24px; }
.icon-btn::after { content: ""; position: absolute; inset: -8px; } /* sem sobrepor vizinhos */
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
```

## Service worker
Se existe cache versionado, suba a versão ao mudar HTML/CSS/JS, senão a pessoa continua vendo a versão antiga.
