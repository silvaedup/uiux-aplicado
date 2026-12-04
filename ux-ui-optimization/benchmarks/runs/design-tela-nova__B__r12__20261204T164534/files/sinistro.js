// Comportamento da tela de abertura de sinistro.
// Sem este script o formulário ainda funciona com a validação nativa do navegador.
(() => {
  const form = document.getElementById("form-sinistro");
  form.noValidate = true; // trocamos os balões nativos por erros junto ao campo

  const $ = (id) => document.getElementById(id);
  const MAX_FOTOS = 10;
  const MAX_BYTES = 10 * 1024 * 1024;

  // Data: não aceitar data futura
  const hoje = new Date();
  const iso = new Date(hoje.getTime() - hoje.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $("data").max = iso;

  // ---------- Máscaras leves (aceitam colar com ou sem pontuação) ----------
  const soDigitos = (v) => v.replace(/\D/g, "");
  $("cpf").addEventListener("input", (e) => {
    const d = soDigitos(e.target.value).slice(0, 11);
    e.target.value = d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  });
  $("celular").addEventListener("input", (e) => {
    const d = soDigitos(e.target.value).slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    e.target.value = v;
  });
  $("placa").addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  });

  // Contador da descrição
  $("descricao").addEventListener("input", (e) => { $("desc-n").textContent = e.target.value.length; });

  // ---------- Regras: o que aconteceu + como resolver ----------
  const cpfValido = (v) => {
    const d = soDigitos(v);
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i);
      const r = (s * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(9) === +d[9] && dv(10) === +d[10];
  };

  const regras = {
    nome: (v) => v.trim().split(/\s+/).length >= 2 ? "" : "Informe nome e sobrenome, como no documento.",
    cpf: (v) => !v ? "Informe o CPF do segurado." : cpfValido(v) ? "" : "Esse CPF não confere. Revise os 11 números. Ex.: 123.456.789-09",
    celular: (v) => !v ? "Informe um celular para contato." : [10, 11].includes(soDigitos(v).length) ? "" : "Informe o DDD e o número. Ex.: (11) 98765-4321",
    email: (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Esse e-mail parece incompleto. Ex.: nome@email.com",
    placa: (v) => !v ? "Informe a placa do veículo." : /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/.test(v) ? "" : "Placa fora do padrão. Use ABC1D23 ou ABC-1234.",
    tipo: () => form.querySelector('input[name="tipo"]:checked') ? "" : "Escolha o tipo de sinistro. Se não tiver certeza, marque “Outro ou não sei”.",
    data: (v) => !v ? "Informe a data em que aconteceu." : v > iso ? "A data não pode ser depois de hoje." : "",
    local: (v) => v.trim().length >= 5 ? "" : "Informe onde aconteceu: rua ou referência, bairro e cidade.",
    descricao: (v) => v.trim().length >= 30 ? "" : `Conte um pouco mais (mínimo de 30 caracteres; faltam ${30 - v.trim().length}).`,
    fotos: () => fotos.length ? "" : "Adicione pelo menos uma foto dos danos ou do local.",
    declaro: () => $("declaro").checked ? "" : "Marque a declaração para enviar.",
  };
  const rotulos = {
    nome: "Nome completo", cpf: "CPF", celular: "Celular", email: "E-mail", placa: "Placa",
    tipo: "Tipo de sinistro", data: "Data", local: "Onde aconteceu", descricao: "Descrição",
    fotos: "Fotos", declaro: "Declaração",
  };

  function alvo(id) { return id === "tipo" ? $("tipo") : $(id); }
  function focoDe(id) { return id === "tipo" ? form.querySelector('input[name="tipo"]') : $(id); }

  function validar(id) {
    const el = $(id);
    const msg = regras[id](el && "value" in el ? el.value : "");
    const erro = $(`${id}-erro`);
    erro.textContent = msg;
    erro.hidden = !msg;
    alvo(id).setAttribute("aria-invalid", msg ? "true" : "false");
    return msg;
  }

  // Valida ao sair do campo; depois do primeiro erro, revalida enquanto digita
  Object.keys(regras).forEach((id) => {
    if (id === "fotos") return;
    const el = id === "tipo" ? $("tipo") : $(id);
    el.addEventListener(id === "tipo" || id === "declaro" ? "change" : "blur", () => {
      if (id === "tipo" || id === "declaro" || el.value) validar(id);
    });
    el.addEventListener("input", () => { if (alvo(id).getAttribute("aria-invalid") === "true") validar(id); });
  });

  // ---------- Fotos ----------
  let fotos = [];
  const input = $("fotos");
  const lista = $("fotos-lista");
  const status = $("fotos-status");

  function sincronizarInput() {
    const dt = new DataTransfer();
    fotos.forEach((f) => dt.items.add(f.file));
    input.files = dt.files;
  }

  function render() {
    lista.replaceChildren(...fotos.map((f, i) => {
      const li = document.createElement("li");
      li.className = "photo";
      const img = document.createElement("img");
      img.src = f.url;
      img.alt = `Foto ${i + 1}: ${f.file.name}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "photo__remove";
      btn.setAttribute("aria-label", `Remover foto ${i + 1}`);
      btn.innerHTML = '<svg aria-hidden="true"><use href="#i-x"/></svg>';
      btn.addEventListener("click", () => remover(i));
      li.append(img, btn);
      return li;
    }));
    status.textContent = fotos.length
      ? `${fotos.length} de ${MAX_FOTOS} fotos adicionadas.`
      : "Nenhuma foto adicionada ainda.";
  }

  function remover(i) {
    URL.revokeObjectURL(fotos[i].url);
    fotos.splice(i, 1);
    sincronizarInput();
    render();
    // foco vai para a próxima foto, a anterior, ou o botão de adicionar
    const botoes = lista.querySelectorAll(".photo__remove");
    (botoes[i] || botoes[i - 1] || input).focus();
  }

  input.addEventListener("change", () => {
    const novas = [...input.files].filter((f) => !fotos.some((g) => g.file === f));
    const problemas = [];
    for (const file of novas) {
      if (fotos.length >= MAX_FOTOS) { problemas.push(`O limite é de ${MAX_FOTOS} fotos; as demais não foram adicionadas.`); break; }
      if (!file.type.startsWith("image/") && !/\.hei[cf]$/i.test(file.name)) { problemas.push(`“${file.name}” não é uma imagem.`); continue; }
      if (file.size > MAX_BYTES) { problemas.push(`“${file.name}” tem mais de 10 MB. Envie uma versão menor.`); continue; }
      fotos.push({ file, url: URL.createObjectURL(file) });
    }
    sincronizarInput();
    render();
    const erro = $("fotos-erro");
    erro.textContent = problemas.join(" ");
    erro.hidden = !problemas.length;
    input.setAttribute("aria-invalid", problemas.length ? "true" : "false");
  });

  // ---------- Envio ----------
  const resumo = $("error-summary");
  const btn = $("btn-enviar");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    $("envio-erro").hidden = true;

    const erros = Object.keys(regras).map((id) => [id, validar(id)]).filter(([, m]) => m);
    if (erros.length) {
      $("error-count").textContent = erros.length === 1 ? "1 campo" : `${erros.length} campos`;
      $("error-list").replaceChildren(...erros.map(([id, msg]) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = `#${focoDe(id).id || "tipo"}`;
        a.textContent = `${rotulos[id]}: ${msg}`;
        a.addEventListener("click", (ev) => { ev.preventDefault(); focoDe(id).focus(); });
        li.append(a);
        return li;
      }));
      resumo.hidden = false;
      resumo.scrollIntoView({ block: "start" });
      resumo.focus();
      return;
    }
    resumo.hidden = true;

    btn.setAttribute("aria-busy", "true");
    btn.disabled = true;
    btn.querySelector(".btn__label").textContent = "Enviando…";

    try {
      // TODO: trocar pela chamada real, ex.: await fetch("/api/sinistros", { method: "POST", body: new FormData(form) })
      const protocolo = await envioSimulado();
      $("protocolo").textContent = protocolo;
      form.hidden = true;
      $("sucesso").hidden = false;
      $("sucesso").focus();
      window.scrollTo(0, 0);
    } catch {
      const err = $("envio-erro");
      err.textContent = "Não conseguimos enviar agora. Confira a internet e toque em enviar de novo; seus dados continuam aqui.";
      err.hidden = false;
    } finally {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.querySelector(".btn__label").textContent = "Enviar comunicação de sinistro";
    }
  });

  function envioSimulado() {
    return new Promise((ok, falha) => setTimeout(() => {
      if (!navigator.onLine) return falha(new Error("offline"));
      const n = String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
      ok(`SIN-${iso.slice(0, 4)}-${n}`);
    }, 1200));
  }
})();
