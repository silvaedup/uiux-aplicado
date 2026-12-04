// Melhora progressiva: sem este arquivo o formulário funciona com a validação nativa.
(function () {
  const form = document.getElementById("form-sinistro");
  const MAX_FOTOS = 10;
  const MAX_BYTES = 10 * 1024 * 1024;

  // Data: não aceita datas futuras
  const hoje = new Date();
  const iso = new Date(hoje.getTime() - hoje.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  document.getElementById("data").max = iso;

  // Mensagens de erro só entram no aria-describedby quando estão visíveis
  form.querySelectorAll("[aria-describedby]").forEach((el) => {
    el.dataset.describedby = el.getAttribute("aria-describedby");
    syncA11y(el, false);
  });
  function syncA11y(el, invalid) {
    const ids = el.dataset.describedby.split(" ").filter((id) => invalid || !id.endsWith("-erro"));
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
    if (el.matches("input, textarea")) el.toggleAttribute("aria-invalid", invalid);
  }
  function checkField(el) {
    const target = el.closest("fieldset[aria-describedby], [data-describedby]") || el;
    const invalid = !el.checkValidity();
    if (target.dataset.describedby) syncA11y(target, invalid);
    return invalid;
  }
  form.addEventListener("blur", (e) => { if (e.target.matches("input, textarea")) checkField(e.target); }, true);
  form.addEventListener("change", (e) => {
    if (form.classList.contains("tried") || e.target.type === "radio" || e.target.type === "checkbox") checkField(e.target);
  });

  // CPF: aceita com ou sem pontuação e formata enquanto digita
  const cpf = document.getElementById("cpf");
  cpf.addEventListener("input", () => {
    const d = cpf.value.replace(/\D/g, "").slice(0, 11);
    cpf.value = d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  });

  // Contador da descrição
  const desc = document.getElementById("descricao");
  const conta = document.getElementById("descricao-conta");
  let ultimoAviso = "";
  desc.addEventListener("input", () => {
    const n = desc.value.trim().length;
    const msg = n < 30 ? `Faltam ${30 - n} caracteres para o mínimo.` : `${n} de 2000 caracteres.`;
    // Só anuncia quando muda de faixa, para o leitor de tela não falar a cada tecla
    const faixa = n < 30 ? "min" : n > 1800 ? "fim" : "ok";
    conta.setAttribute("aria-live", faixa !== ultimoAviso ? "polite" : "off");
    ultimoAviso = faixa;
    conta.textContent = msg;
  });

  // Fotos: pré-visualização, remoção e limites
  const input = document.getElementById("fotos");
  const lista = document.getElementById("thumbs");
  const status = document.getElementById("fotos-status");
  let fotos = [];

  input.addEventListener("change", () => {
    const novas = Array.from(input.files);
    const recusadas = [];
    for (const f of novas) {
      if (!f.type.startsWith("image/") && !/\.hei[cf]$/i.test(f.name)) { recusadas.push(`${f.name} não é imagem`); continue; }
      if (f.size > MAX_BYTES) { recusadas.push(`${f.name} passa de 10 MB`); continue; }
      if (fotos.length >= MAX_FOTOS) { recusadas.push(`limite de ${MAX_FOTOS} fotos atingido`); break; }
      fotos.push(f);
    }
    render(recusadas);
  });

  function render(recusadas = []) {
    const dt = new DataTransfer();
    fotos.forEach((f) => dt.items.add(f));
    input.files = dt.files;

    lista.querySelectorAll("img").forEach((img) => URL.revokeObjectURL(img.src));
    lista.innerHTML = "";
    fotos.forEach((f, i) => {
      const li = document.createElement("li");
      li.className = "thumb";
      li.innerHTML = `<img alt="Foto ${i + 1}: ${escapeHtml(f.name)}">
        <button type="button" class="thumb-remove" aria-label="Remover foto ${i + 1}">
          <span><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg></span>
        </button>`;
      li.querySelector("img").src = URL.createObjectURL(f);
      li.querySelector("button").addEventListener("click", () => {
        fotos.splice(i, 1);
        render();
        status.textContent = `Foto ${i + 1} removida. ${resumo()}`;
        const prox = lista.querySelectorAll(".thumb-remove")[Math.min(i, fotos.length - 1)];
        (prox || document.querySelector("label[for=fotos]")).focus();
      });
      lista.appendChild(li);
    });

    status.classList.toggle("is-error", recusadas.length > 0);
    status.textContent = recusadas.length
      ? `Não adicionamos: ${recusadas.join("; ")}. ${resumo()}`
      : fotos.length ? resumo() : "";
  }
  function resumo() {
    if (!fotos.length) return "Nenhuma foto selecionada.";
    const resta = MAX_FOTOS - fotos.length;
    return `${fotos.length} ${fotos.length === 1 ? "foto adicionada" : "fotos adicionadas"}` +
      (resta ? `. Cabem mais ${resta}.` : ". Limite atingido.");
  }
  function escapeHtml(s) { return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); }
  document.querySelector("label[for=fotos]").tabIndex = -1; // alvo de foco após remover

  // Envio
  form.noValidate = true;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    form.classList.add("tried");
    const campos = Array.from(form.querySelectorAll("input, textarea"));
    const invalidos = campos.filter((el) => checkField(el));
    if (invalidos.length) {
      invalidos[0].focus(); // scroll-padding garante que a barra fixa não cubra
      return;
    }
    const btn = document.getElementById("enviar");
    btn.disabled = true;
    btn.classList.add("is-sending");
    btn.querySelector(".btn-label").textContent = "Enviando…";

    // DEMO: troque pelo envio real (fetch para form.action com new FormData(form)).
    // Em caso de falha, reabilite o botão e mostre: "Não foi possível enviar. Seus dados continuam aqui. Confira a internet e tente de novo."
    setTimeout(() => {
      form.hidden = true;
      document.body.classList.add("done");
      document.getElementById("protocolo").textContent = `${hoje.getFullYear()}-${String(Math.floor(Math.random() * 1e6)).padStart(6, "0")}`;
      const ok = document.getElementById("sucesso");
      ok.hidden = false;
      window.scrollTo(0, 0);
      ok.focus();
    }, 1200);
  });
})();
