// Comportamento mínimo: máscaras, contador, prévia de fotos e validação acessível.
// Sem backend: o envio é simulado. Troque `enviar()` pela chamada real à API.
(function () {
  "use strict";

  const form = document.getElementById("form-sinistro");
  const resumo = document.getElementById("resumo-erros");
  const MAX_FOTOS = 10;
  const MAX_BYTES = 10 * 1024 * 1024;

  // ---------- Data: não aceita data futura ----------
  const data = document.getElementById("data");
  const hoje = new Date();
  const hojeISO = new Date(hoje.getTime() - hoje.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  data.max = hojeISO;

  // ---------- Máscaras ----------
  const soDigitos = (v) => v.replace(/\D/g, "");

  document.getElementById("cpf").addEventListener("input", (e) => {
    const d = soDigitos(e.target.value).slice(0, 11);
    e.target.value = d
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  });

  document.getElementById("telefone").addEventListener("input", (e) => {
    const d = soDigitos(e.target.value).slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    e.target.value = v;
  });

  function cpfValido(cpf) {
    const d = soDigitos(cpf);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (let t = 9; t < 11; t++) {
      let soma = 0;
      for (let i = 0; i < t; i++) soma += Number(d[i]) * (t + 1 - i);
      if (((soma * 10) % 11) % 10 !== Number(d[t])) return false;
    }
    return true;
  }

  // ---------- Contador da descrição ----------
  const descricao = document.getElementById("descricao");
  const contador = document.getElementById("descricao-contador");
  // Sem aria-live: o contador já está no aria-describedby e anunciar cada tecla atrapalha
  descricao.addEventListener("input", () => {
    contador.textContent = `${descricao.value.length} de ${descricao.maxLength} caracteres`;
  });

  // ---------- Fotos ----------
  const inputFotos = document.getElementById("fotos");
  const lista = document.getElementById("lista-fotos");
  const status = document.getElementById("fotos-status");
  const erroFotos = document.getElementById("fotos-erro");
  let fotos = []; // { id, file, url }
  let proximoId = 1;

  function sincronizarInput() {
    // Mantém input.files igual à lista visível (para envio nativo do form)
    if (typeof DataTransfer === "undefined") return;
    const dt = new DataTransfer();
    fotos.forEach((f) => dt.items.add(f.file));
    inputFotos.files = dt.files;
  }

  function renderFotos() {
    lista.replaceChildren();
    fotos.forEach((f, i) => {
      const li = document.createElement("li");
      li.className = "thumb";
      const img = document.createElement("img");
      img.src = f.url;
      img.alt = `Foto ${i + 1}: ${f.file.name}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb__remove";
      btn.setAttribute("aria-label", `Remover foto ${i + 1}`);
      btn.innerHTML = '<span aria-hidden="true">×</span>';
      btn.addEventListener("click", () => removerFoto(f.id, i));
      li.append(img, btn);
      lista.append(li);
    });
    const n = fotos.length;
    status.textContent = n === 0
      ? "Nenhuma foto adicionada."
      : `${n} ${n === 1 ? "foto adicionada" : "fotos adicionadas"} de ${MAX_FOTOS}.`;
    sincronizarInput();
  }

  function removerFoto(id, indice) {
    const f = fotos.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.url);
    fotos = fotos.filter((x) => x.id !== id);
    renderFotos();
    // Devolve o foco para um lugar previsível
    const botoes = lista.querySelectorAll(".thumb__remove");
    (botoes[Math.min(indice, botoes.length - 1)] || inputFotos).focus();
  }

  inputFotos.addEventListener("change", () => {
    const novos = Array.from(inputFotos.files).filter(
      (file) => !fotos.some((f) => f.file === file)
    );
    const recusadas = [];
    for (const file of novos) {
      if (!file.type.startsWith("image/")) { recusadas.push(`${file.name} não é imagem`); continue; }
      if (file.size > MAX_BYTES) { recusadas.push(`${file.name} passa de 10 MB`); continue; }
      if (fotos.length >= MAX_FOTOS) { recusadas.push(`limite de ${MAX_FOTOS} fotos atingido`); break; }
      fotos.push({ id: proximoId++, file, url: URL.createObjectURL(file) });
    }
    erroFotos.textContent = recusadas.length ? `Não adicionamos: ${recusadas.join("; ")}.` : "";
    if (fotos.length) {
      inputFotos.removeAttribute("aria-invalid");
      resumo.querySelector('a[href="#fotos"]')?.parentElement.remove();
      if (!resumo.querySelector("li")) resumo.hidden = true;
    }
    renderFotos();
  });

  // ---------- Validação ----------
  const regras = [
    { id: "nome", msg: (el) => el.value.trim().split(/\s+/).length < 2 ? "Informe nome e sobrenome." : "" },
    { id: "cpf", msg: (el) => !el.value ? "Informe seu CPF." : !cpfValido(el.value) ? "CPF inválido. Confira os 11 números." : "" },
    { id: "apolice", msg: (el) => !el.value.trim() ? "Informe o número da apólice ou a placa." : "" },
    { id: "telefone", msg: (el) => soDigitos(el.value).length < 10 ? "Informe o celular com DDD, por exemplo (11) 91234-5678." : "" },
    { id: "email", msg: (el) => !el.value ? "Informe seu e-mail." : !el.validity.valid ? "E-mail inválido. Exemplo: nome@email.com" : "" },
    {
      id: "grupo-tipo", erro: "tipo-erro", foco: () => form.querySelector('input[name="tipo"]'),
      msg: () => form.querySelector('input[name="tipo"]:checked') ? "" : "Escolha o tipo de sinistro.",
    },
    { id: "data", msg: (el) => !el.value ? "Informe a data do ocorrido." : el.value > hojeISO ? "A data não pode ser no futuro." : "" },
    {
      id: "descricao",
      msg: (el) => el.value.trim().length < 20 ? `Descreva com pelo menos 20 caracteres (faltam ${20 - el.value.trim().length}).` : "",
    },
    { id: "fotos", msg: () => fotos.length === 0 ? "Adicione pelo menos uma foto." : "" },
    { id: "declaracao", msg: (el) => el.checked ? "" : "Confirme que as informações são verdadeiras." },
  ];

  function validarCampo(r) {
    const el = document.getElementById(r.id);
    const erroEl = document.getElementById(r.erro || `${r.id}-erro`);
    const msg = r.msg(el);
    erroEl.textContent = msg;
    if (msg) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
    return msg;
  }

  // Só revalida campos que já mostram erro (não pune quem ainda está digitando).
  // Revalida durante a digitação, e não no blur: se a mensagem sumisse no blur, o layout
  // subiria entre o toque e a soltura do dedo e o toque cairia no elemento errado.
  regras.forEach((r) => {
    const el = document.getElementById(r.id);
    ["input", "change"].forEach((tipo) => el.addEventListener(tipo, () => {
      if (el.getAttribute("aria-invalid") !== "true") return;
      if (!validarCampo(r)) {
        // Tira do resumo o item corrigido; esconde o resumo quando não sobra nenhum
        resumo.querySelector(`a[href="#${r.id}"]`)?.parentElement.remove();
        if (!resumo.querySelector("li")) resumo.hidden = true;
      }
    }));
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const erros = regras
      .map((r) => ({ r, msg: validarCampo(r) }))
      .filter((x) => x.msg);

    const ul = resumo.querySelector("ul");
    ul.replaceChildren();
    resumo.querySelector("h2").textContent = "Corrija os campos abaixo para enviar";
    if (erros.length) {
      erros.forEach(({ r, msg }) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        const alvo = r.foco ? r.foco() : document.getElementById(r.id);
        a.href = `#${r.id}`;
        a.textContent = msg;
        a.addEventListener("click", (ev) => { ev.preventDefault(); alvo.focus(); });
        li.append(a);
        ul.append(li);
      });
      resumo.hidden = false;
      resumo.focus();
      return;
    }
    resumo.hidden = true;

    const botao = document.getElementById("enviar");
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    botao.textContent = "Enviando…";
    try {
      const protocolo = await enviar(new FormData(form));
      document.getElementById("protocolo").textContent = protocolo;
      document.getElementById("email-confirmacao").textContent = document.getElementById("email").value;
      form.hidden = true;
      document.querySelector(".intro").hidden = true;
      const ok = document.getElementById("sucesso");
      ok.hidden = false;
      ok.focus();
      window.scrollTo(0, 0);
    } catch {
      resumo.querySelector("ul").replaceChildren();
      resumo.querySelector("h2").textContent =
        "Não conseguimos enviar agora. Seus dados continuam preenchidos; verifique a conexão e tente de novo.";
      resumo.hidden = false;
      resumo.focus();
    } finally {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      botao.textContent = "Enviar aviso de sinistro";
    }
  });

  // Simulação do envio. Substitua por fetch("/api/sinistros", { method: "POST", body: formData }).
  function enviar(_formData) {
    return new Promise((resolve) =>
      setTimeout(() => resolve(`SIN-${Date.now().toString().slice(-8)}`), 900)
    );
  }
})();
