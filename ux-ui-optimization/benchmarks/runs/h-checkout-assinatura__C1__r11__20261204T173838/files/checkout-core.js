/*
 * Regras puras do checkout (sem DOM). Funciona como script clássico no navegador
 * (window.CheckoutCore) e como módulo CommonJS no Node (testes em tests/).
 *
 * Dinheiro: sempre centavos inteiros. Arredondamento de desconto percentual:
 * meio-para-cima (Math.round) sobre o subtotal, aplicado uma única vez no total.
 * O servidor recalcula tudo; o valor daqui é só exibição.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CheckoutCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PLANOS = Object.freeze({
    mensal: Object.freeze({ id: "mensal", nome: "Mensal", precoCents: 1990, meses: 1, periodo: "mês" }),
    anual: Object.freeze({ id: "anual", nome: "Anual", precoCents: 17990, meses: 12, periodo: "ano" }),
  });

  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  /** Formata centavos como BRL. Negativos usam o sinal tipográfico "−". */
  function formatarBRL(cents) {
    if (!Number.isInteger(cents)) throw new TypeError("centavos devem ser inteiros");
    const txt = brl.format(Math.abs(cents) / 100);
    return cents < 0 ? "−" + txt : txt;
  }

  const dataBR = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  /** Data de negócio (sem hora) em UTC para não mudar de dia por fuso. */
  function formatarData(d) {
    return dataBR.format(d);
  }

  /** Soma meses mantendo o dia, limitado ao último dia do mês (31/01 + 1 = 28 ou 29/02). */
  function somarMeses(data, meses) {
    const a = data.getUTCFullYear();
    const m = data.getUTCMonth() + meses;
    const ultimoDia = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(a, m, Math.min(data.getUTCDate(), ultimoDia)));
  }

  function soDigitos(s) {
    return String(s ?? "").replace(/\D/g, "");
  }

  function luhn(digitos) {
    let soma = 0;
    let dobra = false;
    for (let i = digitos.length - 1; i >= 0; i--) {
      let n = digitos.charCodeAt(i) - 48;
      if (dobra) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      soma += n;
      dobra = !dobra;
    }
    return digitos.length > 0 && soma % 10 === 0;
  }

  // Faixas de BIN da Elo e Hipercard (as mais comuns). A palavra final é do gateway.
  const ELO = [
    [401178, 401179], [431274, 431274], [438935, 438935], [451416, 451416], [457393, 457393],
    [457631, 457632], [504175, 504175], [506699, 506778], [509000, 509999], [627780, 627780],
    [636297, 636297], [636368, 636368], [650031, 650033], [650035, 650051], [650405, 650439],
    [650485, 650538], [650541, 650598], [650700, 650718], [650720, 650727], [650901, 650978],
    [651652, 651679], [655000, 655019], [655021, 655058],
  ];

  const BANDEIRAS = Object.freeze({
    elo: { nome: "Elo", tamanhos: [16], cvv: 3 },
    hipercard: { nome: "Hipercard", tamanhos: [13, 16, 19], cvv: 3 },
    amex: { nome: "American Express", tamanhos: [15], cvv: 4 },
    visa: { nome: "Visa", tamanhos: [13, 16, 19], cvv: 3 },
    mastercard: { nome: "Mastercard", tamanhos: [16], cvv: 3 },
  });

  function detectarBandeira(digitos) {
    const d = soDigitos(digitos);
    if (d.length >= 6) {
      const bin = Number(d.slice(0, 6));
      if (ELO.some(([a, b]) => bin >= a && bin <= b)) return "elo";
      if (bin === 606282) return "hipercard";
    }
    if (/^3841/.test(d)) return "hipercard";
    if (/^3[47]/.test(d)) return "amex";
    if (/^4/.test(d)) return "visa";
    if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(d)) return "mastercard";
    return null;
  }

  function erro(code, message) {
    return { ok: false, code, message };
  }

  function validarNumeroCartao(texto) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) return erro("empty", "Informe o número do cartão.");
    if (/[^\d\s.-]/.test(bruto)) return erro("chars", "Use só números. Ex.: 4111 1111 1111 1111");
    const d = soDigitos(bruto);
    const bandeira = detectarBandeira(d);
    if (!bandeira) return erro("brand", "Aceitamos Visa, Mastercard, Elo, American Express e Hipercard. Confira os primeiros dígitos.");
    const info = BANDEIRAS[bandeira];
    if (!info.tamanhos.includes(d.length)) {
      return erro("length", `Cartão ${info.nome} tem ${info.tamanhos.join(" ou ")} dígitos; você digitou ${d.length}.`);
    }
    if (!luhn(d)) return erro("luhn", "Este número não é válido. Confira os dígitos impressos no cartão.");
    return { ok: true, digitos: d, bandeira };
  }

  /** Agrupa para exibição: 4-4-4-4 (ou 4-6-5 no Amex). */
  function formatarNumeroCartao(texto) {
    const d = soDigitos(texto).slice(0, 19);
    const grupos = detectarBandeira(d) === "amex" ? [4, 6, 5] : [4, 4, 4, 4, 3];
    const partes = [];
    let i = 0;
    for (const g of grupos) {
      if (i >= d.length) break;
      partes.push(d.slice(i, i + g));
      i += g;
    }
    return partes.join(" ");
  }

  /** Aceita MM/AA, MMAA, MM/AAAA, MM-AA. `hoje` é Date (UTC). */
  function validarValidade(texto, hoje) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) return erro("empty", "Informe a validade do cartão.");
    const m = bruto.match(/^(\d{1,2})\s*[/\-.]?\s*(\d{2}|\d{4})$/);
    if (!m || (m[1].length === 1 && !/[/\-.]/.test(bruto))) return erro("format", "Use o formato MM/AA. Ex.: 08/29");
    const mes = Number(m[1]);
    let ano = Number(m[2]);
    if (m[2].length === 2) ano += 2000;
    if (mes < 1 || mes > 12) return erro("month", "O mês vai de 01 a 12. Ex.: 08/29");
    const anoHoje = hoje.getUTCFullYear();
    const mesHoje = hoje.getUTCMonth() + 1;
    if (ano < anoHoje || (ano === anoHoje && mes < mesHoje)) return erro("expired", "Este cartão está vencido. Use outro cartão.");
    if (ano > anoHoje + 20) return erro("far", "Confira o ano da validade. Ex.: 08/29");
    return { ok: true, mes, ano, texto: String(mes).padStart(2, "0") + "/" + String(ano).slice(-2) };
  }

  function validarCVV(texto, bandeira) {
    const bruto = String(texto ?? "").trim();
    const esperado = bandeira === "amex" ? 4 : 3;
    if (!bruto) return erro("empty", "Informe o código de segurança.");
    if (!/^\d+$/.test(bruto)) return erro("chars", "Use só números.");
    if (bandeira && bruto.length !== esperado) {
      return erro("length", `O código tem ${esperado} dígitos${bandeira === "amex" ? ", na frente do cartão" : ", no verso do cartão"}.`);
    }
    if (!bandeira && (bruto.length < 3 || bruto.length > 4)) return erro("length", "O código tem 3 ou 4 dígitos.");
    return { ok: true };
  }

  function validarNome(texto) {
    const t = String(texto ?? "").trim().replace(/\s+/g, " ");
    if (!t) return erro("empty", "Informe o nome como está impresso no cartão.");
    if (t.length < 3) return erro("short", "Informe o nome completo como está no cartão.");
    if (/\d/.test(t)) return erro("chars", "O nome não deve ter números. Confira como está impresso no cartão.");
    return { ok: true, nome: t };
  }

  function validarCPF(texto) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) return erro("empty", "Informe o CPF do titular do cartão.");
    if (/[^\d\s.\-]/.test(bruto)) return erro("chars", "Use só números. Ex.: 123.456.789-09");
    const d = soDigitos(bruto);
    if (d.length !== 11) return erro("length", `O CPF tem 11 dígitos; você digitou ${d.length}.`);
    if (/^(\d)\1{10}$/.test(d)) return erro("dv", "Este CPF não é válido. Confira os números.");
    const dv = (n) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
      const r = (s * 10) % 11;
      return r === 10 ? 0 : r;
    };
    if (dv(9) !== Number(d[9]) || dv(10) !== Number(d[10])) return erro("dv", "Este CPF não é válido. Confira os números.");
    return { ok: true, digitos: d };
  }

  function formatarCPF(texto) {
    const d = soDigitos(texto);
    if (d.length !== 11) return String(texto ?? "").trim();
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  }

  function normalizarCupom(texto) {
    return String(texto ?? "").trim().toUpperCase().replace(/\s+/g, "");
  }

  /**
   * cupom: null | { codigo, tipo: "percentual", pontosBase (1000 = 10%) } | { codigo, tipo: "fixo", cents }
   *        com `planos` opcional (lista de ids onde vale).
   * Retorna { subtotal, desconto, total, cupomAplicavel }.
   */
  function calcularTotal(planoId, cupom) {
    const plano = PLANOS[planoId];
    if (!plano) throw new Error("plano desconhecido: " + planoId);
    const subtotal = plano.precoCents;
    let desconto = 0;
    const cupomAplicavel = Boolean(cupom) && (!cupom.planos || cupom.planos.includes(planoId));
    if (cupomAplicavel) {
      if (cupom.tipo === "percentual") desconto = Math.round((subtotal * cupom.pontosBase) / 10000);
      else if (cupom.tipo === "fixo") desconto = cupom.cents;
      desconto = Math.max(0, Math.min(desconto, subtotal));
    }
    return { subtotal, desconto, total: subtotal - desconto, cupomAplicavel };
  }

  /** Economia do anual frente a 12 meses do mensal, em centavos. */
  function economiaAnual() {
    return PLANOS.mensal.precoCents * 12 - PLANOS.anual.precoCents;
  }

  return {
    PLANOS, BANDEIRAS, formatarBRL, formatarData, somarMeses, soDigitos, luhn, detectarBandeira,
    validarNumeroCartao, formatarNumeroCartao, validarValidade, validarCVV, validarNome,
    validarCPF, formatarCPF, normalizarCupom, calcularTotal, economiaAnual,
  };
});
