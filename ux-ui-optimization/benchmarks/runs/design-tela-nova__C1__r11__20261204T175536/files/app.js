// Comunicar sinistro: validação, máscaras, fotos e envio.
// Sem dependências. Os dados ficam só na memória da página (nada em localStorage,
// porque CPF e fotos são dados pessoais e o celular pode ser compartilhado).

// DEMO: sem backend, o envio é simulado. Acrescente ?erro à URL para ver o estado de falha.
// Em produção, troque DEMO para false: o formulário faz POST multipart em form.action.
const DEMO = true;

const MAX_FOTOS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const DESC_MIN = 30;

const form = document.getElementById("form-sinistro");
const resumo = document.getElementById("resumo-erros");
const resumoLista = document.getElementById("resumo-lista");
const resumoQtd = document.getElementById("resumo-qtd");
const btn = document.getElementById("btn-enviar");
const erroEnvio = document.getElementById("erro-envio");

/* ---------- Utilitários ---------- */
const digitos = (s) => s.replace(/\D/g, "");

function cpfValido(valor) {
  const c = digitos(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(c[t])) return false;
  }
  return true;
}

function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function mascaraCPF(v) {
  const d = digitos(v).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

function mascaraCelular(v) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/* ---------- Regras de cada campo ---------- */
// Cada regra devolve a mensagem de erro (o que fazer) ou "" se estiver ok.
const regras = {
  nome: (v) => !v.trim() ? "Informe seu nome completo." :
    v.trim().split(/\s+/).length < 2 ? "Informe nome e sobrenome." : "",
  cpf: (v) => !v.trim() ? "Informe seu CPF." :
    !cpfValido(v) ? "Confira o CPF: os números não formam um CPF válido. Ex.: 123.456.789-09" : "",
  celular: (v) => !v.trim() ? "Informe um celular para contato." :
    digitos(v).length !== 11 ? "Informe o celular com DDD e 9 dígitos. Ex.: (11) 98765-4321" : "",
  email: (v) => !v.trim() ? "Informe seu e-mail para receber o protocolo." :
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? "Confira o e-mail. Ex.: nome@exemplo.com.br" : "",
  tipo: () => form.querySelector('input[name="tipo"]:checked') ? "" : "Escolha o tipo de sinistro.",
  data: (v) => !v ? "Informe a data em que aconteceu." :
    v > hojeISO() ? "A data não pode ser no futuro. Confira o dia." : "",
  local: (v) => !v.trim() ? "Informe onde aconteceu (endereço ou referência e cidade)." : "",
  descricao: (v) => !v.trim() ? "Descreva o que aconteceu." :
    v.trim().length < DESC_MIN ? `Escreva um pouco mais: pelo menos ${DESC_MIN} caracteres (faltam ${DESC_MIN - v.trim().length}).` : "",
  declaracao: () => form.elements.declaracao.checked ? "" :
    "Marque a declaração para enviar o comunicado.",
};

const rotulos = {
  nome: "Nome completo", cpf: "CPF", celular: "Celular", email: "E-mail", tipo: "Tipo de sinistro",
  data: "Data", local: "Local", descricao: "Descrição", declaracao: "Declaração",
};

// Elemento que recebe aria-invalid e depois do qual vai a mensagem.
function alvo(campo) {
  if (campo === "tipo") return document.getElementById("tipo-grupo");
  if (campo === "declaracao") return form.elements.declaracao;
  return form.elements[campo];
}
function ancoraErro(campo) {
  if (campo === "tipo") return document.querySelector("#tipo-grupo .choices");
  if (campo === "declaracao") return form.elements.declaracao.closest(".check");
  return form.elements[campo];
}
function focoDe(campo) {
  if (campo === "tipo") return form.querySelector('input[name="tipo"]');
  return form.elements[campo];
}

function mostrarErro(campo, msg) {
  limparErro(campo);
  const p = document.createElement("p");
  p.className = "form-err";
  p.id = `${campo}-erro`;
  p.textContent = msg;
  ancoraErro(campo).after(p);

  const el = alvo(campo);
  const controles = campo === "tipo" ? form.querySelectorAll('input[name="tipo"]') : [el];
  if (campo === "tipo") el.setAttribute("data-invalid", "");
  controles.forEach((c) => {
    c.setAttribute("aria-invalid", "true");
    const desc = (c.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== p.id);
    c.setAttribute("aria-describedby", [p.id, ...desc].join(" "));
  });
}

function limparErro(campo) {
  document.getElementById(`${campo}-erro`)?.remove();
  const el = alvo(campo);
  el.removeAttribute("data-invalid");
  const controles = campo === "tipo" ? form.querySelectorAll('input[name="tipo"]') : [el];
  controles.forEach((c) => {
    c.removeAttribute("aria-invalid");
    const desc = (c.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== `${campo}-erro`);
    desc.length ? c.setAttribute("aria-describedby", desc.join(" ")) : c.removeAttribute("aria-describedby");
  });
}

function validar(campo) {
  const el = form.elements[campo];
  const msg = regras[campo](el && "value" in el ? el.value : "");
  msg ? mostrarErro(campo, msg) : limparErro(campo);
  return msg;
}

/* ---------- Comportamento dos campos ---------- */
form.elements.data.max = hojeISO();

const cpf = form.elements.cpf;
cpf.addEventListener("input", () => { cpf.value = mascaraCPF(cpf.value); });
const cel = form.elements.celular;
cel.addEventListener("input", () => { cel.value = mascaraCelular(cel.value); });

// Formato é validado ao sair do campo, só se a pessoa digitou algo.
// Enquanto digita, só limpamos um erro que já estava visível.
["nome", "cpf", "celular", "email", "data", "local", "descricao"].forEach((campo) => {
  const el = form.elements[campo];
  el.addEventListener("blur", () => { if (el.value.trim()) validar(campo); });
  el.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true" && !regras[campo](el.value)) limparErro(campo);
  });
});
form.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener("change", () => {
  limparErro("tipo");
  document.getElementById("campo-bo").hidden = form.elements.tipo.value !== "roubo-furto";
}));
form.elements.declaracao.addEventListener("change", () => limparErro("declaracao"));

// Contador da descrição
const desc = form.elements.descricao;
const contador = document.getElementById("descricao-contador");
const atualizarContador = () => { contador.textContent = `${desc.value.length} de ${desc.maxLength} caracteres`; };
desc.addEventListener("input", atualizarContador);

/* ---------- Fotos ---------- */
const inputFotos = document.getElementById("fotos");
const listaFotos = document.getElementById("fotos-lista");
const statusFotos = document.getElementById("fotos-status");
const uploadLabel = document.querySelector('label[for="fotos"]');
let fotos = []; // { id, file, url }

function renderFotos(avisos = []) {
  listaFotos.replaceChildren(...fotos.map((f, i) => {
    const li = document.createElement("li");
    li.className = "photo";
    li.dataset.id = f.id;
    const img = document.createElement("img");
    img.src = f.url;
    img.alt = `Foto ${i + 1}: ${f.file.name}`;
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "photo__remove";
    rm.dataset.id = f.id;
    rm.setAttribute("aria-label", `Remover foto ${i + 1} (${f.file.name})`);
    rm.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>';
    li.append(img, rm);
    return li;
  }));

  const cheio = fotos.length >= MAX_FOTOS;
  inputFotos.disabled = cheio;
  uploadLabel.classList.toggle("is-full", cheio);
  uploadLabel.querySelector(".upload__title").textContent = cheio
    ? "Limite de 10 fotos atingido"
    : fotos.length ? "Adicionar mais fotos" : "Tirar foto ou escolher da galeria";

  const base = fotos.length === 0 ? "" : fotos.length === 1 ? "1 foto adicionada." : `${fotos.length} fotos adicionadas.`;
  statusFotos.textContent = [base, ...avisos].filter(Boolean).join(" ");
}

inputFotos.addEventListener("change", () => {
  const avisos = [];
  let ignoradasLimite = 0;
  for (const file of inputFotos.files) {
    if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) {
      avisos.push(`"${file.name}" não é uma imagem e não foi adicionado.`);
    } else if (file.size > MAX_BYTES) {
      avisos.push(`"${file.name}" tem mais de 10 MB e não foi adicionada.`);
    } else if (fotos.length >= MAX_FOTOS) {
      ignoradasLimite++;
    } else {
      fotos.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
  }
  if (ignoradasLimite) avisos.push(`${ignoradasLimite} ${ignoradasLimite === 1 ? "foto ficou" : "fotos ficaram"} de fora: o limite é 10.`);
  inputFotos.value = ""; // permite escolher a mesma foto de novo depois de remover
  renderFotos(avisos);
});

listaFotos.addEventListener("click", (e) => {
  const rm = e.target.closest(".photo__remove");
  if (!rm) return;
  const idx = fotos.findIndex((f) => f.id === rm.dataset.id);
  if (idx < 0) return;
  URL.revokeObjectURL(fotos[idx].url);
  fotos.splice(idx, 1);
  renderFotos(["Foto removida."]);
  // Foco vai para a próxima foto (ou a anterior); sem fotos, volta para o botão de envio de fotos.
  const prox = listaFotos.querySelectorAll(".photo__remove")[Math.min(idx, fotos.length - 1)];
  (prox || inputFotos).focus();
});

/* ---------- Envio ---------- */
let enviando = false;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;
  erroEnvio.hidden = true;

  const erros = Object.keys(regras).map((campo) => [campo, validar(campo)]).filter(([, msg]) => msg);

  if (erros.length) {
    resumoQtd.textContent = erros.length === 1 ? "1 item" : `${erros.length} itens`;
    resumoLista.replaceChildren(...erros.map(([campo, msg]) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `#${focoDe(campo).id}`;
      a.textContent = `${rotulos[campo]}: ${msg}`;
      a.addEventListener("click", (ev) => { ev.preventDefault(); focoDe(campo).focus(); });
      li.append(a);
      return li;
    }));
    resumo.hidden = false;
    resumo.focus();
    return;
  }
  resumo.hidden = true;

  enviando = true;
  btn.setAttribute("aria-disabled", "true");
  btn.classList.add("is-loading");
  btn.querySelector(".btn__label").textContent = fotos.length ? "Enviando comunicado e fotos…" : "Enviando comunicado…";

  try {
    const dados = new FormData(form);
    dados.delete("fotos");
    fotos.forEach((f) => dados.append("fotos", f.file, f.file.name));
    const protocolo = await enviar(dados);
    mostrarSucesso(protocolo);
  } catch {
    erroEnvio.hidden = false;
    erroEnvio.scrollIntoView({ block: "center" });
  } finally {
    enviando = false;
    btn.removeAttribute("aria-disabled");
    btn.classList.remove("is-loading");
    btn.querySelector(".btn__label").textContent = "Enviar comunicado";
  }
});

async function enviar(dados) {
  if (DEMO) {
    await new Promise((r) => setTimeout(r, 1500));
    if (new URLSearchParams(location.search).has("erro")) throw new Error("falha simulada");
    return `SIN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`;
  }
  const resp = await fetch(form.action, { method: "POST", body: dados });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return (await resp.json()).protocolo;
}

function mostrarSucesso(protocolo) {
  document.getElementById("protocolo").textContent = protocolo;
  document.getElementById("sucesso-email").textContent = form.elements.email.value.trim();
  document.getElementById("tela-form").hidden = true;
  fotos.forEach((f) => URL.revokeObjectURL(f.url));
  const tela = document.getElementById("tela-sucesso");
  tela.hidden = false;
  document.title = "Comunicado enviado | Sua Seguradora";
  window.scrollTo(0, 0);
  tela.focus();
}
