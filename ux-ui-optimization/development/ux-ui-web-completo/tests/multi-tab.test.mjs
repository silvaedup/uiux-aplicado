// Duas abas reais no Chromium (mesmo contexto: localStorage e Web Locks compartilhados) usando o app de referência.
// Prova consistência entre abas nos fluxos de exclusão, desfazer e cadastro simultâneos. Não prova ausência de
// toda corrida possível: a ordem exata entre processos não é controlável aqui.
// node --test tests/   (pula se Playwright não estiver disponível; SKILL_SKIP_BROWSER_REASON força o pulo)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require("playwright")); } catch { /* sem Playwright */ }
const skip = process.env.SKILL_SKIP_BROWSER_REASON || (!chromium && "playwright ausente");
const APP = fileURLToPath(new URL("../evals/functional/melhora-ux-geral/referencia/gastos.html", import.meta.url));
const SEED = [{ desc: "Aluguel", valor: 1500 }, { desc: "Mercado", valor: 45.9 }, { desc: "Farmácia", valor: 30 }];

async function setup() {
  const html = readFileSync(APP);
  const server = createServer((_, res) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(html); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
  const ctx = await browser.newContext();
  const errors = [];
  const url = `http://127.0.0.1:${server.address().port}/`;
  const a = await ctx.newPage(), b = await ctx.newPage();
  for (const p of [a, b]) p.on("pageerror", (e) => errors.push(String(e)));
  await a.goto(url);
  await a.evaluate((s) => { localStorage.clear(); localStorage.setItem("gastos", JSON.stringify(s)); }, SEED);
  await a.reload(); await b.goto(url);
  const close = async () => { await browser.close(); server.close(); };
  return { a, b, errors, close };
}
const list = (p) => p.locator("#lista").innerText();
const rows = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("gastos")));
const del = (p, d) => p.getByRole("button", { name: `Excluir gasto: ${d}` }).click();
async function add(p, d, v) {
  await p.getByLabel(/descri/i).fill(d); await p.getByLabel(/valor/i).fill(v);
  await p.getByRole("button", { name: /salvar/i }).click();
}
async function eventually(fn, ms = 3000) {
  const end = Date.now() + ms; let last;
  while (Date.now() < end) { try { return await fn(); } catch (e) { last = e; } await new Promise((r) => setTimeout(r, 50)); }
  throw last;
}

test("aba A exclui e desfaz enquanto aba B cadastra: nada se perde e as duas abas convergem", { skip }, async () => {
  const { a, b, errors, close } = await setup();
  try {
    await Promise.all([del(a, "Mercado"), add(b, "Padaria", "10,00")]);
    await a.getByRole("button", { name: /desfazer/i }).click();
    await eventually(async () => {
      const r = await rows(a);
      const ativos = r.filter((g) => g.deletedAt == null).map((g) => g.desc).sort();
      assert.deepEqual(ativos, ["Aluguel", "Farmácia", "Mercado", "Padaria"]);
      for (const p of [a, b]) for (const d of ["Aluguel", "Mercado", "Farmácia", "Padaria"]) assert.ok((await list(p)).includes(d), `${d} visível`);
    });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("duas abas excluem itens diferentes ao mesmo tempo: os dois ficam excluídos e nenhum outro", { skip }, async () => {
  const { a, b, errors, close } = await setup();
  try {
    await Promise.all([del(a, "Aluguel"), del(b, "Farmácia")]);
    await eventually(async () => {
      const r = await rows(a);
      assert.deepEqual(r.filter((g) => g.deletedAt != null).map((g) => g.desc).sort(), ["Aluguel", "Farmácia"]);
      assert.deepEqual(r.filter((g) => g.deletedAt == null).map((g) => g.desc), ["Mercado"]);
      for (const p of [a, b]) { const t = await list(p); assert.ok(t.includes("Mercado") && !t.includes("Aluguel") && !t.includes("Farmácia"), t); }
    });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("exclusões seguidas na mesma aba com o aviso focado: a segunda não se perde", { skip }, async () => {
  const { a, close } = await setup();
  try {
    await del(a, "Aluguel");
    await a.waitForTimeout(300);
    await del(a, "Mercado");
    await eventually(async () => {
      const r = await rows(a);
      assert.deepEqual(r.filter((g) => g.deletedAt != null).map((g) => g.desc).sort(), ["Aluguel", "Mercado"]);
      assert.equal((await list(a)).includes("Mercado"), false);
    });
  } finally { await close(); }
});
