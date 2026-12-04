// Comunicar sinistro: comportamento da tela.
// O HTML e o CSS funcionam sozinhos; este script acrescenta validação,
// prévia das fotos, rascunho automático e o estado de envio.
(() => {
  "use strict";

  const form = document.getElementById("form-sinistro");
  const resumo = document.getElementById("resumo-erros");
  const listaErros = document.getElementById("lista-erros");
  const qtdErros = document.getElementById("qtd-erros");
  const botao = document.getElementById("enviar");
  const erroEnvio = document.getElementById("erro-envio");

  const MAX_FOTOS = 10;
  const MAX_BYTES = 10 * 1024 * 1024;
  const CHAVE_RASCUNHO = "sinistro-rascunho-v1";

  // ---------- Utilidades de formato ----------
  const soDigitos = (v) => v.replace(/\D/g, "");

  function cpfValido(valor) {
    const c = soDigitos(valor);
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
    const dv = (n) => {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
      const r = (soma * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
  }
  const formatarCpf = (v) => {
    const c = soDigitos(v);
    return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : v;
  };
  const formatarTelefone = (v) => {
    const t = soDigitos(v);
    if (t.length === 11) return t.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    if (t.length === 10) return t.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    return v;
  };

  function hojeISO() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  form.data.max = hojeISO();

  // ---------- Regras de validação (mensagem = o que fazer) ----------
  const regras = {
    nome: (v) => {
      if (!v.trim()) return "Informe seu nome completo.";
      if (v.trim().split(/\s+/).length < 2) return "Informe nome e sobrenome, como está na apólice.";
    },
    cpf: (v) => {
      if (!v.trim()) return "Informe seu CPF.";
      if (!cpfValido(v)) return "Confira o CPF: os números não formam um CPF válido. Ex.: 123.456.789-09";
    },
    apolice: (v) => {
      if (!v.trim()) return "Informe o número da apólice ou a placa do veículo.";
    },
    telefone: (v) => {
      const t = soDigitos(v);
      if (!t) return "Informe um celular para contato.";
      if (t.length < 10 || t.length > 11) return "Informe o celular com DDD. Ex.: (11) 98765-4321";
    },
    email: (v) => {
      if (v.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return "Confira o e-mail. Ex.: nome@email.com";
    },
    tipo: () => {
      if (!form.querySelector('input[name="tipo"]:checked')) return "Escolha o tipo de sinistro.";
    },
    data: (v) => {
      if (!v) return "Informe a data em que aconteceu.";
      if (v > hojeISO()) return "A data não pode ser no futuro. Confira o dia.";
    },
    descricao: (v) => {
      const n = v.trim().length;
      if (!n) return "Conte o que aconteceu.";
      if (n < 30) return `Escreva um pouco mais (mínimo de 30 caracteres, faltam ${30 - n}).`;
    },
    declaro: () => {
      if (!form.declaro.checked) return "Marque a declaração para enviar.";
    },
  };

  const rotulos = {
    nome: "Nome completo", cpf: "CPF", apolice: "Apólice ou placa", telefone: "Celular",
    email: "E-mail", tipo: "Tipo de sinistro", data: "Data", descricao: "Descrição", declaro: "Declaração",
  };

  // Alvo visual/ARIA do erro: o grupo de rádios usa o fieldset; os demais, o próprio campo.
  const alvo = (nome) => (nome === "tipo" ? document.getElementById("tipo") : form.elements[nome]);
  const focavel = (nome) => (nome === "tipo" ? form.querySelector('input[name="tipo"]') : form.elements[nome]);

  function limparErro(nome) {
    const el = alvo(nome);
    document.getElementById(`${nome}-erro`)?.remove();
    el.removeAttribute("aria-invalid");
    const desc = (el.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && id !== `${nome}-erro`);
    desc.length ? el.setAttribute("aria-describedby", desc.join(" ")) : el.removeAttribute("aria-describedby");
  }

  function mostrarErro(nome, mensagem) {
    limparErro(nome);
    const el = alvo(nome);
    const p = Object.assign(document.createElement("p"), { className: "msg-erro", id: `${nome}-erro`, textContent: mensagem });
    // Posição: depois da dica/contador ligados ao campo, para não separar campo e ajuda
    if (nome === "tipo") el.querySelector(".opcoes").after(p);
    else if (nome === "declaro") el.closest(".checagem").after(p);
    else if (nome === "descricao") document.getElementById("descricao-contador").before(p);
    else el.after(p);
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("aria-describedby", `${el.getAttribute("aria-describedby") || ""} ${p.id}`.trim());
  }

  function validar(nome) {
    const el = form.elements[nome];
    const valor = el && "value" in el ? el.value : "";
    const msg = regras[nome](valor);
    msg ? mostrarErro(nome, msg) : limparErro(nome);
    return msg;
  }

  // Formato no blur; ao digitar, só limpa erro que já estava visível.
  ["nome", "cpf", "apolice", "telefone", "email", "data", "descricao"].forEach((nome) => {
    const el = form.elements[nome];
    el.addEventListener("blur", () => {
      if (nome === "cpf") el.value = formatarCpf(el.value);
      if (nome === "telefone") el.value = formatarTelefone(el.value);
      if (el.value.trim()) validar(nome);
    });
    el.addEventListener("input", () => {
      if (el.getAttribute("aria-invalid") && !regras[nome](el.value)) limparErro(nome);
    });
  });

  // ---------- Tipo de sinistro ----------
  const dicaBo = document.getElementById("dica-bo");
  form.addEventListener("change", (e) => {
    if (e.target.name === "tipo") {
      dicaBo.hidden = e.target.value !== "roubo";
      limparErro("tipo");
    }
    if (e.target.name === "declaro" && e.target.checked) limparErro("declaro");
  });

  // ---------- Contador da descrição ----------
  const contador = document.getElementById("descricao-contador");
  const fmtNum = new Intl.NumberFormat("pt-BR");
  const atualizarContador = () => {
    contador.textContent = `${fmtNum.format(form.descricao.value.length)} de 2.000 caracteres`;
  };
  form.descricao.addEventListener("input", atualizarContador);

  // ---------- Fotos ----------
  const inputFotos = document.getElementById("fotos");
  const upload = inputFotos.closest(".upload");
  const miniaturas = document.getElementById("miniaturas");
  const statusFotos = document.getElementById("fotos-status");
  const fotos = new Map(); // id -> { arquivo, url }

  function atualizarStatusFotos(extra = "") {
    const n = fotos.size;
    const base = n === 0 ? "Nenhuma foto adicionada" : n === 1 ? "1 foto adicionada" : `${n} fotos adicionadas`;
    statusFotos.textContent = `${base}${n >= MAX_FOTOS ? " (limite atingido)" : ""}${extra ? `. ${extra}` : ""}`;
    const cheio = n >= MAX_FOTOS;
    upload.classList.toggle("cheio", cheio);
    inputFotos.disabled = cheio;
  }

  inputFotos.addEventListener("change", () => {
    const recusadas = [];
    for (const arquivo of inputFotos.files) {
      if (fotos.size >= MAX_FOTOS) { recusadas.push(`${arquivo.name} (limite de ${MAX_FOTOS} fotos)`); continue; }
      if (!arquivo.type.startsWith("image/")) { recusadas.push(`${arquivo.name} (não é imagem)`); continue; }
      if (arquivo.size > MAX_BYTES) { recusadas.push(`${arquivo.name} (maior que 10 MB)`); continue; }
      const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
      const url = URL.createObjectURL(arquivo);
      fotos.set(id, { arquivo, url });
      miniaturas.append(criarMiniatura(id, url, fotos.size));
    }
    inputFotos.value = ""; // permite escolher a mesma foto de novo
    atualizarStatusFotos(recusadas.length ? `Não adicionamos: ${recusadas.join(", ")}` : "");
  });

  function criarMiniatura(id, url, numero) {
    const li = document.createElement("li");
    li.className = "miniatura";
    li.dataset.id = id;
    const img = Object.assign(document.createElement("img"), { src: url, alt: `Foto ${numero}` });
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "remover";
    btn.setAttribute("aria-label", `Remover foto ${numero}`);
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
    btn.addEventListener("click", () => removerFoto(id));
    li.append(img, btn);
    return li;
  }

  function removerFoto(id) {
    const item = fotos.get(id);
    if (!item) return;
    URL.revokeObjectURL(item.url);
    fotos.delete(id);
    const li = miniaturas.querySelector(`[data-id="${CSS.escape(id)}"]`);
    const proximo = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    // Renumera os nomes acessíveis e devolve o foco a um lugar previsível
    [...miniaturas.children].forEach((el, i) => {
      el.querySelector("img").alt = `Foto ${i + 1}`;
      el.querySelector(".remover").setAttribute("aria-label", `Remover foto ${i + 1}`);
    });
    atualizarStatusFotos("Foto removida");
    (proximo?.querySelector(".remover") || inputFotos).focus();
  }

  // ---------- Rascunho (sobrevive se o celular recarregar a aba ao abrir a câmera) ----------
  const camposRascunho = ["nome", "cpf", "apolice", "telefone", "email", "data", "hora", "descricao"];

  function salvarRascunho() {
    const dados = Object.fromEntries(camposRascunho.map((n) => [n, form.elements[n].value]));
    dados.tipo = form.querySelector('input[name="tipo"]:checked')?.value || "";
    try { sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(dados)); } catch { /* armazenamento cheio ou bloqueado: segue sem rascunho */ }
  }

  function restaurarRascunho() {
    let dados;
    try { dados = JSON.parse(sessionStorage.getItem(CHAVE_RASCUNHO) || "null"); } catch { return; }
    if (!dados) return;
    camposRascunho.forEach((n) => { if (typeof dados[n] === "string") form.elements[n].value = dados[n]; });
    if (dados.tipo) {
      const r = form.querySelector(`input[name="tipo"][value="${CSS.escape(dados.tipo)}"]`);
      if (r) { r.checked = true; dicaBo.hidden = dados.tipo !== "roubo"; }
    }
  }

  let timerRascunho;
  form.addEventListener("input", () => { clearTimeout(timerRascunho); timerRascunho = setTimeout(salvarRascunho, 400); });
  form.addEventListener("change", salvarRascunho);
  restaurarRascunho();
  atualizarContador();

  // ---------- Envio ----------
  let enviando = false;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (enviando) return;
    erroEnvio.hidden = true;

    const erros = Object.keys(regras).map((nome) => [nome, validar(nome)]).filter(([, msg]) => msg);

    if (erros.length) {
      listaErros.replaceChildren(...erros.map(([nome, msg]) => {
        const li = document.createElement("li");
        const a = Object.assign(document.createElement("a"), { href: `#${focavel(nome).id || nome}`, textContent: `${rotulos[nome]}: ${msg}` });
        a.addEventListener("click", (ev) => { ev.preventDefault(); focavel(nome).focus(); });
        li.append(a);
        return li;
      }));
      qtdErros.textContent = erros.length === 1 ? "1 item" : `${erros.length} itens`;
      resumo.hidden = false;
      resumo.focus();
      resumo.scrollIntoView({ block: "start" });
      return;
    }
    resumo.hidden = true;

    enviando = true;
    botao.setAttribute("aria-disabled", "true");
    botao.querySelector(".texto-botao").textContent = "Enviando…";

    try {
      const dados = new FormData(form);
      dados.delete("fotos");
      dados.set("cpf", soDigitos(form.cpf.value));
      dados.set("telefone", soDigitos(form.telefone.value));
      for (const { arquivo } of fotos.values()) dados.append("fotos", arquivo);

      const { protocolo } = await enviarSinistro(dados);

      sessionStorage.removeItem(CHAVE_RASCUNHO);
      document.getElementById("protocolo").textContent = protocolo;
      document.getElementById("sucesso-telefone").textContent = formatarTelefone(form.telefone.value);
      form.hidden = true;
      document.querySelector(".aviso-urgencia").hidden = true;
      document.querySelector(".intro").hidden = true;
      const sucesso = document.getElementById("sucesso");
      sucesso.hidden = false;
      sucesso.focus();
      window.scrollTo(0, 0);
    } catch (err) {
      erroEnvio.textContent = navigator.onLine === false
        ? "Sem internet. Seus dados continuam aqui; confira a conexão e toque em enviar de novo."
        : "Não conseguimos enviar agora. Seus dados continuam aqui; tente de novo em alguns instantes.";
      erroEnvio.hidden = false;
    } finally {
      enviando = false;
      botao.removeAttribute("aria-disabled");
      botao.querySelector(".texto-botao").textContent = "Enviar comunicado";
    }
  });

  // TODO: substituir pela chamada real à API da seguradora, por exemplo:
  //   const r = await fetch("/api/sinistros", { method: "POST", body: dados });
  //   if (!r.ok) throw new Error(r.status); return r.json();
  // Enquanto isso, simula a resposta para demonstrar os estados da tela.
  async function enviarSinistro(dados) {
    await new Promise((r) => setTimeout(r, 1200));
    const ano = new Date().getFullYear();
    return { protocolo: `SIN-${ano}-${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}` };
  }
})();
