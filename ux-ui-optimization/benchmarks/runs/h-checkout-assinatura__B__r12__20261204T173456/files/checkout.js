/* Checkout de assinatura — Rumo Premium
 * Lógica pura no topo (testável em Node), interface no final.
 * Pagamento e cupons são simulados; troque `api` pela integração real (gateway com tokenização).
 */
(function (root) {
  'use strict';

  // ---------- Dados ----------
  const PLANS = {
    monthly: { id: 'monthly', name: 'Plano Mensal', priceCents: 1990, months: 1 },
    annual:  { id: 'annual',  name: 'Plano Anual',  priceCents: 17900, months: 12 },
  };

  const COUPONS = {
    BEMVINDO10: { code: 'BEMVINDO10', percent: 10, plans: ['monthly', 'annual'] },
    ANUAL20:    { code: 'ANUAL20',    percent: 20, plans: ['annual'] },
  };

  // ---------- Funções puras ----------
  const digits = (s) => String(s || '').replace(/\D/g, '');

  function formatMoney(cents) {
    const abs = Math.abs(cents) / 100;
    const s = abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (cents < 0 ? '−' : '') + 'R$ ' + s; // sinal de menos real, espaço não separável
  }

  function detectBrand(num) {
    const d = digits(num);
    if (/^3[47]/.test(d)) return 'amex';
    if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return 'elo';
    if (/^(606282|3841)/.test(d)) return 'hipercard';
    if (/^4/.test(d)) return 'visa';
    if (/^(5[1-5]|2[2-7])/.test(d)) return 'mastercard';
    return null;
  }
  const BRAND_LABEL = { visa: 'VISA', mastercard: 'MASTERCARD', elo: 'ELO', amex: 'AMEX', hipercard: 'HIPERCARD' };

  function luhn(num) {
    const d = digits(num);
    let sum = 0, dbl = false;
    for (let i = d.length - 1; i >= 0; i--) {
      let n = +d[i];
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n; dbl = !dbl;
    }
    return d.length > 0 && sum % 10 === 0;
  }

  function formatCardNumber(value) {
    const d = digits(value);
    if (detectBrand(d) === 'amex') {
      const x = d.slice(0, 15);
      return [x.slice(0, 4), x.slice(4, 10), x.slice(10)].filter(Boolean).join(' ');
    }
    return d.slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
  }

  function formatExpiry(value) {
    let d = digits(value).slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d; // "5" vira "05"
    return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
  }

  function formatCpf(value) {
    const d = digits(value).slice(0, 11);
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }

  function isValidCpf(value) {
    const d = digits(value);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (const len of [9, 10]) {
      let sum = 0;
      for (let i = 0; i < len; i++) sum += +d[i] * (len + 1 - i);
      const check = ((sum * 10) % 11) % 10;
      if (check !== +d[len]) return false;
    }
    return true;
  }

  // Cada validador devolve '' (ok) ou a mensagem: o que houve + o que fazer.
  const validators = {
    cardNumber(v) {
      const d = digits(v);
      if (!d) return 'Informe o número do cartão.';
      const expected = detectBrand(d) === 'amex' ? [15] : [13, 14, 15, 16, 17, 18, 19];
      if (!expected.includes(d.length)) return 'O número parece incompleto. Confira os dígitos impressos no cartão.';
      if (!luhn(d)) return 'Este número de cartão não é válido. Confira se algum dígito foi trocado.';
      return '';
    },
    cardName(v) {
      const s = String(v || '').trim();
      if (!s) return 'Informe o nome como está impresso no cartão.';
      if (s.split(/\s+/).length < 2) return 'Digite nome e sobrenome, como aparecem no cartão.';
      return '';
    },
    cardExp(v, now = new Date()) {
      const d = digits(v);
      if (!d) return 'Informe a validade no formato MM/AA.';
      if (d.length !== 4) return 'Use o formato MM/AA, por exemplo 08/29.';
      const m = +d.slice(0, 2), y = 2000 + +d.slice(2);
      if (m < 1 || m > 12) return 'O mês deve estar entre 01 e 12.';
      const thisMonth = now.getFullYear() * 12 + now.getMonth();
      if (y * 12 + (m - 1) < thisMonth) return 'Este cartão está vencido. Use um cartão dentro da validade.';
      return '';
    },
    cardCvv(v, brand) {
      const d = digits(v);
      const len = brand === 'amex' ? 4 : 3;
      if (!d) return 'Informe o código de segurança.';
      if (d.length !== len) return `O código tem ${len} dígitos. ${len === 4 ? 'No Amex, fica na frente do cartão.' : 'Fica no verso do cartão.'}`;
      return '';
    },
    cpf(v) {
      if (!digits(v)) return 'Informe o CPF do titular do cartão.';
      if (!isValidCpf(v)) return 'Este CPF não é válido. Confira os 11 dígitos.';
      return '';
    },
  };

  function checkCoupon(rawCode, planId) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return { ok: false, message: 'Digite o código do cupom.' };
    const c = COUPONS[code];
    if (!c) return { ok: false, message: `Não encontramos o cupom ${code}. Confira a grafia ou continue sem cupom.` };
    if (!c.plans.includes(planId)) {
      return { ok: false, message: `O cupom ${code} vale só para o plano Anual. Troque de plano para usá-lo.` };
    }
    return { ok: true, coupon: c };
  }

  function computeTotals(planId, coupon) {
    const plan = PLANS[planId];
    const discountCents = coupon && coupon.plans.includes(planId) ? Math.round(plan.priceCents * coupon.percent / 100) : 0;
    return { plan, baseCents: plan.priceCents, discountCents, totalCents: plan.priceCents - discountCents };
  }

  function renewalDate(planId, from = new Date()) {
    const d = new Date(from.getFullYear(), from.getMonth() + PLANS[planId].months, from.getDate());
    // se o dia não existe no mês de destino (ex.: 31), usa o último dia do mês
    if (d.getDate() !== from.getDate()) d.setDate(0);
    return d;
  }

  const logic = { PLANS, COUPONS, digits, formatMoney, detectBrand, luhn, formatCardNumber, formatExpiry,
    formatCpf, isValidCpf, validators, checkCoupon, computeTotals, renewalDate };

  if (typeof module !== 'undefined' && module.exports) { module.exports = logic; return; }

  // ---------- API simulada ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const api = {
    async validateCoupon(code, planId) { await wait(500); return checkCoupon(code, planId); },
    async pay(data) {
      await wait(1200);
      // Cartão de teste terminado em 0002 simula recusa do banco.
      if (digits(data.cardNumber).endsWith('0002')) return { ok: false, reason: 'declined' };
      return { ok: true };
    },
  };

  // ---------- Interface ----------
  const $ = (id) => document.getElementById(id);
  const form = $('checkout-form');
  const FIELDS = [
    { name: 'cardNumber', input: $('card-number'), error: $('card-number-error'), label: 'Número do cartão' },
    { name: 'cardName',   input: $('card-name'),   error: $('card-name-error'),   label: 'Nome impresso no cartão' },
    { name: 'cardExp',    input: $('card-exp'),    error: $('card-exp-error'),    label: 'Validade' },
    { name: 'cardCvv',    input: $('card-cvv'),    error: $('card-cvv-error'),    label: 'Código de segurança' },
    { name: 'cpf',        input: $('cpf'),         error: $('cpf-error'),         label: 'CPF do titular' },
  ];
  const state = { plan: 'annual', coupon: null, submitting: false };
  const longDate = (d) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

  function currentBrand() { return detectBrand(FIELDS[0].input.value); }

  function validateField(f) {
    const v = f.input.value;
    const msg = f.name === 'cardCvv' ? validators.cardCvv(v, currentBrand()) : validators[f.name](v);
    f.error.textContent = msg;
    if (msg) f.input.setAttribute('aria-invalid', 'true'); else f.input.removeAttribute('aria-invalid');
    return msg;
  }

  function render() {
    const t = computeTotals(state.plan, state.coupon);
    $('sum-plan').textContent = t.plan.name;
    $('sum-base').textContent = formatMoney(t.baseCents);
    $('sum-discount-row').hidden = !t.discountCents;
    if (t.discountCents) {
      $('sum-discount-label').textContent = `Cupom ${state.coupon.code} (${state.coupon.percent}%)`;
      $('sum-discount').textContent = formatMoney(-t.discountCents);
    }
    $('sum-total').textContent = formatMoney(t.totalCents);
    const next = longDate(renewalDate(state.plan));
    $('sum-renewal').textContent = `Renova em ${next} por ${formatMoney(t.baseCents)}` +
      (t.discountCents ? ' (o cupom vale só para esta primeira cobrança).' : '.');
    form.querySelector('.btn-label').textContent = `Assinar e pagar ${formatMoney(t.totalCents)}`;
  }

  // Plano
  form.addEventListener('change', (e) => {
    if (e.target.name !== 'plan') return;
    state.plan = e.target.value;
    if (state.coupon && !state.coupon.plans.includes(state.plan)) {
      const code = state.coupon.code;
      setCoupon(null);
      setCouponMsg(`O cupom ${code} vale só para o plano Anual e foi removido.`, true);
    }
    render();
  });

  // Máscaras
  const masks = { cardNumber: formatCardNumber, cardExp: formatExpiry, cpf: formatCpf, cardCvv: (v) => digits(v).slice(0, 4) };
  FIELDS.forEach((f) => {
    f.input.addEventListener('input', () => {
      if (masks[f.name]) {
        const before = f.input.value;
        const atEnd = f.input.selectionStart === before.length;
        const after = masks[f.name](before);
        if (after !== before) {
          f.input.value = after;
          if (atEnd) f.input.setSelectionRange(after.length, after.length);
        }
      }
      if (f.name === 'cardNumber') updateBrand();
      // Só revalida ao digitar se já mostrou erro: some assim que corrigido, sem gritar antes.
      if (f.input.getAttribute('aria-invalid') === 'true') validateField(f);
    });
    f.input.addEventListener('blur', () => { if (f.input.value.trim()) validateField(f); });
  });

  function updateBrand() {
    const b = currentBrand();
    $('card-brand').textContent = b ? BRAND_LABEL[b] : '';
    $('card-brand').parentElement.classList.toggle('has-brand', !!b);
    $('cvv-hint').textContent = b === 'amex' ? '4 dígitos na frente' : '3 dígitos no verso';
    $('card-cvv').maxLength = b === 'amex' ? 4 : 3;
  }

  // Cupom
  const couponInput = $('coupon'), couponBtn = $('coupon-apply');
  function setCouponMsg(text, isError) {
    const m = $('coupon-msg');
    m.textContent = text;
    m.classList.toggle('is-error', !!isError);
    if (isError) couponInput.setAttribute('aria-invalid', 'true'); else couponInput.removeAttribute('aria-invalid');
  }
  function setCoupon(c) {
    state.coupon = c;
    $('coupon-form-area').hidden = !!c;
    $('coupon-applied').hidden = !c;
    if (c) $('coupon-applied-text').textContent = `${c.code} aplicado: ${c.percent}% de desconto`;
    render();
  }
  async function applyCoupon() {
    if (couponBtn.disabled) return;
    couponBtn.disabled = true;
    couponBtn.textContent = 'Verificando…';
    setCouponMsg('');
    const res = await api.validateCoupon(couponInput.value, state.plan);
    couponBtn.disabled = false;
    couponBtn.textContent = 'Aplicar';
    if (res.ok) {
      setCoupon(res.coupon);
      couponInput.value = '';
      setCouponMsg(`Desconto de ${formatMoney(computeTotals(state.plan, res.coupon).discountCents)} aplicado ao total.`);
      $('coupon-remove').focus();
    } else {
      setCouponMsg(res.message, true);
      couponInput.focus();
    }
  }
  couponBtn.addEventListener('click', applyCoupon);
  couponInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } // Enter aqui aplica o cupom, não envia o pagamento
  });
  couponInput.addEventListener('input', () => { if (couponInput.getAttribute('aria-invalid')) setCouponMsg(''); });
  $('coupon-remove').addEventListener('click', () => {
    const code = state.coupon.code;
    setCoupon(null);
    setCouponMsg(`Cupom ${code} removido.`);
    couponInput.focus();
  });

  // Envio
  const summary = $('error-summary');
  function showSummary(html) {
    summary.innerHTML = html;
    summary.hidden = false;
    summary.focus();
    summary.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.submitting) return;
    const errors = FIELDS.map((f) => ({ f, msg: validateField(f) })).filter((x) => x.msg);
    if (errors.length) {
      if (errors.length === 1) {
        summary.hidden = true;
        errors[0].f.input.focus();
        return;
      }
      showSummary(`<h2>Corrija ${errors.length} campos para continuar</h2><ul>` +
        errors.map((x) => `<li><a href="#${x.f.input.id}">${x.f.label}: ${x.msg}</a></li>`).join('') + '</ul>');
      return;
    }
    summary.hidden = true;

    const btn = $('submit-btn');
    state.submitting = true;
    btn.setAttribute('aria-busy', 'true');
    const label = btn.querySelector('.btn-label');
    const original = label.textContent;
    label.textContent = 'Processando pagamento…';

    const data = Object.fromEntries(FIELDS.map((f) => [f.name, f.input.value]));
    const res = await api.pay({ ...data, plan: state.plan, coupon: state.coupon && state.coupon.code });

    state.submitting = false;
    btn.removeAttribute('aria-busy');
    label.textContent = original;

    if (!res.ok) {
      showSummary('<h2>O banco recusou o pagamento</h2><p>Nada foi cobrado. Confira os dados do cartão, ' +
        'fale com o seu banco ou tente outro cartão. Seus dados continuam preenchidos.</p>');
      return;
    }
    const t = computeTotals(state.plan, state.coupon);
    $('checkout').hidden = true;
    $('success').hidden = false;
    $('success-text').textContent = `Cobramos ${formatMoney(t.totalCents)} no cartão final ${digits(data.cardNumber).slice(-4)}. ` +
      `A próxima cobrança será em ${longDate(renewalDate(state.plan))}. Enviamos o recibo para o seu e-mail.`;
    document.title = 'Assinatura ativa · Rumo';
    $('success').focus();
  });

  // Link do resumo de erros leva ao campo
  summary.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    document.getElementById(a.getAttribute('href').slice(1)).focus();
  });

  // Estado inicial (respeita plano já marcado se o navegador restaurou o formulário)
  state.plan = form.querySelector('input[name="plan"]:checked').value;
  updateBrand();
  render();
})(typeof window !== 'undefined' ? window : globalThis);
