// Comunicar sinistro — validação, máscaras, fotos e envio.
// O envio está simulado em `enviarParaServidor`; troque pela chamada real à API.
"use strict";

const MAX_FOTOS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const MIN_DESCRICAO = 30;

const form = document.getElementById("form-sinistro");
const resumo = document.getElementById("resumo-erros");
const resumoLista = document.getElementById("resumo-lista");
const resumoQtd = document.getElementById("resumo-qtd");
const inputFotos = document.getElementById("fotos");
const uploadLabel = document.querySelector(".upload");
const listaMiniaturas = document.getElementById("miniaturas");
const fotosQtd = document.getElementById("fotos-qtd");
const descricao = document.getElementById("descricao");
const contador = document.getElementById("descricao-contador");
const botao = document.getElementById("enviar");
const aviso = document.getElementById("aviso");

/** Fotos mantidas por id estável (nunca por índice). */
let fotos = []; // { id, file, url }
let tentouEnviar = false;
let enviando = false;

// ---------- Utilidades ----------
const soDigitos = (v) => v.replace(/\D/g, "");

function cpfValido(valor) {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(d.slice(0, 9)) === Number(d[9]) && dv(d.slice(0, 10)) === Number(d[10]);
}

function formatarCPF(v) {
  const d = soDigitos(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

function formatarTelefone(v) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function hojeISO() {
  const h = new Date();
  return new Date(h.getTime() - h.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formatarTamanho(bytes) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(bytes / 1024 / 1024) + " MB";
}

let avisoTimer;
function mostrarAviso(texto, { fixo = false } = {}) {
  aviso.textContent = texto;
  aviso.classList.add("is-visivel");
  clearTimeout(avisoTimer);
  if (!fixo) avisoTimer = setTimeout(() => aviso.classList.remove("is-visivel"), 4000);
}

// ---------- Regras de validação (uma por campo) ----------
const regras = {
  nome: (v) => (v.trim().split(/\s+/).length < 2 ? "Informe nome e sobrenome." : ""),
  cpf: (v) => (!v.trim() ? "Informe seu CPF." : !cpfValido(v) ? "CPF não confere. Revise os 11 números." : ""),
  apolice: (v) => (v.trim().length < 5 ? "Informe o número da apólice ou a placa do veículo." : ""),
  telefone: (v) => {
    const n = soDigitos(v).length;
    return !n ? "Informe um celular para contato." : n < 10 ? "Inclua o DDD. Ex.: (11) 91234-5678" : "";
  },
  email: (v) => (v.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "Confira o e-mail. Ex.: nome@email.com" : ""),
  tipo: () => (!form.elements.tipo.value ? "Escolha o tipo de sinistro." : ""),
  data: (v) => (!v ? "Informe a data do ocorrido." : v > hojeISO() ? "A data não pode ser depois de hoje." : ""),
  local: (v) => (v.trim().length < 5 ? "Informe onde aconteceu, mesmo que aproximado." : ""),
  descricao: (v) => {
    const n = v.trim().length;
    return !n ? "Conte o que aconteceu." : n < MIN_DESCRICAO ? `Escreva pelo menos ${MIN_DESCRICAO} caracteres (faltam ${MIN_DESCRICAO - n}).` : "";
  },
  fotos: () => (fotos.length === 0 ? "Adicione pelo menos 1 foto dos danos." : ""),
  declaracao: () => (!form.elements.declaracao.checked ? "Confirme a declaração para enviar." : ""),
};

/** Onde fica o erro de cada campo e o que recebe foco/aria-invalid. */
function alvo(campo) {
  if (campo === "tipo") return { foco: form.querySelector('input[name="tipo"]'), depois: document.getElementById("opcoes-tipo"), marca: document.getElementById("opcoes-tipo") };
  if (campo === "fotos") return { foco: inputFotos, depois: inputFotos, marca: uploadLabel };
  if (campo === "declaracao") { const el = form.elements.declaracao; return { foco: el, depois: el.closest(".check"), marca: null, input: el }; }
  const el = form.elements[campo];
  return { foco: el, depois: campo === "descricao" ? contador : el, marca: null, input: el };
}

function definirErro(campo, mensagem) {
  const { foco, depois, marca, input } = alvo(campo);
  const id = `${campo}-erro`;
  document.getElementById(id)?.remove();
  const alvoAria = input || foco;
  const descrBase = (alvoAria.dataset.descrBase ??= alvoAria.getAttribute("aria-describedby") || "");

  if (!mensagem) {
    alvoAria.removeAttribute("aria-invalid");
    if (descrBase) alvoAria.setAttribute("aria-describedby", descrBase); else alvoAria.removeAttribute("aria-describedby");
    marca?.classList.remove("is-invalido");
    return;
  }
  const p = Object.assign(document.createElement("p"), { className: "erro", id, textContent: mensagem });
  depois.after(p);
  alvoAria.setAttribute("aria-invalid", "true");
  alvoAria.setAttribute("aria-describedby", `${id} ${descrBase}`.trim());
  marca?.classList.add("is-invalido");
}

function validarCampo(campo) {
  const el = form.elements[campo];
  const valor = el && "value" in el ? el.value : "";
  const msg = regras[campo](valor);
  definirErro(campo, msg);
  return msg;
}

function validarTudo() {
  const erros = [];
  for (const campo of Object.keys(regras)) {
    const msg = validarCampo(campo);
    if (msg) erros.push({ campo, msg });
  }
  return erros;
}

function atualizarResumo(erros) {
  resumoLista.replaceChildren();
  if (!erros.length) { resumo.hidden = true; return; }
  resumoQtd.textContent = erros.length === 1 ? "1 item" : `${erros.length} itens`;
  for (const { campo, msg } of erros) {
    const a = Object.assign(document.createElement("a"), { href: "#", textContent: msg });
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const { foco } = alvo(campo);
      foco.focus({ preventScroll: true });
      (campo === "fotos" ? uploadLabel : foco).scrollIntoView({ block: "center", behavior: "smooth" });
    });
    const li = document.createElement("li");
    li.append(a);
    resumoLista.append(li);
  }
  resumo.hidden = false;
}

// ---------- Eventos de campo ----------
// Formato no blur; ao digitar, só reavalia campo que já mostra erro.
for (const campo of ["nome", "cpf", "apolice", "telefone", "email", "data", "local", "descricao"]) {
  const el = form.elements[campo];
  el.addEventListener("blur", () => { if (el.value || tentouEnviar) validarCampo(campo); });
  el.addEventListener("input", () => { if (el.getAttribute("aria-invalid")) validarCampo(campo); });
}
form.elements.cpf.addEventListener("input", (e) => { e.target.value = formatarCPF(e.target.value); });
form.elements.telefone.addEventListener("input", (e) => { e.target.value = formatarTelefone(e.target.value); });
form.elements.apolice.addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase(); });
form.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener("change", () => tentouEnviar && validarCampo("tipo")));
form.elements.declaracao.addEventListener("change", () => tentouEnviar && validarCampo("declaracao"));

form.elements.data.max = hojeISO();

function atualizarContador() {
  const n = descricao.value.trim().length;
  contador.textContent = n < MIN_DESCRICAO
    ? `${n} de ${MIN_DESCRICAO} caracteres mínimos`
    : `${descricao.value.length} de ${descricao.maxLength} caracteres`;
}
descricao.addEventListener("input", atualizarContador);

// ---------- Fotos ----------
function renderizarFotos() {
  listaMiniaturas.replaceChildren();
  fotos.forEach((f, i) => {
    const li = Object.assign(document.createElement("li"), { className: "miniatura" });
    const img = Object.assign(document.createElement("img"), { src: f.url, alt: `Foto ${i + 1}: ${f.file.name}` });
    const btn = Object.assign(document.createElement("button"), { type: "button", className: "miniatura__remover" });
    btn.setAttribute("aria-label", `Remover foto ${i + 1}`);
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    btn.addEventListener("click", () => removerFoto(f.id));
    li.append(img, btn);
    listaMiniaturas.append(li);
  });
  const n = fotos.length;
  fotosQtd.textContent = n === 0 ? "Nenhuma foto adicionada" : `${n} de ${MAX_FOTOS} fotos adicionadas`;
  uploadLabel.querySelector(".upload__texto").textContent = n === 0 ? "Tirar foto ou escolher da galeria" : "Adicionar mais fotos";
}

function removerFoto(id) {
  const idx = fotos.findIndex((f) => f.id === id);
  if (idx < 0) return;
  URL.revokeObjectURL(fotos[idx].url);
  fotos.splice(idx, 1);
  renderizarFotos();
  if (tentouEnviar) validarCampo("fotos");
  // Foco vai para o próximo botão de remover, ou para o seletor de fotos.
  const botoes = listaMiniaturas.querySelectorAll(".miniatura__remover");
  (botoes[Math.min(idx, botoes.length - 1)] || inputFotos).focus();
  mostrarAviso("Foto removida.");
}

inputFotos.addEventListener("change", () => {
  const recusadas = [];
  for (const file of inputFotos.files) {
    if (!file.type.startsWith("image/")) { recusadas.push(`${file.name} não é imagem`); continue; }
    if (file.size > MAX_BYTES) { recusadas.push(`${file.name} tem ${formatarTamanho(file.size)} (máx. 10 MB)`); continue; }
    if (fotos.length >= MAX_FOTOS) { recusadas.push(`limite de ${MAX_FOTOS} fotos atingido`); break; }
    fotos.push({ id: crypto.randomUUID?.() ?? String(Date.now() + Math.random()), file, url: URL.createObjectURL(file) });
  }
  inputFotos.value = ""; // permite escolher a mesma foto de novo depois de remover
  renderizarFotos();
  if (recusadas.length) definirErro("fotos", `Não adicionamos: ${recusadas.join("; ")}.`);
  else if (tentouEnviar || document.getElementById("fotos-erro")) validarCampo("fotos");
});

// ---------- Envio ----------
async function enviarParaServidor(dados) {
  // TODO: substituir por fetch real, ex.:
  // const r = await fetch("/api/sinistros", { method: "POST", body: dados });
  // if (!r.ok) throw new Error("falha"); return (await r.json()).protocolo;
  await new Promise((r) => setTimeout(r, 1200));
  const ano = new Date().getFullYear();
  return `${ano}-${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;
  tentouEnviar = true;
  aviso.classList.remove("is-visivel");

  const erros = validarTudo();
  atualizarResumo(erros);
  if (erros.length) {
    resumo.focus();
    resumo.scrollIntoView({ block: "start" });
    return;
  }

  enviando = true;
  botao.setAttribute("aria-disabled", "true");
  botao.classList.add("is-enviando");
  botao.querySelector(".botao__texto").textContent = "Enviando…";

  const dados = new FormData(form);
  dados.set("cpf", soDigitos(dados.get("cpf")));
  dados.set("telefone", soDigitos(dados.get("telefone")));
  dados.delete("fotos");
  fotos.forEach((f) => dados.append("fotos", f.file, f.file.name));

  try {
    const protocolo = await enviarParaServidor(dados);
    document.getElementById("protocolo").textContent = protocolo;
    document.getElementById("sucesso-tel").textContent = form.elements.telefone.value;
    form.hidden = true;
    resumo.hidden = true;
    document.body.classList.add("is-enviado");
    const sucesso = document.getElementById("sucesso");
    sucesso.hidden = false;
    window.scrollTo(0, 0);
    sucesso.focus();
    fotos.forEach((f) => URL.revokeObjectURL(f.url));
  } catch {
    // Dados preservados; a pessoa só tenta de novo.
    mostrarAviso("Não conseguimos enviar. Confira a internet e toque em Enviar de novo.", { fixo: true });
  } finally {
    enviando = false;
    botao.removeAttribute("aria-disabled");
    botao.classList.remove("is-enviando");
    botao.querySelector(".botao__texto").textContent = "Enviar comunicação";
  }
});

document.getElementById("copiar").addEventListener("click", async () => {
  const texto = document.getElementById("protocolo").textContent;
  try { await navigator.clipboard.writeText(texto); mostrarAviso("Protocolo copiado."); }
  catch { mostrarAviso(`Não foi possível copiar. Anote: ${texto}`); }
});

// Avisa antes de sair com dados preenchidos (só alerta; não grava nada).
window.addEventListener("beforeunload", (e) => {
  if (!enviando && form.hidden === false && (fotos.length || descricao.value.trim())) e.preventDefault();
});

atualizarContador();
