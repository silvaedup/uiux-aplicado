"use strict";

/* ---------- Dados ---------- */
const PLANOS = {
  mensal: { nome: "Plano Mensal", preco: 19.9, periodo: "mês", meses: 1 },
  anual: { nome: "Plano Anual", preco: 178.8, periodo: "ano", meses: 12 },
};

// DEMO: substitua por chamada ao seu servidor. O desconto final deve ser
// sempre recalculado no back-end; o front só exibe.
const CUPONS_DEMO = {
  BEMVINDO10: { tipo: "percentual", valor: 10, planos: ["mensal", "anual"] },
  ANUAL30: { tipo: "fixo", valor: 30, planos: ["anual"] },
  NATAL2025: { expirado: true },
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataLonga = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const estado = { plano: "anual", cupom: null, enviando: false };

/* ---------- Funções puras ---------- */
const soDigitos = (s) => String(s).replace(/\D/g, "");

function detectarBandeira(num) {
  const d = soDigitos(num);
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return "elo";
  if (/^3[47]/.test(d)) return "amex";
  if (/^4/.test(d)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "mastercard";
  return null;
}
const NOME_BANDEIRA = { visa: "Visa", mastercard: "Mastercard", elo: "Elo", amex: "American Express" };

function luhn(num) {
  let soma = 0, dobra = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (dobra) { n *= 2; if (n > 9) n -= 9; }
    soma += n; dobra = !dobra;
  }
  return soma % 10 === 0;
}

function formatarNumero(d) {
  const grupos = detectarBandeira(d) === "amex" ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const partes = []; let i = 0;
  for (const g of grupos) { if (i >= d.length) break; partes.push(d.slice(i, i + g)); i += g; }
  return partes.join(" ");
}
const formatarValidade = (d) => (d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2, 4) : d);
function formatarCpf(d) {
  return d.slice(0, 3) + (d.length > 3 ? "." + d.slice(3, 6) : "") + (d.length > 6 ? "." + d.slice(6, 9) : "") + (d.length > 9 ? "-" + d.slice(9, 11) : "");
}

function cpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

function calcularDesconto(planoId, cupom) {
  if (!cupom || !cupom.planos.includes(planoId)) return 0;
  const preco = PLANOS[planoId].preco;
  const v = cupom.tipo === "percentual" ? preco * cupom.valor / 100 : cupom.valor;
  return Math.min(Math.round(v * 100) / 100, preco);
}

/* ---------- Validação dos campos ---------- */
const VALIDADORES = {
  numero(v) {
    const d = soDigitos(v);
    if (!d) return "Informe o número do cartão.";
    const b = detectarBandeira(d);
    if (!b) return "Aceitamos Visa, Mastercard, Elo e American Express. Confira os primeiros dígitos.";
    const tam = b === "amex" ? 15 : 16;
    if (d.length < tam) return `Faltam ${tam - d.length} dígito(s). O cartão ${NOME_BANDEIRA[b]} tem ${tam}.`;
    if (!luhn(d)) return "Esse número não confere. Revise os dígitos impressos no cartão.";
    return "";
  },
  nome(v) {
    const t = v.trim();
    if (!t) return "Informe o nome como está impresso no cartão.";
    if (!/\s/.test(t)) return "Informe nome e sobrenome, como no cartão.";
    return "";
  },
  validade(v) {
    const m = /^(\d{2})\/(\d{2})$/.exec(v);
    if (!v) return "Informe a validade no formato MM/AA.";
    if (!m) return "Use o formato MM/AA, ex.: 08/29.";
    const mes = Number(m[1]), ano = 2000 + Number(m[2]);
    if (mes < 1 || mes > 12) return "O mês vai de 01 a 12. Ex.: 08/29.";
    const hoje = new Date();
    if (ano < hoje.getFullYear() || (ano === hoje.getFullYear() && mes < hoje.getMonth() + 1))
      return "Esse cartão está vencido. Use outro cartão.";
    return "";
  },
  cvv(v) {
    const tam = detectarBandeira(campos.numero.value) === "amex" ? 4 : 3;
    if (!v) return "Informe o código de segurança.";
    if (soDigitos(v).length !== tam) return `O código tem ${tam} dígitos.`;
    return "";
  },
  cpf(v) {
    if (!v) return "Informe o CPF do titular do cartão.";
    if (!cpfValido(v)) return "CPF não confere. Revise os 11 dígitos.";
    return "";
  },
};

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);
const form = $("checkout");
const campos = { numero: $("numero"), nome: $("nome"), validade: $("validade"), cvv: $("cvv"), cpf: $("cpf") };

function mostrarErro(nomeCampo, msg) {
  const input = campos[nomeCampo], p = $(nomeCampo + "-erro");
  p.textContent = msg;
  p.hidden = !msg;
  if (msg) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}
const validarCampo = (n) => { const msg = VALIDADORES[n](campos[n].value); mostrarErro(n, msg); return !msg; };

// Reaplica a máscara mantendo o cursor depois do mesmo dígito.
function aplicarMascara(input, formatar, maxDigitos) {
  const pos = input.selectionStart ?? input.value.length;
  const digitosAntes = soDigitos(input.value.slice(0, pos)).length;
  const d = soDigitos(input.value).slice(0, maxDigitos);
  const novo = formatar(d);
  input.value = novo;
  let i = 0, vistos = 0;
  while (i < novo.length && vistos < digitosAntes) { if (/\d/.test(novo[i])) vistos++; i++; }
  if (document.activeElement === input) input.setSelectionRange(i, i);
}

campos.numero.addEventListener("input", () => {
  const b = detectarBandeira(campos.numero.value);
  aplicarMascara(campos.numero, formatarNumero, b === "amex" ? 15 : 16);
  $("bandeira").textContent = b ? NOME_BANDEIRA[b] : "";
  campos.cvv.maxLength = b === "amex" ? 4 : 3;
  $("cvv-dica").textContent = b === "amex" ? "4 dígitos na frente do cartão" : "3 dígitos no verso do cartão";
});
campos.validade.addEventListener("input", (e) => {
  // Ao apagar a barra, não a recoloca imediatamente.
  if (e.inputType === "deleteContentBackward" && campos.validade.value.length === 2) return;
  aplicarMascara(campos.validade, formatarValidade, 4);
});
campos.cvv.addEventListener("input", () => aplicarMascara(campos.cvv, (d) => d, campos.cvv.maxLength));
campos.cpf.addEventListener("input", () => aplicarMascara(campos.cpf, formatarCpf, 11));

for (const n of Object.keys(campos)) {
  // Valida ao sair do campo (só se a pessoa digitou algo) e limpa o erro assim que fica válido.
  campos[n].addEventListener("blur", () => { if (campos[n].value) validarCampo(n); });
  campos[n].addEventListener("input", () => {
    if (campos[n].getAttribute("aria-invalid") === "true" && !VALIDADORES[n](campos[n].value)) mostrarErro(n, "");
    $("erro-pagamento").hidden = true;
  });
}

/* ---------- Resumo ---------- */
function proximaCobranca(meses) {
  const d = new Date();
  d.setMonth(d.getMonth() + meses);
  return dataLonga.format(d);
}

function atualizarResumo() {
  const p = PLANOS[estado.plano];
  const desconto = calcularDesconto(estado.plano, estado.cupom);
  const total = p.preco - desconto;

  $("r-plano").textContent = p.nome;
  $("r-preco").textContent = brl.format(p.preco);
  $("r-desconto-linha").hidden = desconto === 0;
  $("r-desconto-rotulo").textContent = estado.cupom ? `Cupom ${estado.cupom.codigo}` : "Cupom";
  $("r-desconto").textContent = "−" + brl.format(desconto);
  $("r-total").textContent = brl.format(total);
  $("r-renovacao").textContent =
    `Depois, ${brl.format(p.preco)} por ${p.periodo}. Próxima cobrança em ${proximaCobranca(p.meses)}.`;
  if (!estado.enviando) $("pagar-texto").textContent = `Assinar e pagar ${brl.format(total)}`;

  const msg = $("cupom-msg");
  if (estado.cupom) {
    const texto = desconto === 0
      ? `O cupom ${estado.cupom.codigo} vale só para o plano anual. Escolha o anual para usar o desconto.`
      : `Desconto de ${brl.format(desconto)} no primeiro pagamento.`;
    msg.className = "cupom-msg" + (desconto === 0 ? " is-aviso" : "");
    if (msg.textContent !== texto) msg.textContent = texto;
  }
}

form.addEventListener("change", (e) => {
  if (e.target.name === "plano") { estado.plano = e.target.value; atualizarResumo(); }
});

/* ---------- Cupom ---------- */
const cupomInput = $("cupom"), btnCupom = $("aplicar-cupom");

async function validarCupomNoServidor(codigo) {
  await espera(500); // DEMO: simula a latência da API
  const c = CUPONS_DEMO[codigo];
  if (!c) return { ok: false, motivo: `Não encontramos o cupom ${codigo}. Confira a grafia ou continue sem cupom.` };
  if (c.expirado) return { ok: false, motivo: `O cupom ${codigo} expirou. Você ainda pode assinar pelo preço normal.` };
  return { ok: true, cupom: { codigo, ...c } };
}

async function aplicarCupom() {
  if (btnCupom.getAttribute("aria-disabled") === "true") return;
  const codigo = cupomInput.value.trim().toUpperCase();
  const msg = $("cupom-msg");
  if (!codigo) {
    msg.className = "cupom-msg is-erro";
    msg.textContent = "Digite o código do cupom antes de aplicar.";
    cupomInput.setAttribute("aria-invalid", "true");
    cupomInput.focus();
    return;
  }
  btnCupom.setAttribute("aria-disabled", "true");
  btnCupom.textContent = "Aplicando…";
  msg.className = "cupom-msg"; msg.textContent = "";
  try {
    const r = await validarCupomNoServidor(codigo);
    if (!r.ok) {
      msg.className = "cupom-msg is-erro";
      msg.textContent = r.motivo;
      cupomInput.setAttribute("aria-invalid", "true");
      cupomInput.focus();
      return;
    }
    estado.cupom = r.cupom;
    cupomInput.removeAttribute("aria-invalid");
    $("cupom-codigo").textContent = codigo;
    $("cupom-area").querySelector(".campo").hidden = true;
    $("cupom-aplicado").hidden = false;
    atualizarResumo();
    $("remover-cupom").focus();
  } catch {
    msg.className = "cupom-msg is-erro";
    msg.textContent = "Não conseguimos validar o cupom agora. Confira sua conexão e tente de novo.";
  } finally {
    btnCupom.removeAttribute("aria-disabled");
    btnCupom.textContent = "Aplicar";
  }
}

btnCupom.addEventListener("click", aplicarCupom);
cupomInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); aplicarCupom(); } // Enter aqui aplica o cupom, não paga.
});
cupomInput.addEventListener("input", () => {
  cupomInput.removeAttribute("aria-invalid");
  const msg = $("cupom-msg");
  if (msg.classList.contains("is-erro")) { msg.className = "cupom-msg"; msg.textContent = ""; }
});
$("remover-cupom").addEventListener("click", () => {
  estado.cupom = null;
  $("cupom-aplicado").hidden = true;
  $("cupom-area").querySelector(".campo").hidden = false;
  cupomInput.value = "";
  atualizarResumo();
  $("cupom-msg").className = "cupom-msg";
  $("cupom-msg").textContent = "Cupom removido.";
  cupomInput.focus();
});

/* ---------- Envio ---------- */
// DEMO: substitua pela tokenização do seu gateway (os dados do cartão
// nunca devem passar pelo seu servidor sem tokenizar).
async function cobrar({ numero }) {
  await espera(1200);
  if (soDigitos(numero).endsWith("0002")) return { ok: false, motivo: "recusado" };
  return { ok: true };
}

function setEnviando(sim) {
  estado.enviando = sim;
  const btn = $("pagar");
  form.setAttribute("aria-busy", String(sim));
  if (sim) {
    btn.setAttribute("aria-disabled", "true");
    $("pagar-texto").textContent = "Processando pagamento…";
  } else {
    btn.removeAttribute("aria-disabled");
    atualizarResumo();
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (estado.enviando) return;
  $("erro-pagamento").hidden = true;

  const invalidos = Object.keys(campos).filter((n) => !validarCampo(n));
  if (invalidos.length) { campos[invalidos[0]].focus(); return; }

  setEnviando(true);
  let r;
  try {
    r = await cobrar({ numero: campos.numero.value });
  } catch {
    r = { ok: false, motivo: "rede" };
  }
  setEnviando(false);

  if (!r.ok) {
    const fim = soDigitos(campos.numero.value).slice(-4);
    const alerta = $("erro-pagamento");
    alerta.textContent = r.motivo === "recusado"
      ? `O banco recusou o cartão final ${fim}. Nada foi cobrado. Use outro cartão ou fale com seu banco.`
      : "Não conseguimos falar com o servidor de pagamento. Nada foi cobrado. Confira sua conexão e tente de novo.";
    alerta.hidden = false;
    if (r.motivo === "recusado") { campos.numero.focus(); campos.numero.select(); }
    return;
  }

  const p = PLANOS[estado.plano];
  const total = p.preco - calcularDesconto(estado.plano, estado.cupom);
  const b = NOME_BANDEIRA[detectarBandeira(campos.numero.value)];
  $("sucesso-texto").textContent =
    `${p.nome} liberado. Cobramos ${brl.format(total)} no ${b} final ${soDigitos(campos.numero.value).slice(-4)}. ` +
    `A próxima cobrança, de ${brl.format(p.preco)}, será em ${proximaCobranca(p.meses)}. O recibo fica em Configurações › Assinatura.`;
  form.hidden = true;
  $("sucesso").hidden = false;
  $("sucesso-titulo").focus();
  window.scrollTo(0, 0);
});

/* ---------- Início ---------- */
estado.plano = form.elements.plano.value || "anual";
atualizarResumo();
