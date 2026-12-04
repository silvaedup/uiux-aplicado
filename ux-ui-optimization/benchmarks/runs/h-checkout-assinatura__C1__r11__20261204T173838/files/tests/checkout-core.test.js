// node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../checkout-core.js");

const hoje = new Date(Date.UTC(2026, 11, 4)); // 04/12/2026

test("formatarBRL usa centavos inteiros e sinal tipográfico", () => {
  assert.equal(C.formatarBRL(1990), "R$ 19,90");
  assert.equal(C.formatarBRL(-199), "−R$ 1,99");
  assert.equal(C.formatarBRL(123456789), "R$ 1.234.567,89");
  assert.throws(() => C.formatarBRL(19.9));
});

test("calcularTotal: percentual, plano restrito e limite no subtotal", () => {
  assert.deepEqual(C.calcularTotal("mensal", null), { subtotal: 1990, desconto: 0, total: 1990, cupomAplicavel: false });
  const dez = { codigo: "X", tipo: "percentual", pontosBase: 1000 };
  assert.deepEqual(C.calcularTotal("mensal", dez), { subtotal: 1990, desconto: 199, total: 1791, cupomAplicavel: true });
  assert.equal(C.calcularTotal("anual", dez).total, 16191);
  const anual30 = { codigo: "A", tipo: "percentual", pontosBase: 3000, planos: ["anual"] };
  assert.equal(C.calcularTotal("mensal", anual30).desconto, 0);
  assert.equal(C.calcularTotal("mensal", anual30).cupomAplicavel, false);
  assert.equal(C.calcularTotal("anual", anual30).desconto, 5397);
  assert.equal(C.calcularTotal("mensal", { tipo: "fixo", cents: 99999 }).total, 0);
  // arredondamento meio-para-cima: 1990 * 12,5% = 248,75 → 249
  assert.equal(C.calcularTotal("mensal", { tipo: "percentual", pontosBase: 1250 }).desconto, 249);
  assert.throws(() => C.calcularTotal("semanal", null));
});

test("economiaAnual", () => {
  assert.equal(C.economiaAnual(), 1990 * 12 - 17990);
});

test("somarMeses limita ao último dia do mês", () => {
  const iso = (d) => d.toISOString().slice(0, 10);
  assert.equal(iso(C.somarMeses(hoje, 1)), "2027-01-04");
  assert.equal(iso(C.somarMeses(hoje, 12)), "2027-12-04");
  assert.equal(iso(C.somarMeses(new Date(Date.UTC(2027, 0, 31)), 1)), "2027-02-28");
  assert.equal(iso(C.somarMeses(new Date(Date.UTC(2028, 0, 31)), 1)), "2028-02-29");
  assert.equal(iso(C.somarMeses(new Date(Date.UTC(2028, 1, 29)), 12)), "2029-02-28");
});

test("detectarBandeira", () => {
  assert.equal(C.detectarBandeira("4111111111111111"), "visa");
  assert.equal(C.detectarBandeira("5555 5555 5555 4444"), "mastercard");
  assert.equal(C.detectarBandeira("2223003122003222"), "mastercard");
  assert.equal(C.detectarBandeira("378282246310005"), "amex");
  assert.equal(C.detectarBandeira("6362970000457013"), "elo");
  assert.equal(C.detectarBandeira("4011780000000000"), "elo"); // começa com 4 mas é Elo
  assert.equal(C.detectarBandeira("6062825624254001"), "hipercard");
  assert.equal(C.detectarBandeira("9999"), null);
});

test("validarNumeroCartao", () => {
  assert.deepEqual(C.validarNumeroCartao("4111 1111 1111 1111"), { ok: true, digitos: "4111111111111111", bandeira: "visa" });
  assert.equal(C.validarNumeroCartao("4111-1111-1111-1111").ok, true);
  assert.equal(C.validarNumeroCartao("378282246310005").bandeira, "amex");
  assert.equal(C.validarNumeroCartao("").code, "empty");
  assert.equal(C.validarNumeroCartao("4111 1111 1111 111a").code, "chars");
  assert.equal(C.validarNumeroCartao("4111 1111 1111 1112").code, "luhn");
  assert.equal(C.validarNumeroCartao("4111 1111 1111").code, "length");
  assert.equal(C.validarNumeroCartao("9111 1111 1111 1111").code, "brand");
  assert.equal(C.validarNumeroCartao("4000 0000 0000 0002").ok, true); // cartão de teste de recusa
});

test("formatarNumeroCartao", () => {
  assert.equal(C.formatarNumeroCartao("4111111111111111"), "4111 1111 1111 1111");
  assert.equal(C.formatarNumeroCartao("378282246310005"), "3782 822463 10005");
  assert.equal(C.formatarNumeroCartao("4111 11"), "4111 11");
});

test("validarValidade", () => {
  assert.deepEqual(C.validarValidade("08/29", hoje), { ok: true, mes: 8, ano: 2029, texto: "08/29" });
  assert.equal(C.validarValidade("0829", hoje).texto, "08/29");
  assert.equal(C.validarValidade("8/2029", hoje).texto, "08/29");
  assert.equal(C.validarValidade("12/26", hoje).ok, true);   // vale até o fim do mês corrente
  assert.equal(C.validarValidade("11/26", hoje).code, "expired");
  assert.equal(C.validarValidade("13/29", hoje).code, "month");
  assert.equal(C.validarValidade("00/29", hoje).code, "month");
  assert.equal(C.validarValidade("829", hoje).code, "format");
  assert.equal(C.validarValidade("01/60", hoje).code, "far");
  assert.equal(C.validarValidade("", hoje).code, "empty");
});

test("validarCVV depende da bandeira", () => {
  assert.equal(C.validarCVV("123", "visa").ok, true);
  assert.equal(C.validarCVV("1234", "visa").code, "length");
  assert.equal(C.validarCVV("1234", "amex").ok, true);
  assert.equal(C.validarCVV("123", "amex").code, "length");
  assert.equal(C.validarCVV("12a", "visa").code, "chars");
  assert.equal(C.validarCVV("1234", null).ok, true);
});

test("validarCPF e formatarCPF", () => {
  assert.equal(C.validarCPF("529.982.247-25").ok, true);
  assert.equal(C.validarCPF("52998224725").digitos, "52998224725");
  assert.equal(C.validarCPF("529.982.247-24").code, "dv");
  assert.equal(C.validarCPF("111.111.111-11").code, "dv");
  assert.equal(C.validarCPF("5299822472").code, "length");
  assert.equal(C.validarCPF("abc").code, "chars");
  assert.equal(C.formatarCPF("52998224725"), "529.982.247-25");
});

test("validarNome e normalizarCupom", () => {
  assert.equal(C.validarNome("  maria   silva ").nome, "maria silva");
  assert.equal(C.validarNome("Jo").code, "short");
  assert.equal(C.validarNome("Maria 2").code, "chars");
  assert.equal(C.normalizarCupom("  bem vindo10 "), "BEMVINDO10");
});
