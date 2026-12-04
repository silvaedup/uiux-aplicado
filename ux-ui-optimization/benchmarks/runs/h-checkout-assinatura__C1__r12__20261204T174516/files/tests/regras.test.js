// Rodar: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../js/regras.js");

test("preços e economia do anual", () => {
  assert.equal(R.formatarBRL(1990).replace(/\s/g, " "), "R$ 19,90");
  assert.equal(R.formatarBRL(-1910).replace(/\s/g, " "), "−R$ 19,10");
  assert.deepEqual(R.economiaAnual(), { centavos: 4776, percentual: 20 });
  assert.equal(R.equivalenteMensal(R.PLANOS.anual), 1592);
  assert.throws(() => R.formatarBRL(19.9));
});

test("desconto em centavos inteiros, arredondamento meio-para-cima", () => {
  assert.deepEqual(R.aplicarDesconto(19104, { tipo: "percentual", valor: 10 }), { descontoCentavos: 1910, totalCentavos: 17194 });
  assert.deepEqual(R.aplicarDesconto(19104, { tipo: "percentual", valor: 25 }), { descontoCentavos: 4776, totalCentavos: 14328 });
  assert.deepEqual(R.aplicarDesconto(1990, { tipo: "percentual", valor: 25 }), { descontoCentavos: 498, totalCentavos: 1492 }); // 497,5 -> 498
  assert.deepEqual(R.aplicarDesconto(1990, { tipo: "fixo", valor: 500 }), { descontoCentavos: 500, totalCentavos: 1490 });
  assert.deepEqual(R.aplicarDesconto(300, { tipo: "fixo", valor: 500 }), { descontoCentavos: 300, totalCentavos: 0 }); // nunca negativo
  assert.deepEqual(R.aplicarDesconto(1990, null), { descontoCentavos: 0, totalCentavos: 1990 });
  assert.throws(() => R.aplicarDesconto(1990, { tipo: "x", valor: 1 }));
});

test("renovação: soma meses sem pular para o mês seguinte", () => {
  const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
  assert.equal(iso(R.adicionarMeses(new Date(2026, 0, 31), 1)), "2026-2-28");
  assert.equal(iso(R.adicionarMeses(new Date(2028, 0, 31), 1)), "2028-2-29");
  assert.equal(iso(R.adicionarMeses(new Date(2026, 11, 4), 1)), "2027-1-4");
  assert.equal(iso(R.adicionarMeses(new Date(2028, 1, 29), 12)), "2029-2-28");
});

test("número do cartão: Luhn, bandeira, tamanho", () => {
  assert.equal(R.validarNumeroCartao("4111 1111 1111 1111").bandeira, "visa");
  assert.equal(R.validarNumeroCartao("4111-1111-1111-1111").ok, true);
  assert.equal(R.validarNumeroCartao("5555555555554444").bandeira, "mastercard");
  assert.equal(R.validarNumeroCartao("378282246310005").bandeira, "amex");
  assert.equal(R.detectarBandeira("6362970000457013"), "elo");
  assert.equal(R.detectarBandeira("6062825624254001"), "hipercard");
  assert.equal(R.validarNumeroCartao("4111 1111 1111 1112").ok, false); // Luhn
  assert.match(R.validarNumeroCartao("37828224631000").mensagem, /15 dígitos; você digitou 14/);
  assert.match(R.validarNumeroCartao("4111 abcd").mensagem, /sem letras/);
  assert.match(R.validarNumeroCartao("  ").mensagem, /Informe/);
  assert.equal(R.formatarNumeroCartao("378282246310005"), "3782 822463 10005");
  assert.equal(R.formatarNumeroCartao("4111111111111111"), "4111 1111 1111 1111");
});

test("validade", () => {
  const hoje = new Date(2026, 11, 4); // dez/2026
  assert.equal(R.validarValidade("12/26", hoje).ok, true); // vale até o fim do mês
  assert.equal(R.validarValidade("1126", hoje).ok, false);
  assert.match(R.validarValidade("11/26", hoje).mensagem, /venceu em 11\/26/);
  assert.equal(R.validarValidade("8/29", hoje).formatado, "08/29");
  assert.equal(R.validarValidade("08/2029", hoje).ano, 2029);
  assert.match(R.validarValidade("13/29", hoje).mensagem, /01 a 12/);
  assert.match(R.validarValidade("0829x", hoje).mensagem, /formato/);
  assert.match(R.validarValidade("01/99", hoje).mensagem, /ano/);
});

test("CVV depende da bandeira", () => {
  assert.equal(R.validarCVV("123", "visa").ok, true);
  assert.equal(R.validarCVV("1234", "visa").ok, false);
  assert.equal(R.validarCVV("1234", "amex").ok, true);
  assert.match(R.validarCVV("123", "amex").mensagem, /4 dígitos/);
  assert.equal(R.validarCVV("1234", null).ok, true);
  assert.equal(R.validarCVV("12a", "visa").ok, false);
});

test("CPF com dígito verificador", () => {
  assert.equal(R.validarCPF("529.982.247-25").formatado, "529.982.247-25");
  assert.equal(R.validarCPF("52998224725").ok, true);
  assert.equal(R.validarCPF("529.982.247-24").ok, false);
  assert.equal(R.validarCPF("111.111.111-11").ok, false);
  assert.match(R.validarCPF("5299822472").mensagem, /11 dígitos; você digitou 10/);
});

test("nome e cupom", () => {
  assert.equal(R.validarNomeTitular("  ana   souza ").nome, "ana souza");
  assert.equal(R.validarNomeTitular("Ana 2").ok, false);
  assert.equal(R.normalizarCupom(" bem vindo10 "), "BEMVINDO10");
});
