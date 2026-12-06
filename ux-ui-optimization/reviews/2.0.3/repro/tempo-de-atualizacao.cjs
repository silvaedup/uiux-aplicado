const { chromium } = require("playwright");
const http = require("http"), fs = require("fs");
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(fs.readFileSync(process.argv[2])); }).listen(0, "127.0.0.1");
  await new Promise(r => srv.once("listening", r));
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const out = [];
  p.on("pageerror", e => out.push(`[pageerror] ${e.message}`)); p.on("console", m => m.type() !== "log" && out.push(`[${m.type()}] ${m.text()}`));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const SEED = [{ desc: "Aluguel", valor: 1500 }, { desc: "Mercado", valor: 45.9 }, { desc: "Farmácia", valor: 30 }];
  const list = () => p.locator("ul, ol, table, [role=list]").first().innerText().then(t => t.replace(/\s+/g, " "));
  const del = (d) => p.locator("li").filter({ hasText: d }).first().getByRole("button").last();
  const seed = async (s) => { await p.goto(url); await p.evaluate(s => { localStorage.clear(); localStorage.setItem("gastos", JSON.stringify(s)); }, s); await p.reload(); await p.waitForTimeout(300); };
  await seed(SEED); out.push("seed: " + await list());
  const t0 = Date.now(); await (await del("Aluguel")).click(); await (await del("Mercado")).click();
  for (const ms of [0, 50, 200, 1000, 3000]) { await p.waitForTimeout(ms ? ms : 0); out.push(`+${Date.now() - t0}ms: ${await list()}`); }
  out.push("storage: " + (await p.evaluate(() => localStorage.getItem("gastos"))).slice(0, 400));
  await seed(SEED); await (await del("Mercado")).click(); out.push("undo btns: " + await p.getByRole("button", { name: /desfazer/i }).count());
  await p.getByRole("button", { name: /desfazer/i }).first().click(); for (const ms of [0, 200, 1000]) { await p.waitForTimeout(ms); out.push(`undo +${ms}: ${await list()}`); }
  await seed([]); await p.getByLabel(/descri/i).first().fill("Notebook"); await p.getByLabel(/valor/i).first().fill("1.234,56");
  await p.getByRole("button", { name: /salvar/i }).first().click(); for (const ms of [0, 50, 300]) { await p.waitForTimeout(ms); out.push(`add +${ms}: ${await list()}`); }
  console.log(out.join("\n")); await b.close(); srv.close();
})();
