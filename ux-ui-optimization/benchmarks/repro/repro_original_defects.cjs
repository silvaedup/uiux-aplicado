// Reproduz defeitos da solução de referência original (evals/melhora-ux-geral/referencia/gastos.html).
// Uso: node repro_original_defects.cjs /abs/path/gastos.html
const { chromium } = require("playwright");
(async () => {

const url = "file://" + process.argv[2];
const b = await chromium.launch();
const pg = await b.newPage();
const out = {};
await pg.goto(url);
// 1) Exclusões consecutivas: A pendente, depois clicar em B
await pg.evaluate(() => localStorage.setItem("gastos", JSON.stringify([
  { desc: "A", valor: 1 }, { desc: "B", valor: 2 }, { desc: "C", valor: 3 }])));
await pg.reload();
await pg.click('button[aria-label="Excluir gasto: A"]');
await pg.click('button[aria-label="Excluir gasto: B"]');
out.consecutivas_visivel_apos_clicar_B = (await pg.innerText("#lista")).split("\n").filter(Boolean);
await pg.evaluate(() => { document.getElementById("titulo").focus(); });
await pg.mouse.move(0, 0);
await pg.waitForTimeout(7000);
out.consecutivas_storage_final = JSON.parse(await pg.evaluate(() => localStorage.getItem("gastos"))).map(g => g.desc);
// 2) A pendente, depois clicar em C (último índice)
await pg.evaluate(() => localStorage.setItem("gastos", JSON.stringify([
  { desc: "A", valor: 1 }, { desc: "B", valor: 2 }, { desc: "C", valor: 3 }])));
await pg.reload();
await pg.click('button[aria-label="Excluir gasto: A"]');
let err = null; pg.once("pageerror", e => err = String(e));
await pg.click('button[aria-label="Excluir gasto: C"]');
out.ultimo_visivel_apos_clicar_C = (await pg.innerText("#lista")).split("\n").filter(Boolean);
out.ultimo_pageerror = err;
// 3) parseValor
out.parseValor = await pg.evaluate(() => Object.fromEntries(
  ["1.234,56","1234.56","1.500","1,500","R$ 1.234,56","0","-10,50","","   ","1e3","0xFF","12.34,56","NaN","Infinity","−1−2","1.2.3"]
  .map(s => [JSON.stringify(s), String(parseValor(s))])));
// 4) Pausa do toast: pausar() chamado duas vezes (mouseenter + focusin) desconta o tempo duas vezes
await pg.evaluate(() => localStorage.setItem("gastos", JSON.stringify([{ desc: "A", valor: 1 }])));
await pg.reload();
await pg.click('button[aria-label="Excluir gasto: A"]'); // foco vai ao Desfazer => focusin => pausar
await pg.waitForTimeout(2000);
await pg.hover("#toast button"); // mouseenter => pausar de novo
out.toastRestante_apos_2s_e_hover = await pg.evaluate(() => toastRestante);
await b.close();
console.log(JSON.stringify(out, null, 2));
})().catch(e => { console.error(e); process.exit(2); });
