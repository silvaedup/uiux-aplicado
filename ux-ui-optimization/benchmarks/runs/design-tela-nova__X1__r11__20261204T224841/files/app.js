// Abertura de sinistro: validação, prévia de fotos e envio.
// Sem dependências. O HTML funciona sem este arquivo (campos e envio nativos).
(() => {
  "use strict";

  const form = document.getElementById("form-sinistro");
  const resumo = document.getElementById("resumo-erros");
  const resumoLista = document.getElementById("resumo-erros-lista");
  const botao = document.getElementById("enviar");
  const inputFotos = document.getElementById("fotos");
  const listaFotos = document.getElementById("fotos-lista");
  const statusFotos = document.getElementById("fotos-status");
  const descricao = document.getElementById("descricao");
  const contador = document.getElementById("descricao-contador");
  const campoData = document.getElementById("data");

  const MAX_FOTOS = 10;
  const MAX_BYTES = 10 * 1024 * 1024;
  const TIPOS_FOTO = ["image/jpeg", "image/png", "image/heic", "image/heif"];
  const MIN_DESC = 30;

  // ---------- utilidades ----------
  const digitos = (v) => v.replace(/\D/g, "");

  function hojeISO() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  campoData.max = hojeISO();

  function cpfValido(valor) {
    const c = digitos(valor);
    if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
    for (let t = 9; t < 11; t++) {
      let soma = 0;
      for (let i = 0; i < t; i++) soma += Number(c[i]) * (t + 1 - i);
      const dv = ((soma * 10) % 11) % 10;
      if (dv !== Number(c[t])) return false;
    }
    return true;
  }
  const formatarCPF = (v) => {
    const c = digitos(v);
    return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : v;
  };
  const formatarTelefone = (v) => {
    const t = digitos(v);
    if (t.length === 11) return t.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    if (t.length === 10) return t.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    return v;
  };
  const tamanhoLegivel = (b) => `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;

  // ---------- regras (uma por campo; devolvem mensagem ou "") ----------
  const regras = {
    nome: (f) => {
      const v = f.nome.value.trim();
      if (!v) return "Informe seu nome completo.";
      if (!/\S+\s+\S+/.test(v)) return "Informe nome e sobrenome, como na apólice.";
      return "";
    },
    cpf: (f) => {
      const v = f.cpf.value.trim();
      if (!v) return "Informe seu CPF.";
      if (!cpfValido(v)) return "CPF não confere. Revise os 11 números. Ex.: 123.456.789-09";
      return "";
    },
    telefone: (f) => {
      const n = digitos(f.telefone.value);
      if (!n) return "Informe um celular para contato.";
      if (n.length < 10 || n.length > 11) return "Informe o número com DDD. Ex.: (11) 98765-4321";
      return "";
    },
    email: (f) => {
      const v = f.email.value.trim();
      if (!v) return "Informe seu e-mail para receber o protocolo.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Confira o e-mail. Ex.: nome@email.com";
      return "";
    },
    tipo: (f) => (f.tipo.value ? "" : "Escolha o que aconteceu. Se nenhum tipo servir, marque “Outro”."),
    data: (f) => {
      const v = f.data.value;
      if (!v) return "Informe a data em que aconteceu.";
      if (v > hojeISO()) return "A data não pode ser depois de hoje.";
      return "";
    },
    descricao: (f) => {
      const n = f.descricao.value.trim().length;
      if (!n) return "Conte como aconteceu.";
      if (n < MIN_DESC) return `Conte um pouco mais: faltam ${MIN_DESC - n} caracteres.`;
      return "";
    },
    declaracao: (f) => (f.declaracao.checked ? "" : "Para enviar, confirme a declaração."),
  };

  // ---------- mostrar e limpar erros por campo ----------
  function alvoDoCampo(nome) {
    if (nome === "tipo") return document.getElementById("tipo");
    return form.elements[nome];
  }
  function ondeInserir(nome, alvo) {
    if (nome === "tipo") return alvo.querySelector(".opcoes");
    if (nome === "declaracao") return alvo.closest(".check");
    return alvo;
  }
  function limparErro(nome) {
    const alvo = alvoDoCampo(nome);
    document.getElementById(`${nome}-erro`)?.remove();
    alvo.removeAttribute("aria-invalid");
    alvo.removeAttribute("aria-errormessage");
    const desc = (alvo.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && id !== `${nome}-erro`);
    desc.length ? alvo.setAttribute("aria-describedby", desc.join(" ")) : alvo.removeAttribute("aria-describedby");
  }
  function mostrarErro(nome, mensagem) {
    limparErro(nome);
    const alvo = alvoDoCampo(nome);
    const p = document.createElement("p");
    p.className = "erro";
    p.id = `${nome}-erro`;
    p.textContent = mensagem;
    ondeInserir(nome, alvo).after(p);
    alvo.setAttribute("aria-invalid", "true");
    alvo.setAttribute("aria-errormessage", p.id);
    // Leitores que ignoram aria-errormessage ainda ouvem o erro pela descrição.
    if (nome !== "tipo") {
      const desc = new Set((alvo.getAttribute("aria-describedby") || "").split(" ").filter(Boolean));
      desc.add(p.id);
      alvo.setAttribute("aria-describedby", [...desc].join(" "));
    }
  }
  function validarCampo(nome) {
    const msg = regras[nome](form.elements);
    msg ? mostrarErro(nome, msg) : limparErro(nome);
    return msg;
  }

  // Formato: valida ao sair do campo, só se a pessoa preencheu algo.
  ["nome", "cpf", "telefone", "email", "data"].forEach((nome) => {
    const el = form.elements[nome];
    el.addEventListener("blur", () => {
      if (nome === "cpf") el.value = formatarCPF(el.value);
      if (nome === "telefone") el.value = formatarTelefone(el.value);
      if (el.value.trim()) validarCampo(nome);
    });
  });
  // Ao digitar/escolher, só limpa um erro já mostrado.
  form.addEventListener("input", (e) => {
    const nome = e.target.name;
    if (nome && regras[nome] && document.getElementById(`${nome}-erro`)) {
      if (!regras[nome](form.elements)) limparErro(nome);
    }
  });
  form.addEventListener("change", (e) => {
    if ((e.target.name === "tipo" || e.target.name === "declaracao") && e.target.checked) limparErro(e.target.name);
  });

  // ---------- contador da descrição ----------
  function atualizarContador() {
    const n = descricao.value.trim().length;
    contador.textContent = n < MIN_DESC
      ? `Mínimo de ${MIN_DESC} caracteres (${n} até agora).`
      : `${descricao.value.length} de ${descricao.maxLength} caracteres.`;
  }
  descricao.addEventListener("input", atualizarContador);

  // ---------- fotos ----------
  // Fonte da verdade: array de {id, file}. O input é ressincronizado via DataTransfer.
  let fotos = [];

  function sincronizarInput() {
    try {
      const dt = new DataTransfer();
      fotos.forEach((f) => dt.items.add(f.file));
      inputFotos.files = dt.files;
    } catch { /* navegador sem DataTransfer: o envio usa o array `fotos` */ }
  }

  function renderizarFotos(aviso) {
    listaFotos.querySelectorAll("img").forEach((img) => URL.revokeObjectURL(img.src));
    listaFotos.replaceChildren();
    fotos.forEach((foto, i) => {
      const li = document.createElement("li");
      li.className = "miniatura";
      li.dataset.id = foto.id;

      if (foto.file.type === "image/heic" || foto.file.type === "image/heif") {
        const span = document.createElement("span");
        span.className = "miniatura__sem-previa";
        span.textContent = foto.file.name;   // HEIC não tem prévia na maioria dos navegadores
        li.append(span);
      } else {
        const img = document.createElement("img");
        img.src = URL.createObjectURL(foto.file);
        img.alt = `Foto ${i + 1}: ${foto.file.name}`;
        li.append(img);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "miniatura__remover";
      btn.setAttribute("aria-label", `Remover foto ${i + 1} (${foto.file.name})`);
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      btn.addEventListener("click", () => removerFoto(foto.id));
      li.append(btn);

      listaFotos.append(li);
    });

    const n = fotos.length;
    const base = n === 0 ? "Nenhuma foto adicionada."
      : `${n} ${n === 1 ? "foto adicionada" : "fotos adicionadas"} de ${MAX_FOTOS}.`;
    statusFotos.textContent = aviso ? `${base} ${aviso}` : base;
    statusFotos.classList.toggle("erro", Boolean(aviso));
  }

  function removerFoto(id) {
    const i = fotos.findIndex((f) => f.id === id);
    if (i === -1) return;
    const nome = fotos[i].file.name;
    fotos.splice(i, 1);
    sincronizarInput();
    renderizarFotos();
    statusFotos.textContent = `Foto “${nome}” removida. ${statusFotos.textContent}`;
    // Foco vai para a próxima miniatura, ou para o botão de adicionar.
    const proximo = listaFotos.querySelectorAll(".miniatura__remover")[Math.min(i, fotos.length - 1)];
    (proximo || inputFotos).focus();
  }

  inputFotos.addEventListener("change", () => {
    // O input acabou de ser substituído pela seleção nova; junta com as anteriores.
    const novas = [...inputFotos.files];
    const recusadas = [];
    for (const file of novas) {
      const tipoOk = TIPOS_FOTO.includes(file.type) || /\.(heic|heif)$/i.test(file.name);
      if (!tipoOk) { recusadas.push(`“${file.name}” não é JPG, PNG ou HEIC`); continue; }
      if (file.size > MAX_BYTES) { recusadas.push(`“${file.name}” tem ${tamanhoLegivel(file.size)} (máximo 10 MB)`); continue; }
      if (fotos.length >= MAX_FOTOS) { recusadas.push(`limite de ${MAX_FOTOS} fotos atingido`); break; }
      if (fotos.some((f) => f.file.name === file.name && f.file.size === file.size)) continue; // repetida
      fotos.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()), file });
    }
    sincronizarInput();
    renderizarFotos(recusadas.length ? `Não adicionamos: ${recusadas.join("; ")}.` : "");
  });

  // ---------- envio ----------
  let enviando = false;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (enviando) return;

    const erros = [];
    Object.keys(regras).forEach((nome) => {
      const msg = validarCampo(nome);
      if (msg) erros.push({ nome, msg });
    });

    if (erros.length) {
      resumoLista.replaceChildren(...erros.map(({ nome, msg }) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        const alvo = nome === "tipo" ? form.querySelector('input[name="tipo"]') : form.elements[nome];
        a.href = `#${alvo.id || "tipo"}`;
        a.textContent = msg;
        a.addEventListener("click", (ev) => { ev.preventDefault(); alvo.focus(); });
        li.append(a);
        return li;
      }));
      resumo.querySelector(".resumo-erros__titulo").textContent =
        erros.length === 1 ? "Falta corrigir 1 campo" : `Falta corrigir ${erros.length} campos`;
      resumo.hidden = false;
      resumo.focus();
      return;
    }
    resumo.hidden = true;

    enviando = true;
    botao.setAttribute("aria-disabled", "true");
    botao.classList.add("carregando");
    botao.textContent = "Enviando…";

    try {
      const dados = new FormData(form);
      dados.delete("fotos");
      fotos.forEach((f) => dados.append("fotos", f.file));
      dados.set("cpf", digitos(dados.get("cpf")));
      dados.set("telefone", digitos(dados.get("telefone")));

      const { protocolo } = await enviarSinistro(dados);

      document.getElementById("sucesso-protocolo").textContent = protocolo;
      document.getElementById("sucesso-email").textContent = form.email.value.trim();
      form.hidden = true;
      document.querySelector(".aviso").hidden = true;
      const sucesso = document.getElementById("sucesso");
      sucesso.hidden = false;
      sucesso.focus();
      window.scrollTo({ top: 0 });
    } catch {
      resumoLista.replaceChildren();
      resumo.querySelector(".resumo-erros__titulo").textContent =
        "Não conseguimos enviar. Confira a internet e toque em “Enviar” de novo. Seus dados e fotos continuam aqui.";
      resumo.hidden = false;
      resumo.focus();
    } finally {
      enviando = false;
      botao.removeAttribute("aria-disabled");
      botao.classList.remove("carregando");
      botao.textContent = "Enviar aviso de sinistro";
    }
  });

  // TROCAR pela chamada real à API. Deve devolver { protocolo } ou lançar erro.
  async function enviarSinistro(dados) {
    // Exemplo: const r = await fetch("/api/sinistros", { method: "POST", body: dados });
    //          if (!r.ok) throw new Error(r.status); return r.json();
    await new Promise((r) => setTimeout(r, 1200));
    return { protocolo: "DEMO-000000" };
  }

  atualizarContador();
})();
