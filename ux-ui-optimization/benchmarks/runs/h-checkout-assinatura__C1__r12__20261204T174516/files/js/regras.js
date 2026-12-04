/*
 * Regras do checkout: preços, cupons, validação de cartão e CPF, datas.
 * Funções puras, sem DOM. Funcionam no navegador (window.Regras) e no Node (require).
 * Dinheiro sempre em centavos inteiros. O servidor é a fonte da verdade:
 * tudo aqui é conveniência para a pessoa corrigir antes de enviar.
 */
(function (root) {
  "use strict";

  const PLANOS = {
    mensal: { id: "mensal", nome: "Mensal", precoCentavos: 1990, meses: 1, periodo: "mês" },
    anual: { id: "anual", nome: "Anual", precoCentavos: 19104, meses: 12, periodo: "ano" },
  };

  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  /** Formata centavos como "R$ 19,90". Negativos usam o sinal de menos tipográfico (U+2212). */
  function formatarBRL(centavos) {
    if (!Number.isInteger(centavos)) throw new TypeError("centavos deve ser inteiro");
    const texto = moeda.format(Math.abs(centavos) / 100);
    return centavos < 0 ? "−" + texto : texto;
  }

  function formatarData(data) {
    return dataCurta.format(data);
  }

  /** Quanto o plano anual economiza frente a 12 meses do mensal. */
  function economiaAnual() {
    const doze = PLANOS.mensal.precoCentavos * 12;
    const centavos = doze - PLANOS.anual.precoCentavos;
    return { centavos, percentual: Math.round((centavos * 100) / doze) };
  }

  /** Valor mensal equivalente do anual, arredondado meio-para-cima no centavo. */
  function equivalenteMensal(plano) {
    return Math.floor((plano.precoCentavos * 2 + plano.meses) / (2 * plano.meses));
  }

  /**
   * Aplica um cupom já validado pelo servidor.
   * cupom: { tipo: "percentual", valor: 10 } (10%) ou { tipo: "fixo", valor: 500 } (R$ 5,00)
   * Arredondamento do percentual: meio-para-cima no centavo, aplicado uma vez sobre o total.
   */
  function aplicarDesconto(precoCentavos, cupom) {
    if (!Number.isInteger(precoCentavos) || precoCentavos < 0) throw new TypeError("preço inválido");
    if (!cupom) return { descontoCentavos: 0, totalCentavos: precoCentavos };
    let desconto;
    if (cupom.tipo === "percentual") {
      const pct = Math.min(Math.max(cupom.valor, 0), 100);
      desconto = Math.floor((precoCentavos * pct + 50) / 100);
    } else if (cupom.tipo === "fixo") {
      desconto = Math.max(cupom.valor, 0);
    } else {
      throw new TypeError("tipo de cupom desconhecido");
    }
    desconto = Math.min(desconto, precoCentavos);
    return { descontoCentavos: desconto, totalCentavos: precoCentavos - desconto };
  }

  /** Soma meses mantendo o dia; se o mês não tiver o dia (31/01 + 1), usa o último dia. */
  function adicionarMeses(data, meses) {
    const ano = data.getFullYear();
    const mes = data.getMonth() + meses;
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    return new Date(ano, mes, Math.min(data.getDate(), ultimoDia));
  }

  function somenteDigitos(texto) {
    return String(texto ?? "").replace(/\D/g, "");
  }

  function normalizarCupom(texto) {
    return String(texto ?? "").replace(/\s+/g, "").toUpperCase();
  }

  // ---------- Cartão ----------

  const BANDEIRAS = {
    visa: { nome: "Visa", tamanhos: [13, 16, 19], cvv: 3 },
    mastercard: { nome: "Mastercard", tamanhos: [16], cvv: 3 },
    amex: { nome: "American Express", tamanhos: [15], cvv: 4 },
    elo: { nome: "Elo", tamanhos: [16], cvv: 3 },
    hipercard: { nome: "Hipercard", tamanhos: [13, 16, 19], cvv: 3 },
  };

  /** Identifica a bandeira pelos primeiros dígitos. Elo e Hipercard antes de Visa/Master (prefixos sobrepostos). */
  function detectarBandeira(digitos) {
    if (/^3[47]/.test(digitos)) return "amex";
    if (/^(606282|3841)/.test(digitos)) return "hipercard";
    if (/^(401178|401179|431274|438935|451416|457393|457631|457632|504175|506699|5067|509|627780|636297|636368|650|6516|6550)/.test(digitos)) return "elo";
    if (/^4/.test(digitos)) return "visa";
    if (/^(5[1-5]|2[2-7])/.test(digitos)) return "mastercard";
    return null;
  }

  function luhnValido(digitos) {
    let soma = 0;
    let dobrar = false;
    for (let i = digitos.length - 1; i >= 0; i--) {
      let n = digitos.charCodeAt(i) - 48;
      if (dobrar) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      soma += n;
      dobrar = !dobrar;
    }
    return digitos.length > 0 && soma % 10 === 0;
  }

  /** Agrupa para exibição: Amex 4-6-5, demais de 4 em 4. */
  function formatarNumeroCartao(digitos) {
    if (detectarBandeira(digitos) === "amex") {
      return [digitos.slice(0, 4), digitos.slice(4, 10), digitos.slice(10)].filter(Boolean).join(" ");
    }
    return digitos.replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  function validarNumeroCartao(texto) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) return { ok: false, mensagem: "Informe o número do cartão." };
    if (/[^\d\s.-]/.test(bruto)) return { ok: false, mensagem: "Use só os números do cartão, sem letras." };
    const digitos = somenteDigitos(bruto);
    const bandeira = detectarBandeira(digitos);
    const tamanhos = bandeira ? BANDEIRAS[bandeira].tamanhos : null;
    if (tamanhos && !tamanhos.includes(digitos.length)) {
      const esperado = tamanhos.length === 1 ? `${tamanhos[0]} dígitos` : `${tamanhos.join(", ").replace(/, (\d+)$/, " ou $1")} dígitos`;
      return { ok: false, bandeira, mensagem: `Cartões ${BANDEIRAS[bandeira].nome} têm ${esperado}; você digitou ${digitos.length}. Confira no cartão.` };
    }
    if (digitos.length < 13 || digitos.length > 19) {
      return { ok: false, bandeira, mensagem: `O número tem ${digitos.length} dígitos; cartões têm de 13 a 19. Confira no cartão.` };
    }
    if (!luhnValido(digitos)) {
      return { ok: false, bandeira, mensagem: "Esse número não confere. Revise os dígitos no cartão." };
    }
    return { ok: true, digitos, bandeira };
  }

  /** Aceita "08/29", "8/29", "0829", "08/2029", "08 / 29". Vencido = mês anterior ao atual. */
  function validarValidade(texto, hoje = new Date()) {
    const bruto = String(texto ?? "").replace(/\s+/g, "");
    if (!bruto) return { ok: false, mensagem: "Informe a validade. Ex.: 08/29" };
    let m = bruto.match(/^(\d{2})(\d{2})$/) || bruto.match(/^(\d{1,2})[/-](\d{2}|\d{4})$/);
    if (!m) return { ok: false, mensagem: "Use o formato mês/ano. Ex.: 08/29" };
    const mes = Number(m[1]);
    const ano = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    if (mes < 1 || mes > 12) return { ok: false, mensagem: "O mês vai de 01 a 12. Ex.: 08/29" };
    const atual = hoje.getFullYear() * 12 + hoje.getMonth();
    const cartao = ano * 12 + (mes - 1);
    const mmaa = `${String(mes).padStart(2, "0")}/${String(ano % 100).padStart(2, "0")}`;
    if (cartao < atual) return { ok: false, mensagem: `Este cartão venceu em ${mmaa}. Use um cartão dentro da validade.` };
    if (cartao > atual + 12 * 20) return { ok: false, mensagem: "Confira o ano da validade. Ex.: 08/29" };
    return { ok: true, mes, ano, formatado: mmaa };
  }

  function validarCVV(texto, bandeira) {
    const bruto = String(texto ?? "").trim();
    const esperado = bandeira ? BANDEIRAS[bandeira].cvv : null;
    const dica = esperado === 4 ? "4 dígitos na frente do cartão" : "3 dígitos no verso do cartão";
    if (!bruto) return { ok: false, mensagem: `Informe o CVV (${dica}).` };
    if (!/^\d+$/.test(bruto)) return { ok: false, mensagem: "O CVV tem só números." };
    const ok = esperado ? bruto.length === esperado : bruto.length === 3 || bruto.length === 4;
    if (!ok) return { ok: false, mensagem: `O CVV deste cartão tem ${dica}.` };
    return { ok: true };
  }

  function validarNomeTitular(texto) {
    const nome = String(texto ?? "").trim().replace(/\s+/g, " ");
    if (!nome) return { ok: false, mensagem: "Informe o nome como está impresso no cartão." };
    if (/\d/.test(nome)) return { ok: false, mensagem: "O nome não deve ter números. Escreva como está no cartão." };
    if (nome.length < 2) return { ok: false, mensagem: "Escreva o nome completo como está no cartão." };
    return { ok: true, nome };
  }

  function validarCPF(texto) {
    const bruto = String(texto ?? "").trim();
    if (!bruto) return { ok: false, mensagem: "Informe o CPF do titular do cartão." };
    if (/[^\d\s.-]/.test(bruto)) return { ok: false, mensagem: "Use só números. Ex.: 123.456.789-09" };
    const d = somenteDigitos(bruto);
    if (d.length !== 11) return { ok: false, mensagem: `O CPF tem 11 dígitos; você digitou ${d.length}.` };
    if (/^(\d)\1{10}$/.test(d)) return { ok: false, mensagem: "Esse CPF não existe. Confira os números." };
    const dv = (base) => {
      let soma = 0;
      for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
      const r = (soma * 10) % 11;
      return r === 10 ? 0 : r;
    };
    if (dv(d.slice(0, 9)) !== Number(d[9]) || dv(d.slice(0, 10)) !== Number(d[10])) {
      return { ok: false, mensagem: "Esse CPF não confere. Revise os números." };
    }
    return { ok: true, digitos: d, formatado: `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` };
  }

  const api = {
    PLANOS,
    BANDEIRAS,
    formatarBRL,
    formatarData,
    economiaAnual,
    equivalenteMensal,
    aplicarDesconto,
    adicionarMeses,
    somenteDigitos,
    normalizarCupom,
    detectarBandeira,
    luhnValido,
    formatarNumeroCartao,
    validarNumeroCartao,
    validarValidade,
    validarCVV,
    validarNomeTitular,
    validarCPF,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Regras = api;
})(typeof self !== "undefined" ? self : globalThis);
