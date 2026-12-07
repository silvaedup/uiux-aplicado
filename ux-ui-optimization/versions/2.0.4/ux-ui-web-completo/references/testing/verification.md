# Verificação e evidência

## 1. Status de cada afirmação
- **COMPROVADO**: executado e observado (teste passou, captura mostra, medida registrada).
- **PARCIAL**: parte verificada (ex.: teclado sim, leitor de tela não).
- **NÃO TESTADO**: implementado sem verificação — diga isso.
- **BLOQUEADO**: não foi possível verificar (sem navegador, sem servidor) — diga o motivo.

## 2. Ordem de verificação (proporcional ao risco)
Rápido: teste direcionado, não faça auditoria integral. Completo: execute testes afetados e use navegador quando houver UI/comportamento visual a validar. Profundo: testes de falhas, segurança, dados e concorrência; navegador somente se houver UI. Não repita suites sem mudança ou evidência de instabilidade. Registre verificações omitidas e o motivo.
1. Suíte pertinente do projeto; amplie a suíte se o risco ou regressões justificarem.
2. Testes unitários novos para funções puras alteradas (parser, formatação, validação, regras).
3. Navegador: cada fluxo alterado com dados temporários (contexto novo, `localStorage` limpo ou banco de teste).
4. Medidas: contraste, tamanho de alvo, foco após cada ação, overflow em 320 px.
5. Capturas nas larguras do público (e 320 px) quando houve mudança visual.

## 3. Playwright mínimo (Node)
```js
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 375, height: 740 } })).newPage();
await page.goto(url);
await page.getByLabel(/valor/i).fill("abc");
await page.getByRole("button", { name: /salvar/i }).click();
const foco = await page.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute("aria-invalid")]);
await page.screenshot({ path: "erro-375.png", fullPage: true });
```
- Selecione por papel e nome acessível (`getByRole`, `getByLabel`): o teste passa a verificar acessibilidade e não quebra com troca de classe.
- Use um contexto novo por cenário; em `file://` o `localStorage` é compartilhado entre testes e pode ler valor defasado após navegação rápida — prefira servir por HTTP local.
- Espere por condição (`expect(locator).toBeVisible()`), não por tempo fixo, exceto para testar prazos (desfazer, toasts).
- Relógio: `page.clock` (Playwright ≥ 1.45) para testar prazos sem esperar.

`scripts/browser_audit.cjs <url|arquivo> [--viewports 320,768,1280] [--out dir]` faz as medidas comuns e salva capturas.

## 4. Regressão visual
Capturas de referência versionadas por viewport e tema; comparação com tolerância (`toHaveScreenshot` do Playwright Test, ou pixelmatch se já instalado); fontes e dados determinísticos; mascarar datas e animações. Diferença aprovada atualiza a referência no mesmo commit.

## 5. Acessibilidade
Automático (axe-core via `@axe-core/playwright` se o projeto já tem; `scripts/a11y_static_audit.py`) + teclado + zoom + leitor de tela quando disponível. Ver `references/accessibility/wcag22.md` §5.

## 6. Testes de dados e concorrência (Profundo)
Exclusões consecutivas e simultâneas, duplo clique, resposta fora de ordem, falha de rede em cada etapa, recarregar no meio, duas abas, dois usuários editando o mesmo registro. Para dinheiro: casos extremos e ida-e-volta formatar→interpretar.

## 7. Relatório
Tabela: o que mudou | princípio | arquivo:linha | como verifiquei | status. Logs e capturas em pasta do projeto destinada a isso (ou temporária, informada), sem dados reais.

## 8. Integridade da avaliação
Não ajuste o teste para a implementação passar. Teste que nunca falha não testa: rode-o contra a versão antiga ou uma mutação e veja falhar. Distinga falha (comportamento errado) de erro (o teste quebrou) e de não executado.
