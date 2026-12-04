// Fluxos no navegador. Requer Playwright e a página servida por HTTP:
//   python3 -m http.server 8765 &   then   node tests/e2e.cjs [http://localhost:8765/]
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const BASE = process.argv[2] || "http://localhost:8765/";
const OUT = process.env.OUT || "/tmp/checkout-shots";
require("fs").mkdirSync(OUT, { recursive: true });

async function nova(browser, w = 390, query = "") {
  const ctx = await browser.newContext({ viewport: { width: w, height: 860 }, locale: "pt-BR" });
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.goto(BASE + query);
  return { page, erros, ctx };
}
const foco = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
const total = (page) => page.locator("#r-total").innerText();

async function preencher(page, numero = "4111 1111 1111 1111") {
  await page.getByLabel("Número do cartão").fill(numero);
  await page.getByLabel("Nome impresso no cartão").fill("Maria Silva");
  await page.getByLabel("Validade").fill("0829");
  await page.getByLabel("Código de segurança").fill("123");
  await page.getByLabel("CPF do titular do cartão").fill("52998224725");
}

(async () => {
  const browser = await chromium.launch();
  const r = [];
  const caso = async (nome, fn) => {
    try { await fn(); r.push(["ok", nome]); } catch (e) { r.push(["FALHOU", nome + " — " + e.message.split("\n")[0]]); }
  };

  await caso("envio vazio: resumo de erros focado, 5 campos inválidos", async () => {
    const { page, erros } = await nova(browser);
    await page.screenshot({ path: `${OUT}/inicial-390.png`, fullPage: true });
    await page.getByRole("button", { name: /Assinar e pagar R\$\s19,90/ }).click();
    assert.equal(await foco(page), "resumo-erros");
    assert.equal(await page.locator("#resumo-erros li").count(), 5);
    assert.equal(await page.locator('[aria-invalid="true"]').count(), 5);
    await page.screenshot({ path: `${OUT}/erros-390.png`, fullPage: true });
    await page.locator("#resumo-erros a").nth(2).click();
    assert.equal(await foco(page), "validade");
    assert.deepEqual(erros, []);
  });

  await caso("um erro só: foco vai ao campo; blur formata; bandeira detectada", async () => {
    const { page } = await nova(browser);
    await preencher(page);
    await page.getByLabel("CPF do titular do cartão").fill("529.982.247-24");
    await page.getByLabel("Número do cartão").click();
    assert.match(await page.locator("#cpf-erro").innerText(), /não é válido/);
    assert.equal(await page.getByLabel("Validade").inputValue(), "08/29");
    assert.equal(await page.locator("#bandeira").innerText(), "Visa");
    await page.getByRole("button", { name: /Assinar/ }).click();
    assert.equal(await foco(page), "cpf");
    assert.equal(await page.locator("#resumo-erros").isHidden(), true);
  });

  await caso("cupom: inválido, BEMVINDO10, troca de plano, ANUAL30 inativo no mensal, remover", async () => {
    const { page } = await nova(browser);
    await page.getByRole("button", { name: "Tenho um cupom de desconto" }).click();
    assert.equal(await foco(page), "cupom");
    await page.getByLabel(/Cupom de desconto/).fill("nada");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await page.getByText("Não encontramos o cupom NADA").waitFor();
    assert.equal(await page.getByLabel(/Cupom de desconto/).getAttribute("aria-invalid"), "true");
    await page.getByLabel(/Cupom de desconto/).fill("bemvindo10");
    await page.keyboard.press("Enter");
    await page.locator("#cupom-aplicado").waitFor();
    assert.equal(await foco(page), "remover-cupom");
    assert.match(await total(page), /17,91/);
    assert.match(await page.locator("#btn-assinar").innerText(), /17,91/);
    await page.getByLabel(/Anual/).check();
    assert.match(await total(page), /161,91/);
    assert.match(await page.locator("#r-renovacao").innerText(), /primeira cobrança.*179,90 por ano/s);
    await page.screenshot({ path: `${OUT}/cupom-anual-390.png`, fullPage: true });
    await page.getByRole("button", { name: "Remover cupom" }).click();
    assert.equal(await foco(page), "abrir-cupom");
    assert.match(await total(page), /179,90/);
    await page.getByRole("button", { name: "Tenho um cupom de desconto" }).click();
    await page.getByLabel(/Cupom de desconto/).fill("ANUAL30");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await page.locator("#cupom-aplicado").waitFor();
    assert.match(await total(page), /125,93/);
    await page.getByLabel(/Mensal/).check();
    assert.match(await total(page), /19,90/);
    assert.match(await page.locator("#cupom-descricao").innerText(), /Vale só para o plano anual/);
    assert.equal(await page.locator("#r-linha-desconto").isHidden(), true);
  });

  await caso("cupom digitado e não aplicado bloqueia o envio", async () => {
    const { page } = await nova(browser);
    await preencher(page);
    await page.getByRole("button", { name: "Tenho um cupom de desconto" }).click();
    await page.getByLabel(/Cupom de desconto/).fill("BEMVINDO10");
    await page.getByRole("button", { name: /Assinar/ }).click();
    assert.equal(await foco(page), "cupom");
    assert.match(await page.locator("#cupom-erro").innerText(), /Aplicar/);
  });

  await caso("recusa: alerta, dados preservados, botão volta", async () => {
    const { page } = await nova(browser);
    await preencher(page, "4000 0000 0000 0002");
    await page.getByRole("button", { name: /Assinar/ }).click();
    assert.equal(await page.locator("#btn-assinar").getAttribute("aria-disabled"), "true");
    assert.equal(await page.getByLabel("Número do cartão").isDisabled(), true);
    await page.locator("#erro-pagamento").waitFor({ state: "visible" });
    assert.match(await page.locator("#erro-pagamento").innerText(), /recusado.*Nada foi cobrado/s);
    assert.equal(await page.getByLabel("Número do cartão").inputValue(), "4000 0000 0000 0002");
    assert.equal(await foco(page), "btn-assinar");
    assert.match(await page.locator("#btn-assinar").innerText(), /Assinar e pagar/);
    await page.screenshot({ path: `${OUT}/recusa-390.png`, fullPage: true });
  });

  await caso("sucesso com duplo clique: uma assinatura, confirmação focada", async () => {
    const { page, erros } = await nova(browser, 1280);
    await page.evaluate(() => { window.__envios = 0; const o = crypto.randomUUID.bind(crypto); crypto.randomUUID = () => { if (new Error().stack.includes("app.js")) window.__envios++; return o(); }; });
    await preencher(page);
    await page.getByLabel(/Anual/).check();
    await page.screenshot({ path: `${OUT}/preenchido-1280.png`, fullPage: true });
    const btn = page.getByRole("button", { name: /Assinar/ });
    await btn.dblclick();
    await page.keyboard.press("Enter");
    await page.locator("#confirmacao").waitFor();
    assert.equal(await foco(page), "conf-titulo");
    assert.match(await page.locator("#c-cartao").innerText(), /Visa final 1111/);
    assert.match(await page.locator("#c-valor").innerText(), /179,90/);
    assert.match(await page.locator("#c-proxima").innerText(), /\d{2}\/\d{2}\/\d{4}/);
    // 1 chave de idempotência + 1 token = 2 chamadas a randomUUID por envio
    assert.equal(await page.evaluate(() => window.__envios), 2);
    await page.screenshot({ path: `${OUT}/sucesso-1280.png`, fullPage: true });
    assert.deepEqual(erros, []);
  });

  await caso("sem rede: cupom e pagamento mostram erro com o que fazer", async () => {
    const { page } = await nova(browser, 390, "?simular=rede");
    await page.getByRole("button", { name: "Tenho um cupom de desconto" }).click();
    await page.getByLabel(/Cupom de desconto/).fill("BEMVINDO10");
    await page.getByRole("button", { name: "Aplicar" }).click();
    await page.getByText(/Não conseguimos verificar o cupom/).waitFor();
    await page.getByLabel(/Cupom de desconto/).fill("");
    await preencher(page);
    await page.getByRole("button", { name: /Assinar/ }).click();
    await page.locator("#erro-pagamento").waitFor({ state: "visible" });
    assert.match(await page.locator("#erro-pagamento").innerText(), /não será cobrado duas vezes/);
  });

  await caso("320 px sem rolagem horizontal", async () => {
    const { page } = await nova(browser, 320);
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(sobra <= 0, "overflow de " + sobra + "px");
    await page.screenshot({ path: `${OUT}/inicial-320.png`, fullPage: true });
  });

  await browser.close();
  for (const [s, n] of r) console.log(s.padEnd(7), n);
  process.exitCode = r.some(([s]) => s !== "ok") ? 1 : 0;
})();
