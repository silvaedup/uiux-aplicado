// Abertura de sinistro: validação, fotos e envio.
// O envio está SIMULADO (ver enviar()). Troque pela chamada real à API.
"use strict";

const form = document.getElementById("form-sinistro");
const resumo = document.getElementById("resumo-erros");
const anuncio = document.getElementById("anuncio");
const MAX_FOTOS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"];

/* ---------- utilitários ---------- */
const soDigitos = (s) => s.replace(/\D/g, "");
const anunciar = (msg) => { anuncio.textContent = ""; setTimeout(() => (anuncio.textContent = msg), 50); };

function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function cpfValido(valor) {
  const c = soDigitos(valor);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (const t of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
    const dv = ((soma * 10) % 11) % 10;
    if (dv !== Number(c[t])) return false;
  }
  return true;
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

/* ---------- erros por campo ---------- */
function alvoDoCampo(nome) {
  if (nome === "tipo") return document.getElementById("grupo-tipo");
  return form.elements[nome];
}

function limparErro(nome) {
  const el = alvoDoCampo(nome);
  const id = `${nome}-erro`;
  document.getElementById(id)?.remove();
  el.removeAttribute("aria-invalid");
  const desc = (el.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== id);
  desc.length ? el.setAttribute("aria-describedby", desc.join(" ")) : el.removeAttribute("aria-describedby");
  // mantém o resumo do topo em dia: tira o item corrigido e some quando não sobra nenhum
  document.querySelector(`#resumo-lista li[data-campo="${nome}"]`)?.remove();
  const restantes = document.querySelectorAll("#resumo-lista li").length;
  if (!restantes) resumo.hidden = true;
  else document.getElementById("resumo-qtd").textContent = restantes === 1 ? "1 item" : `${restantes} itens`;
}

function mostrarErro(nome, mensagem) {
  limparErro(nome);
  const el = alvoDoCampo(nome);
  const p = Object.assign(document.createElement("p"), { className: "form-err", id: `${nome}-erro`, textContent: mensagem });
  if (nome === "tipo") el.querySelector(".opcoes").after(p);
  else if (nome === "declaracao") el.parentElement.append(p);
  else el.after(p);
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-describedby", `${p.id} ${el.getAttribute("aria-describedby") || ""}`.trim());
}

/* ---------- regras ---------- */
const regras = {
  nome: (v) => (v.trim().split(/\s+/).length < 2 ? "Informe nome e sobrenome, como no documento." : ""),
  cpf: (v) => (!v.trim() ? "Informe seu CPF." : !cpfValido(v) ? "Este CPF não é válido. Confira os 11 números." : ""),
  telefone: (v) => {
    const d = soDigitos(v);
    if (!d) return "Informe um celular para contato.";
    return d.length < 10 || d.length > 11 ? "Informe o celular com DDD. Ex.: (11) 98765-4321" : "";
  },
  email: (v) => (!v.trim() ? "Informe seu e-mail." : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "Confira o e-mail. Ex.: nome@email.com" : ""),
  tipo: () => (form.elements.tipo.value ? "" : "Escolha o que aconteceu."),
  data: (v) => (!v ? "Informe a data do ocorrido." : v > hojeISO() ? "A data não pode ser no futuro." : ""),
  descricao: (v) => (v.trim().length < 20 ? "Conte com um pouco mais de detalhe (mínimo de 20 caracteres)." : ""),
  declaracao: () => (form.elements.declaracao.checked ? "" : "Marque a declaração para enviar."),
};

const rotulos = {
  nome: "Nome completo", cpf: "CPF", telefone: "Celular", email: "E-mail",
  tipo: "O que aconteceu", data: "Data", descricao: "Descrição", declaracao: "Declaração",
};

function validarCampo(nome) {
  const el = form.elements[nome];
  const msg = regras[nome](el && "value" in el ? el.value : "");
  msg ? mostrarErro(nome, msg) : limparErro(nome);
  return msg;
}

/* ---------- comportamento dos campos ---------- */
form.elements.data.max = hojeISO();

form.elements.cpf.addEventListener("input", (e) => { e.target.value = formatarCPF(e.target.value); });
form.elements.telefone.addEventListener("input", (e) => { e.target.value = formatarTelefone(e.target.value); });

// Formato: valida ao sair do campo (só se já tem conteúdo). Ao digitar: só limpa erro existente.
["nome", "cpf", "telefone", "email", "data", "descricao"].forEach((nome) => {
  const el = form.elements[nome];
  el.addEventListener("blur", () => { if (el.value.trim()) validarCampo(nome); });
  el.addEventListener("input", () => { if (el.getAttribute("aria-invalid")) { if (!regras[nome](el.value)) limparErro(nome); } });
});

form.querySelectorAll('input[name="tipo"]').forEach((r) =>
  r.addEventListener("change", () => {
    limparErro("tipo");
    document.getElementById("campo-bo").hidden = form.elements.tipo.value !== "roubo";
  })
);
form.elements.declaracao.addEventListener("change", () => limparErro("declaracao"));

const desc = form.elements.descricao;
const contador = document.getElementById("descricao-contador");
desc.addEventListener("input", () => {
  contador.textContent = `${desc.value.length} de ${desc.maxLength} caracteres`;
});

/* ---------- fotos ---------- */
const inputFotos = form.elements.fotos;
const lista = document.getElementById("miniaturas");
const contagem = document.getElementById("fotos-contagem");
const avisoFotos = document.getElementById("fotos-aviso");
let fotos = []; // { id, file, url }

function atualizarContagem() {
  const n = fotos.length;
  contagem.textContent = n === 0 ? "Nenhuma foto adicionada" : `${n} ${n === 1 ? "foto adicionada" : "fotos adicionadas"} (máximo ${MAX_FOTOS})`;
}

function renderizarFotos() {
  lista.replaceChildren(...fotos.map((f, i) => {
    const li = document.createElement("li");
    li.className = "miniatura";
    li.dataset.id = f.id;

    const img = new Image();
    img.src = f.url;
    img.alt = `Foto ${i + 1}: ${f.file.name}`;
    img.onerror = () => { // HEIC não tem prévia na maioria dos navegadores
      const s = Object.assign(document.createElement("span"), { className: "miniatura__sem-previa", textContent: f.file.name });
      img.replaceWith(s);
    };

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "miniatura__remover";
    btn.setAttribute("aria-label", `Remover foto ${i + 1}`);
    btn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z"/></svg>';
    btn.addEventListener("click", () => removerFoto(f.id));

    li.append(img, btn);
    return li;
  }));
  atualizarContagem();
}

function removerFoto(id) {
  const idx = fotos.findIndex((f) => f.id === id);
  if (idx < 0) return;
  URL.revokeObjectURL(fotos[idx].url);
  fotos.splice(idx, 1);
  renderizarFotos();
  anunciar(`Foto removida. ${contagem.textContent}.`);
  // foco vai para a próxima foto, a anterior ou o botão de adicionar
  const prox = lista.querySelectorAll(".miniatura__remover")[Math.min(idx, fotos.length - 1)];
  (prox || inputFotos).focus();
}

inputFotos.addEventListener("change", () => {
  const recusadas = [];
  for (const file of inputFotos.files) {
    const tipoOk = TIPOS_FOTO.includes(file.type) || /\.(heic|heif)$/i.test(file.name);
    if (!tipoOk) { recusadas.push(`${file.name} não é uma imagem aceita`); continue; }
    if (file.size > MAX_BYTES) { recusadas.push(`${file.name} passa de 10 MB`); continue; }
    if (fotos.length >= MAX_FOTOS) { recusadas.push(`limite de ${MAX_FOTOS} fotos atingido`); break; }
    fotos.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
  }
  inputFotos.value = ""; // permite adicionar mais depois
  renderizarFotos();
  if (recusadas.length) {
    avisoFotos.textContent = `${recusadas.length === 1 ? "Uma foto não foi adicionada" : "Algumas fotos não foram adicionadas"}: ${recusadas.join("; ")}.`;
    avisoFotos.hidden = false;
  } else {
    avisoFotos.hidden = true;
    anunciar(contagem.textContent);
  }
});

/* ---------- envio ---------- */
const botao = document.getElementById("botao-enviar");
const erroEnvio = document.getElementById("erro-envio");
let enviando = false;

function mostrarResumo(erros) {
  const ul = document.getElementById("resumo-lista");
  document.getElementById("resumo-qtd").textContent = erros.length === 1 ? "1 item" : `${erros.length} itens`;
  ul.replaceChildren(...erros.map(([nome, msg]) => {
    const li = document.createElement("li");
    li.dataset.campo = nome;
    const a = Object.assign(document.createElement("a"), { href: `#${nome === "tipo" ? "grupo-tipo" : nome}`, textContent: `${rotulos[nome]}: ${msg}` });
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const alvo = nome === "tipo" ? form.querySelector('input[name="tipo"]') : form.elements[nome];
      alvo.focus();
      alvo.scrollIntoView({ block: "center" });
    });
    li.append(a);
    return li;
  }));
  resumo.hidden = false;
  resumo.focus();
  resumo.scrollIntoView({ block: "start" });
}

async function enviar(dados) {
  // TODO: substituir pela API real, ex.:
  // const r = await fetch("/api/sinistros", { method: "POST", body: dados });
  // if (!r.ok) throw new Error(r.status); return (await r.json()).protocolo;
  await new Promise((r) => setTimeout(r, 1500));
  if (location.search.includes("falha")) throw new Error("simulada"); // ?falha para ver o estado de erro
  return `SIN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;

  const erros = Object.keys(regras).map((n) => [n, validarCampo(n)]).filter(([, m]) => m);
  if (erros.length) { mostrarResumo(erros); return; }
  resumo.hidden = true;

  const dados = new FormData(form);
  dados.delete("fotos");
  dados.set("cpf", soDigitos(dados.get("cpf")));
  dados.set("telefone", soDigitos(dados.get("telefone")));
  fotos.forEach((f) => dados.append("fotos", f.file, f.file.name));

  enviando = true;
  erroEnvio.hidden = true;
  botao.setAttribute("aria-busy", "true");
  botao.querySelector(".botao__texto").textContent = fotos.length ? "Enviando fotos e dados…" : "Enviando…";
  anunciar("Enviando comunicado. Aguarde.");

  try {
    const protocolo = await enviar(dados);
    fotos.forEach((f) => URL.revokeObjectURL(f.url));
    document.getElementById("protocolo").textContent = protocolo;
    document.getElementById("sucesso-email").textContent = form.elements.email.value.trim();
    form.hidden = true;
    document.querySelector(".emergencia").hidden = true;
    const sucesso = document.getElementById("sucesso");
    sucesso.hidden = false;
    sucesso.focus();
    window.scrollTo(0, 0);
  } catch {
    erroEnvio.textContent = "Não conseguimos enviar agora. Seus dados e fotos continuam aqui. Confira a internet e toque em “Enviar comunicado” de novo.";
    erroEnvio.hidden = false;
  } finally {
    enviando = false;
    botao.removeAttribute("aria-busy");
    botao.querySelector(".botao__texto").textContent = "Enviar comunicado";
  }
});
