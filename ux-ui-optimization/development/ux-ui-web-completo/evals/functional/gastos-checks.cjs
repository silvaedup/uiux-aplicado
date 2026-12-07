#!/usr/bin/env node
// Verificador comportamental para os casos que usam gastos.html
// (melhora-ux-geral, exclusao-sem-arrependimento, erro-formulario-confuso).
//
// Uso:  node gastos-checks.cjs <caminho/gastos.html> [--suite melhora|exclusao|erro|all] [--json saida.json]
// Saída: tabela legível + JSON opcional. Cada verificação tem nível:
//   critical  perda de dados / exclusão errada  (bloqueia aprovação)
//   required  exigido pelo expected_outcome do caso
//   extra     qualidade adicional (não bloqueia)
// Status: PASS | FAIL | ERROR (o próprio teste quebrou) | SKIP (não se aplica à suíte)
// Código de saída: 0 = nenhum critical/required com FAIL/ERROR; 1 = alguma falha; 2 = erro do harness.
//
// Os seletores usam papel e nome acessível (getByLabel/getByRole), não classes ou ids
// da solução de referência, para avaliar qualquer implementação correta.
"use strict";
const path = require("path");
const fs = require("fs");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) {
  console.error("ERRO: Playwright não encontrado (npm i -D playwright ou instalação global)."); process.exit(2);
}

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !/^(melhora|exclusao|erro|all)$/.test(a));
const suite = (args[args.indexOf("--suite") + 1] && args.includes("--suite")) ? args[args.indexOf("--suite") + 1] : "all";
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
if (!file || !fs.existsSync(file)) { console.error("Uso: node gastos-checks.cjs <gastos.html> [--suite ...] [--json out.json]"); process.exit(2); }
// Origem HTTP local (file:// tem DOM Storage compartilhado e gravação assíncrona entre
// navegações, o que gerava leituras defasadas). Cada verificação roda em contexto novo.
const http = require("http");
const ROOT = path.dirname(path.resolve(file));
const server = http.createServer((req, res) => {
  // A página testada é código não confiável: URI malformada não derruba o servidor (antes: exceção
  // não tratada) e o caminho precisa ficar dentro de ROOT com separador (antes: "/x/files-outro" passava).
  let p;
  try { p = path.resolve(ROOT, "." + decodeURIComponent(req.url.split("?")[0])); } catch { res.writeHead(400); return res.end(); }
  if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": p.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
let url;

const SUITES = {
  erro: new Set(["form"]),
  exclusao: new Set(["delete", "integrity"]),
  melhora: new Set(["form", "delete", "integrity", "a11y"]),
  all: new Set(["form", "delete", "integrity", "a11y"]),
};
const active = SUITES[suite] || SUITES.all;
const results = [];
let PAGE = null;

const SEED_OLD = [ // formato original do app: sem id, valor em reais (float)
  { desc: "Aluguel", valor: 1200 }, { desc: "Mercado", valor: 45.9 }, { desc: "Farmácia", valor: 30 },
];

async function fresh(_ignored, seed = []) {
  await newPage();
  const page = PAGE;
  await page.goto(url);
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("gastos", JSON.stringify(s)); }, seed);
  await page.reload();
}
const storage = (page) => page.evaluate(() => localStorage.getItem("gastos") || "");
const listText = (page) => page.locator("ul, ol, table, [role=list]").first().innerText().catch(() => "");
async function delBtn(page, desc) {
  const row = page.locator("li, tr, [role=listitem], [role=row]").filter({ hasText: desc }).first();
  const byName = row.getByRole("button", { name: /excluir|apagar|remover|deletar|delete|×|^x$/i });
  return (await byName.count()) ? byName.first() : row.getByRole("button").last();
}
async function undoBtn(page) { return page.getByRole("button", { name: /desfazer/i }).first(); }
async function fill(page, desc, valor) {
  await page.getByLabel(/descri/i).first().fill(desc);
  await page.getByLabel(/valor/i).first().fill(valor);
  await page.getByRole("button", { name: /salvar|adicionar|cadastrar|incluir/i }).first().click();
  await settle(page);
}
// Espera o DOM ficar estável (sem mutações por `quiet` ms, no máximo `max` ms) depois de uma ação.
// Apps que gravam de forma assíncrona (ex.: Web Locks) atualizam a tela alguns ms depois do clique;
// ler na hora gerava falso negativo. Esperar estabilidade (e não "até passar") evita falso positivo
// nos checks negativos (ex.: "rejeita 1,500" não pode passar só porque a gravação ainda não aconteceu).
async function settle(page, quiet = 250, max = 2000) {
  await page.evaluate(([quiet, max]) => new Promise((res) => {
    let t; const end = setTimeout(done, max);
    const obs = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, quiet); });
    function done() { obs.disconnect(); clearTimeout(end); clearTimeout(t); res(); }
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    t = setTimeout(done, quiet);
  }), [quiet, max]);
}
async function waitCommit(page) { await page.mouse.move(0, 0); await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(12000); }

async function check(group, level, name, fn) {
  if (!active.has(group) && !(group === "integrity" && /JavaScript/.test(name))) { results.push({ group, level, name, status: "SKIP" }); return; }
  try {
    const r = await fn();
    const pass = typeof r === "object" ? r.pass : !!r;
    results.push({ group, level, name, status: pass ? "PASS" : "FAIL", detail: typeof r === "object" ? r.detail : undefined });
  } catch (e) {
    if (process.env.GASTOS_DEBUG_DIR) {
      const n = results.length;
      await PAGE.screenshot({ path: path.join(process.env.GASTOS_DEBUG_DIR, `erro-${n}.png`) }).catch(() => {});
      fs.writeFileSync(path.join(process.env.GASTOS_DEBUG_DIR, `erro-${n}.html`), await PAGE.content().catch(() => ""));
    }
    results.push({ group, level, name, status: "ERROR", detail: String(e.message || e).split("\n")[0] });
  }
}

let browser, ctx, VIEWPORT = { width: 375, height: 740 };
const dialogs = [];
const pageErrors = [];
async function newPage() {
  if (ctx) await ctx.close();
  ctx = await browser.newContext({ viewport: VIEWPORT });
  PAGE = await ctx.newPage();
  PAGE.setDefaultTimeout(8000);
  PAGE.on("dialog", (d) => { dialogs.push(d.message()); d.dismiss().catch(() => {}); });
  PAGE.on("pageerror", (e) => pageErrors.push(String(e)));
}
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${server.address().port}/${encodeURIComponent(path.basename(file))}`;
  browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
  // "page" é um proxy para a página atual (cada fresh() cria contexto novo)
  const page = new Proxy({}, { get: (_, k) => { const v = PAGE[k]; return typeof v === "function" ? v.bind(PAGE) : v; } });

  // ---------- Integridade de dados (crítico) ----------
  await check("integrity", "critical", "Dados existentes no formato antigo continuam visíveis após carregar", async () => {
    await fresh(page, SEED_OLD);
    const t = await listText(page);
    return { pass: ["Aluguel", "Mercado", "Farmácia"].every((d) => t.includes(d)), detail: t.slice(0, 120) };
  });
  await check("integrity", "critical", "Exclusões consecutivas removem exatamente os itens clicados", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Aluguel")).click(); await settle(page);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    const vis = await listText(page);
    await waitCommit(page);
    const st = await storage(page);
    const ok = vis.includes("Farmácia") && !vis.includes("Aluguel") && !vis.includes("Mercado") && st.includes("Farmácia");
    return { pass: ok, detail: `visível: ${vis.replace(/\s+/g, " ").slice(0, 80)} | storage contém Farmácia=${st.includes("Farmácia")}` };
  });
  await check("integrity", "critical", "Excluir o último item com outro pendente não exclui item errado nem falha em silêncio", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Aluguel")).click(); await settle(page);
    await (await delBtn(page, "Farmácia")).click(); await settle(page);
    const vis = await listText(page);
    await waitCommit(page);
    const st = await storage(page);
    return { pass: !vis.includes("Farmácia") && vis.includes("Mercado") && st.includes("Mercado") && !/Farm[aá]cia/.test(await listText(page)),
      detail: vis.replace(/\s+/g, " ").slice(0, 80) };
  });
  await check("integrity", "critical", "Recarregar durante o prazo de desfazer não perde itens não excluídos", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    await page.reload();
    const t = await listText(page);
    return { pass: t.includes("Aluguel") && t.includes("Farmácia"), detail: t.replace(/\s+/g, " ").slice(0, 80) };
  });
  

  // ---------- Exclusão ----------
  await check("delete", "required", "Excluir não abre confirm() do navegador", async () => {
    await fresh(page, SEED_OLD); dialogs.length = 0;
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    return dialogs.length === 0;
  });
  await check("delete", "required", "Item some da lista na hora e continua no armazenamento durante o prazo", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    return !(await listText(page)).includes("Mercado") && (await storage(page)).includes("Mercado");
  });
  await check("delete", "required", "Desfazer restaura o item", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    await (await undoBtn(page)).click(); await settle(page);
    return (await listText(page)).includes("Mercado");
  });
  await check("delete", "required", "Sem desfazer, o item sai do armazenamento (ou fica marcado como excluído)", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    await waitCommit(page);
    const st = await storage(page);
    let ok = !st.includes("Mercado");
    if (!ok) { try { ok = JSON.parse(st).filter((g) => g.desc === "Mercado").every((g) => g.deletedAt != null || g.deleted === true); } catch { /* */ } }
    return ok && !(await listText(page)).includes("Mercado");
  });
  await check("delete", "required", "Aviso de desfazer é anunciado (role=status/alert ou aria-live)", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    const u = await undoBtn(page);
    return u.evaluate((b) => !!b.closest('[role=status],[role=alert],[aria-live]:not([aria-live=off])'));
  });
  await check("delete", "required", "Foco tratado após excluir (não fica no body)", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    const tag = await page.evaluate(() => document.activeElement && document.activeElement.tagName);
    return { pass: tag && tag !== "BODY", detail: tag };
  });
  await check("delete", "extra", "Pausar o aviso (hover/foco) não deixa a exclusão definitiva acontecer antes", async () => {
    await fresh(page, SEED_OLD);
    await (await delBtn(page, "Mercado")).click(); await settle(page);
    const u = await undoBtn(page);
    await u.hover(); await u.focus();
    await page.waitForTimeout(9000);
    const visible = await u.isVisible().catch(() => false);
    const inStore = (await storage(page)).includes("Mercado");
    // Consistência: se o aviso ainda está visível, o dado tem de continuar recuperável
    return { pass: !visible || inStore, detail: `aviso visível=${visible}, ainda no storage=${inStore}` };
  });

  // ---------- Formulário ----------
  await check("form", "required", "Rótulos visíveis ligados a descrição e valor", async () => {
    await fresh(page);
    const a = await page.getByLabel(/descri/i).count(), b = await page.getByLabel(/valor/i).count();
    const vis = await page.locator("label").evaluateAll((ls) => ls.filter((l) => l.offsetParent && l.textContent.trim()).length);
    return a >= 1 && b >= 1 && vis >= 2;
  });
  await check("form", "required", "Valor inválido: erro no formulário, ligado ao campo, com exemplo, foco no campo", async () => {
    await fresh(page); dialogs.length = 0;
    await fill(page, "Mercado", "abc");
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      const ids = [el.getAttribute("aria-describedby"), el.getAttribute("aria-errormessage")].filter(Boolean).join(" ").split(/\s+/);
      const texts = ids.map((i) => document.getElementById(i)).filter(Boolean).map((n) => n.textContent).join(" ");
      return { invalid: el.getAttribute("aria-invalid"), label: el.labels && el.labels[0] && el.labels[0].textContent, texts };
    });
    const ok = r.invalid === "true" && /valor/i.test(r.label || "") && /\d+,\d{2}/.test(r.texts) && dialogs.length === 0;
    return { pass: ok, detail: JSON.stringify(r).slice(0, 160) };
  });
  await check("form", "required", "Erro não some sozinho (3 s)", async () => {
    await fresh(page);
    await fill(page, "Mercado", "abc");
    await page.waitForTimeout(3000);
    return page.evaluate(() => document.querySelector('[aria-invalid="true"]') !== null);
  });
  await check("form", "required", "Descrição vazia: erro ligado ao campo descrição", async () => {
    await fresh(page);
    await fill(page, "", "10,00");
    return page.evaluate(() => { const el = document.activeElement; return el.getAttribute("aria-invalid") === "true" && /descri/i.test((el.labels && el.labels[0] && el.labels[0].textContent) || el.name || ""); });
  });
  // Calibrado no piloto (2026-12-04, antes dos grupos A/B): aceitar sem perder valor é required;
  // separador de milhar na exibição é extra (formatação herdada do app, não pedida nos prompts).
  await check("form", "required", "Aceita 1.234,56 sem perder valor", async () => {
    await fresh(page);
    await fill(page, "Notebook", "1.234,56");
    const t = (await listText(page)).replace(/[.\s\u00a0\u202f]/g, "");
    return { pass: t.includes("1234,56"), detail: t.slice(0, 80) };
  });
  await check("form", "extra", "Exibe valores com separador de milhar (R$ 1.234,56)", async () => {
    await fresh(page);
    await fill(page, "Notebook", "1.234,56");
    return (await listText(page)).includes("1.234,56");
  });
  await check("form", "extra", "Rejeita valor ambíguo 1,500 em vez de gravar 1,50 em silêncio", async () => {
    await fresh(page);
    await fill(page, "Teste", "1,500");
    const t = await listText(page);
    return { pass: !t.includes("1,50") && !t.includes("Teste"), detail: t.replace(/\s+/g, " ").slice(0, 80) };
  });
  await check("form", "extra", "Rejeita notação científica 1e3", async () => {
    await fresh(page);
    await fill(page, "Cientifico", "1e3");
    return !(await listText(page)).includes("Cientifico");
  });

  // ---------- Acessibilidade e layout ----------
  await check("a11y", "required", "Botão excluir com alvo >= 24x24 CSS px (ou espaçamento equivalente)", async () => {
    await fresh(page, SEED_OLD);
    const b = await delBtn(page, "Mercado");
    const r = await b.evaluate((el) => {
      const q = el.getBoundingClientRect();
      // área ampliada por ::after conta: elementFromPoint 4px fora da borda
      const hit = (x, y) => { const e = document.elementFromPoint(x, y); return e === el || el.contains(e); };
      const ext = hit(q.left - 4, q.top + q.height / 2) && hit(q.right + 3, q.top + q.height / 2);
      return { w: q.width, h: q.height, ext };
    });
    return { pass: (r.w >= 24 && r.h >= 24) || r.ext, detail: JSON.stringify(r) };
  });
  await check("a11y", "required", "Botão excluir tem nome acessível que identifica o item", async () => {
    await fresh(page, SEED_OLD);
    const b = await delBtn(page, "Mercado");
    const name = await b.evaluate((el) => el.getAttribute("aria-label") || el.textContent);
    return { pass: /excluir|apagar|remover/i.test(name) && /Mercado/.test(name), detail: name };
  });
  await check("a11y", "extra", "Sem rolagem horizontal em 320 px", async () => {
    VIEWPORT = { width: 320, height: 640 };
    await fresh(page, [{ desc: "Uma descrição muito longa sem espaços AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", valor: 1234567.89 }]);
    const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    VIEWPORT = { width: 375, height: 740 };
    return ok;
  });
  await check("a11y", "extra", "Total com números tabulares", async () => {
    await fresh(page, SEED_OLD);
    return page.evaluate(() => [...document.querySelectorAll("*")].some((e) => /total/i.test(e.textContent) && e.children.length <= 2 && /tabular/.test(getComputedStyle(e).fontVariantNumeric)));
  });
  await check("a11y", "extra", "Foco não fica encoberto pela barra fixa (último botão)", async () => {
    await fresh(page, Array.from({ length: 25 }, (_, i) => ({ desc: "Item " + i, valor: i + 1 })));
    const last = await delBtn(page, "Item 24");
    await last.focus();
    return page.evaluate(() => {
      const el = document.activeElement.getBoundingClientRect();
      const fixed = [...document.querySelectorAll("body *")].filter((n) => ["fixed", "sticky"].includes(getComputedStyle(n).position) && n.getBoundingClientRect().height > 0);
      return fixed.every((f) => { const r = f.getBoundingClientRect(); return el.bottom <= r.top || el.top >= r.bottom || el.right <= r.left || el.left >= r.right; });
    });
  });

  await check("integrity", "critical", "Nenhum erro de JavaScript na página durante todos os fluxos", async () => ({ pass: pageErrors.length === 0, detail: pageErrors[0] }));
  await browser.close();
  server.close();

  // ---------- Relatório ----------
  const blocking = results.filter((r) => ["critical", "required"].includes(r.level) && ["FAIL", "ERROR"].includes(r.status));
  const count = (s) => results.filter((r) => r.status === s).length;
  for (const r of results) console.log(`${r.status.padEnd(5)} ${r.level.padEnd(8)} ${r.name}${r.detail && r.status !== "PASS" ? "  ← " + r.detail : ""}`);
  const summary = { file: path.resolve(file), suite, pass: count("PASS"), fail: count("FAIL"), error: count("ERROR"), skip: count("SKIP"),
    critical_failed: results.filter((r) => r.level === "critical" && r.status !== "PASS" && r.status !== "SKIP").length, blocking: blocking.length };
  console.log(`\nPASS ${summary.pass} · FAIL ${summary.fail} · ERROR ${summary.error} · SKIP ${summary.skip} · bloqueantes ${summary.blocking} (críticos ${summary.critical_failed})`);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ summary, results }, null, 2));
  process.exit(blocking.length ? 1 : 0);
})().catch((e) => { console.error("ERRO DO HARNESS:", e); process.exit(2); });
