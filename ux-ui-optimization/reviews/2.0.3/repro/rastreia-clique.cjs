const { chromium } = require("playwright");
const http = require("http"), fs = require("fs");
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(fs.readFileSync(process.argv[2])); }).listen(0, "127.0.0.1");
  await new Promise(r => srv.once("listening", r));
  const b = await chromium.launch(); const p = await b.newPage(); const out = [];
  p.on("console", m => out.push(`[${m.type()}] ${m.text()}`)); p.on("pageerror", e => out.push(`[pageerror] ${e.message}`));
  await p.addInitScript(() => {
    for (const ev of ["pointerdown","mousedown","mouseup","click"]) window.addEventListener(ev, e => console.log(ev, e.target.tagName, e.target.getAttribute && e.target.getAttribute("aria-label")), true);
    document.addEventListener("click", e => console.log("click on", e.target.tagName, e.target.textContent, e.target.closest("li")?.innerText?.replace(/\s+/g," ")), true);
    const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { console.log("setItem", k, v.slice(0, 200)); return set.call(this, k, v); };
    if (navigator.locks) { const req = navigator.locks.request.bind(navigator.locks); navigator.locks.request = (...a) => { console.log("lock request", a[0]); return req(...a); }; }
  });
  const url = `http://127.0.0.1:${srv.address().port}/`;
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem("gastos", JSON.stringify([{ desc: "Aluguel", valor: 1500 }, { desc: "Mercado", valor: 45.9 }, { desc: "Farmácia", valor: 30 }])); }); await p.reload(); await p.waitForTimeout(400);
  out.length = 0;
  const del = d => p.locator("li").filter({ hasText: d }).first().getByRole("button").last();
  await (await del("Aluguel")).click(); await p.waitForTimeout(500); out.push("---- segundo clique");
  let t=Date.now(); out.push("eval rtt " + (await p.evaluate(() => 1), Date.now()-t));
  t=Date.now(); try { await (await del("Mercado")).click({timeout: 5000}); out.push("click returned after " + (Date.now()-t)); } catch (e) { out.push("click error: " + e.message.split("\n").slice(0,6).join(" | ")); }
  await p.waitForTimeout(1500);
  console.log(out.join("\n")); await b.close(); srv.close();
})();
