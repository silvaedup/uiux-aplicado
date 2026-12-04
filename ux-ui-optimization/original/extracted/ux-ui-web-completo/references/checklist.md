# Checklist de auditoria e padrões de correção

Sumário: 1. Heurísticas de Nielsen · 2. WCAG 2.2 AA · 3. Leis de UX · 4. Estados e microcopy · 5. Números e dinheiro · 6. Padrões de correção (HTML/JS) · 7. Como medir

Para React, Vue e Angular, veja `stacks.md`.

## 1. Heurísticas de Nielsen: o que procurar no código

Severidade (Nielsen): 0 não é problema · 1 cosmético · 2 menor · 3 grave · 4 catástrofe.

| # | Heurística | Sinais no código |
|---|---|---|
| 1 | Visibilidade do estado | Ação assíncrona sem carregando; botão de salvar que não desabilita; sem feedback após salvar |
| 2 | Linguagem do usuário | "HTTP 500", "null", "payload", nomes de coluna do banco expostos |
| 3 | Controle e liberdade | `confirm()` antes de cada exclusão; nenhum "Desfazer"; diálogo sem Esc; sem voltar |
| 4 | Consistência e padrões | Botões primários com estilos diferentes; mesma ação com nomes diferentes |
| 5 | Prevenção de erros | Input sem `type`/`inputmode`; formato ambíguo aceito sem normalizar; destrutiva ao lado da principal |
| 6 | Reconhecer em vez de lembrar | Campo só com placeholder; filtros que somem; exigir código decorado |
| 7 | Flexibilidade e eficiência | Sem atalho para ação frequente; sem valor padrão sensato |
| 8 | Estética e minimalismo | Informação repetida; muitos botões com o mesmo peso visual |
| 9 | Reconhecer e corrigir erros | Erro só em toast/alert; erro sem dizer qual campo nem como corrigir |
| 10 | Ajuda e documentação | Termo do domínio sem explicação contextual |

Complemento de Steve Krug ("Não me faça pensar"): se a pessoa precisa parar para entender o que um rótulo ou botão faz, é um problema, mesmo sem heurística óbvia.

## 2. WCAG 2.2 nível AA: critérios que mais falham

Conferido com a página oficial do W3C "What's New in WCAG 2.2". Nível entre parênteses.

- **1.3.1 Informação e relações (A):** rótulo ligado ao campo (`<label for>`), títulos em ordem, listas como listas.
- **1.4.1 Uso de cor (A):** cor não pode ser o único meio de transmitir informação.
- **1.4.3 Contraste mínimo (AA):** 4,5:1 texto normal; 3:1 texto grande (≥ 24 px, ou ≥ 18,66 px em negrito).
- **1.4.11 Contraste não textual (AA):** 3:1 para bordas de campo, ícones e indicadores de foco.
- **1.4.10 Refluxo (AA):** sem rolagem horizontal em 320 px de largura.
- **2.1.1 Teclado (A):** tudo operável por teclado.
- **2.2.1 Tempo ajustável (A):** aviso que some deve durar o suficiente e pausar ao passar o mouse ou focar.
- **2.4.3 Ordem do foco (A)** e **2.4.7 Foco visível (AA)**.
- **2.4.11 Foco não encoberto, mínimo (AA, novo):** barra fixa não pode esconder o elemento focado. Correção: `scroll-padding` no `html`.
- **2.5.7 Movimento de arrastar (AA, novo):** toda ação de arrastar tem alternativa por clique.
- **2.5.8 Tamanho do alvo, mínimo (AA, novo):** pelo menos 24×24 CSS px, ou espaçamento que evite sobreposição de um círculo de 24 px em volta de cada alvo. Ideal no celular: 44 px.
- **3.2.6 Ajuda consistente (A, novo):** ajuda no mesmo lugar em todas as telas.
- **3.3.1 Identificação de erro (A) / 3.3.3 Sugestão de erro (AA):** erro em texto, ligado ao campo, com exemplo do formato certo.
- **3.3.2 Rótulos ou instruções (A):** rótulo visível; placeholder não é rótulo.
- **3.3.7 Entrada redundante (A, novo):** não pedir de novo o que a pessoa já informou no mesmo fluxo.
- **3.3.8 Autenticação acessível, mínimo (AA, novo):** permitir colar senha e usar gerenciador de senhas; sem quebra-cabeça cognitivo.
- **4.1.2 Nome, função, valor (A):** controles personalizados com nome acessível e estado.
- **4.1.3 Mensagens de status (AA):** toast e resultado de busca com `role="status"` ou `aria-live`.

Notas: o 4.1.1 (Parsing) foi removido no WCAG 2.2. O 2.4.13 (Aparência do foco) é AAA: borda de foco com pelo menos 2 CSS px e contraste de 3:1. Não é obrigatório em AA, mas é uma boa meta.

## 3. Leis de UX úteis na prática

- **Fitts:** ações frequentes grandes e perto do polegar; destrutivas longe das principais.
- **Hick:** menos opções por tela; menus agrupados.
- **Jakob:** siga convenções que a pessoa já conhece de outros apps.
- **Tesler:** a complexidade inevitável fica no sistema (aceitar "1.500", "1500" e "1500,00").
- **Doherty:** resposta em menos de 400 ms ou indicador de progresso; atualização otimista quando for seguro.
- **Proximidade (Gestalt):** itens relacionados mais perto entre si do que dos outros grupos.
- **Miller (com cuidado):** agrupe em blocos; não use "7±2" como regra rígida de menu.

## 4. Estados e microcopy

Toda lista ou tela tem estados: vazio na primeira vez, vazio por filtro, carregando, erro, parcial e sucesso. Cada um precisa de texto e próxima ação.

Fórmula da mensagem de erro: **o que aconteceu + o que fazer**, sem culpar a pessoa e sem pedir desculpas em excesso.

- Ruim: "Valor inválido." → Bom: "Informe um valor maior que zero. Ex.: 45,90"
- Ruim: "Erro de rede." → Bom: "Sem conexão com o servidor. Confira a internet e tente de novo."
- Ruim: "Nada encontrado." → Bom: "Nenhum resultado com esses filtros. Tente outra palavra ou limpe os filtros."
- Ruim: "Nada." (lista vazia) → Bom: "Nenhum gasto ainda. Cadastre o primeiro acima."

Botões dizem o resultado exato ("Salvar gasto", não "OK"). A mesma ação mantém o mesmo nome em todo o fluxo. Use voz ativa e frases com inicial maiúscula só na primeira palavra.

## 5. Números e dinheiro

- `font-variant-numeric: tabular-nums` em colunas de valores.
- Valores alinhados à direita.
- Moeda com `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })`.
- Sinal de menos tipográfico (U+2212 "−") na exibição. Se o app lê de volta o que formata, o parser precisa aceitar "−".
- Positivo e negativo não dependem só de cor: use sinal, ícone ou texto.
- Campo de valor: `inputmode="decimal"` (não `type="number"`, que rejeita vírgula em alguns navegadores e altera o valor com a roda do mouse).
- Parser tolerante: aceite "1.234,56", "1234,56" e "1234.56".

```js
function parseValor(texto) {
  let s = String(texto).trim().replace(/\s|R\$/g, "").replace("−", "-");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
```

## 6. Padrões de correção (HTML/JS puro; adapte ao estilo do projeto)

### Rótulo visível

```html
<label for="valor">Valor (R$)</label>
<input id="valor" name="valor" inputmode="decimal" autocomplete="off" aria-describedby="valor-dica">
<p id="valor-dica" class="dica">Ex.: 45,90</p>
```

### Erro de formulário inline e acessível

```js
function clearFormError(form) {
  form.querySelector(".form-err")?.remove();
  form.querySelectorAll("[aria-invalid]").forEach((el) => {
    el.removeAttribute("aria-invalid"); el.removeAttribute("aria-errormessage");
  });
}
function showFormError(form, err) {
  clearFormError(form);
  const p = document.createElement("p");
  p.className = "form-err"; p.id = form.id + "-err"; p.setAttribute("role", "alert");
  p.textContent = err.message;
  (form.querySelector(".actions") || form.querySelector("[type=submit], button")).before(p);
  const field = err.field && form.elements[err.field];
  if (field) {
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-errormessage", p.id);
    field.focus();
    field.addEventListener("input", () => clearFormError(form), { once: true });
  }
}
```

A validação lança um erro com `field` (nome do input) para o handler saber onde marcar.

### Exclusão com "Desfazer" (exclusão adiada)

1. Esconda o item na hora e feche o diálogo, se houver.
2. Mostre o toast "Excluído. [Desfazer]" por cerca de 6 s. Se a ação veio de um menu ou de um botão que sumiu, mova o foco para "Desfazer".
3. Desfazer: mostre o item de novo; nada vai ao servidor ou ao armazenamento.
4. Toast fechado sem desfazer: aí sim remova (DELETE, `localStorage`, etc.).
5. `pagehide`: conclua a exclusão pendente (`fetch(url, { method: "DELETE", keepalive: true })`, ou grave no `localStorage`).
6. Antes de logout ou recarga de dados, conclua as exclusões pendentes.
7. Depois de re-renderizar a lista, esconda de novo os itens pendentes.

Mantenha confirmação explícita só para exclusão em massa ou em cascata.

### Toast acessível

- Contêiner fixo e sempre presente no DOM com `role="status"` e `aria-live="polite"`; erros podem usar `role="alert"`.
- Duração: cerca de 3,5 s informativo, 6 s com ação, 7 s erro. Pausa em `mouseenter`/`focusin` e retoma em `mouseleave`/`focusout`.
- Ao fechar com foco dentro dele, devolva o foco a um lugar lógico (título da tela ou elemento de origem).
- Botão de ação com pelo menos 24×24 px (ideal 44 px de altura no celular).

### Área de toque sem mudar o visual

```css
.icon-btn { position: relative; }
.icon-btn::after { content: ""; position: absolute; inset: -6px; }
```

Garanta que as áreas ampliadas de botões vizinhos não se sobreponham.

### Botão de ícone com nome acessível

```html
<button class="icon-btn" aria-label="Excluir gasto: Mercado">×</button>
```

### Foco visível e não encoberto

```css
:focus-visible { outline: 2px solid var(--focus, #1a5fd0); outline-offset: 2px; }
html { scroll-padding-bottom: calc(80px + env(safe-area-inset-bottom)); }
```

Use a altura real da barra fixa no `scroll-padding`.

### Campo inválido sem depender só de cor

```css
[aria-invalid="true"] { border-color: var(--danger); box-shadow: 0 0 0 1px var(--danger); }
.form-err::before { content: "⚠ "; }
```

### Movimento reduzido

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

## 7. Como medir (Playwright ou console)

```js
// tamanho do alvo
const r = el.getBoundingClientRect(); // considerar ::after: use elementFromPoint nas bordas ampliadas
document.elementFromPoint(r.left - 4, r.top + r.height / 2) === el;
// foco atual
document.activeElement;
```

Contraste (fórmula WCAG): L = 0,2126 R + 0,7152 G + 0,0722 B, com cada canal linearizado; razão = (L1 + 0,05) / (L2 + 0,05).

```js
function lum(hex) {
  const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
```
