// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMoney, formatMoney, sumCents } from "../assets/patterns/money.mjs";

const ok = (s, cents, o) => {
  const r = parseMoney(s, o);
  assert.deepEqual(r, { ok: true, cents }, `entrada ${JSON.stringify(s)} -> ${JSON.stringify(r)}`);
};
const err = (s, code, o) => {
  const r = parseMoney(s, o);
  assert.equal(r.ok, false, `entrada ${JSON.stringify(s)} deveria falhar, veio ${JSON.stringify(r)}`);
  assert.equal(r.code, code, `entrada ${JSON.stringify(s)}: código ${r.code}`);
  assert.ok(r.message && r.message.length > 10);
};

test("formatos válidos pt-BR", () => {
  ok("1.234,56", 123456);
  ok("1234,56", 123456);
  ok("1234.56", 123456);          // ponto + 2 dígitos não pode ser milhar
  ok("1.500", 150000);            // pt-BR: ponto + 3 dígitos é milhar
  ok("R$ 1.234,56", 123456);
  ok("R$ 1.234,56", 123456); // espaço não separável gerado pelo Intl
  ok("  45,9 ", 4590);
  ok("0,01", 1);
  ok(",5", 50);
  ok("1.234.567,89", 123456789);
});

test("ambíguos e inválidos são rejeitados com código e mensagem", () => {
  err("1,500", "decimals");       // 3 casas: 1,50 ou 1.500?
  err("12.34,56", "format");      // agrupamento inválido
  err("1.2.3", "format");
  err("1,2,3", "format");
  err("1e3", "chars");
  err("0xFF", "chars");
  err("NaN", "chars");
  err("Infinity", "chars");
  err("−1−2", "chars");
  err("abc", "chars");
  err("", "empty");
  err("   ", "empty");
  err(null, "empty");
  err(undefined, "empty");
  err(".", "format");
  err("1234.567", "format");      // ponto + 3 dígitos fora de grupo válido? "1234.567" não é grupo válido
});

test("zero e negativos dependem de opção explícita", () => {
  err("0", "zero");
  err("0,00", "zero");
  ok("0", 0, { allowZero: true });
  err("-10,50", "negative");
  ok("-10,50", -1050, { allowNegative: true });
  ok("−20,00", -2000, { allowNegative: true });   // sinal tipográfico U+2212
  ok("-R$ 3,00", -300, { allowNegative: true });
  const r = parseMoney("-0", { allowNegative: true, allowZero: true });
  assert.ok(Object.is(r.cents, 0), "não pode devolver -0");
});

test("limites", () => {
  ok("999.999.999,99", 99_999_999_999);
  err("1.000.000.000,00", "max");
  err("99999999999999999999", "max");
  ok("100,00", 10000, { maxCents: 10000 });
  err("100,01", "max", { maxCents: 10000 });
});

test("en-US", () => {
  ok("1,234.56", 123456, { locale: "en-US" });
  ok("1,500", 150000, { locale: "en-US" });
  err("1.500", "decimals", { locale: "en-US" });
  assert.throws(() => parseMoney("1", { locale: "xx" }), RangeError);
});

test("ida e volta: formatMoney -> parseMoney", () => {
  for (const c of [1, 99, 4590, 123456, 99_999_999_999]) {
    assert.deepEqual(parseMoney(formatMoney(c)), { ok: true, cents: c });
    assert.deepEqual(parseMoney(formatMoney(-c), { allowNegative: true }), { ok: true, cents: -c });
  }
  assert.ok(formatMoney(-2000).includes("−"));
  assert.throws(() => formatMoney(1.5), TypeError);
});

test("soma inteira sem erro de ponto flutuante", () => {
  assert.equal(sumCents([10, 20]), 30); // 0,10 + 0,20
  assert.equal(0.1 + 0.2 === 0.3, false); // documenta o motivo
  assert.throws(() => sumCents([Number.MAX_SAFE_INTEGER, 1]), RangeError);
});

test("propriedade: todo inteiro formatado volta igual (amostra determinística)", () => {
  let x = 12345;
  for (let i = 0; i < 2000; i++) {
    x = (x * 1103515245 + 12345) % 2147483648; // LCG determinístico
    const c = x % 99_999_999_999 + 1;
    assert.equal(parseMoney(formatMoney(c)).cents, c);
  }
});

// Revisão adversarial (2026-12-04): símbolo repetido/no fim e maxCents fora do inteiro seguro.
test("símbolo R$ só uma vez e antes do número", () => {
  for (const x of ["R$R$10", "10R$", "R$10R$", "--10", "-R$-10"]) assert.equal(parseMoney(x, { allowNegative: true }).ok, false, x);
  assert.deepEqual(parseMoney("R$ -10,50", { allowNegative: true }), { ok: true, cents: -1050 });
  assert.deepEqual(parseMoney("-R$ 10,50", { allowNegative: true }), { ok: true, cents: -1050 });
  assert.deepEqual(parseMoney("R$ 1.234,56"), { ok: true, cents: 123456 });
});
test("maxCents precisa ser inteiro seguro", () => {
  assert.throws(() => parseMoney("1", { maxCents: Infinity }), RangeError);
  assert.throws(() => parseMoney("1", { maxCents: NaN }), RangeError);
});

test("espaços internos e decimais incompletos nunca viram dinheiro", () => {
  for (const x of ["1 2", "1\t2", "1\n2", "1\u00a02", "1\u202f2", "1,", "1.", "1. 50", "R $10"]) {
    assert.equal(parseMoney(x).ok, false, x);
  }
  ok(" R$\u202f1.234,56 ", 123456);
  err("1,", "format");
  err("12.34", "format", {acceptOtherDecimal:false});
});
test("limite seguro exato, incluindo dígitos que arredondavam na formatação", () => {
  for (const c of [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, 9007199254740989, -1]) {
    assert.equal(parseMoney(formatMoney(c), {maxCents:Number.MAX_SAFE_INTEGER, allowNegative:true}).cents, c);
    assert.equal(parseMoney(formatMoney(c,{locale:"en-US"}), {locale:"en-US",maxCents:Number.MAX_SAFE_INTEGER,allowNegative:true}).cents,c);
  }
  err("90071992547409,92", "max", {maxCents:Number.MAX_SAFE_INTEGER});
  assert.throws(() => sumCents([1.5,-0.5]), TypeError);
  assert.throws(() => formatMoney(100,{currency:"JPY"}), RangeError);
});
