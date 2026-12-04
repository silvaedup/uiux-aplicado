(() => {
  'use strict';

  /* ---------- Configuração ---------- */

  // Valores em centavos para evitar erros de ponto flutuante.
  const PLANS = {
    monthly: { label: 'Plano Mensal', price: 1990, period: 'mês' },
    yearly:  { label: 'Plano Anual',  price: 17990, period: 'ano' },
  };

  // Cupons de demonstração. Em produção a validação PRECISA acontecer no servidor.
  const COUPONS = {
    BEMVINDO10: { type: 'percent', value: 10, desc: '10% de desconto' },
    ANUAL20:    { type: 'percent', value: 20, desc: '20% no plano anual', plans: ['yearly'] },
    MENOS5:     { type: 'fixed',   value: 500, desc: 'R$ 5,00 de desconto' },
  };

  /* ---------- Estado ---------- */

  const state = { plan: 'yearly', coupon: null };

  /* ---------- Elementos ---------- */

  const $ = (id) => document.getElementById(id);
  const form = $('checkout-form');
  const els = {
    number: $('card-number'),
    name: $('card-name'),
    expiry: $('card-expiry'),
    cvv: $('card-cvv'),
    cpf: $('cpf'),
    brand: $('card-brand'),
    couponInput: $('coupon-input'),
    couponBtn: $('coupon-btn'),
    couponMsg: $('coupon-msg'),
    summaryPlan: $('summary-plan'),
    summarySubtotal: $('summary-subtotal'),
    discountLine: $('discount-line'),
    discountCode: $('discount-code'),
    summaryDiscount: $('summary-discount'),
    summaryTotal: $('summary-total'),
    summaryRenewal: $('summary-renewal'),
    submit: $('submit-btn'),
    success: $('success'),
    successText: $('success-text'),
    successClose: $('success-close'),
  };

  /* ---------- Utilidades ---------- */

  const brl = (cents) =>
    (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const onlyDigits = (s) => s.replace(/\D/g, '');

  // Reformata o campo mantendo o cursor na posição correta.
  function applyMask(input, formatter) {
    const caret = input.selectionStart ?? input.value.length;
    const digitsBeforeCaret = onlyDigits(input.value.slice(0, caret)).length;
    const formatted = formatter(onlyDigits(input.value));
    input.value = formatted;

    let pos = 0, seen = 0;
    while (pos < formatted.length && seen < digitsBeforeCaret) {
      if (/\d/.test(formatted[pos])) seen++;
      pos++;
    }
    input.setSelectionRange(pos, pos);
  }

  /* ---------- Cartão ---------- */

  const BRANDS = [
    { name: 'Elo', re: /^(4011(78|79)|43(1274|8935)|45(1416|7393|763[12])|50(4175|6699|67[0-7]\d|9\d{3})|627780|63(6297|6368)|650(0(3[1-35-9]|4\d|5[01])|4(0[5-9]|[1-3]\d)|4(8[5-9]|9\d)|5([0-2]\d|3[0-8]|4[1-9]|[5-8]\d|9[0-8])|7(0\d|1[0-8]|2[0-7])|9(0[1-9]|1\d|20))|651(6[5-7]\d)|655(0[0-9]|[1-4]\d|5[0-8]))/ },
    { name: 'Hipercard', re: /^(606282|3841)/ },
    { name: 'Amex', re: /^3[47]/, lengths: [15], cvv: 4 },
    { name: 'Visa', re: /^4/ },
    { name: 'Mastercard', re: /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/ },
  ];

  const detectBrand = (digits) => BRANDS.find((b) => b.re.test(digits)) || null;

  function formatCardNumber(digits) {
    const brand = detectBrand(digits);
    if (brand && brand.name === 'Amex') {
      digits = digits.slice(0, 15);
      return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10)].filter(Boolean).join(' ');
    }
    digits = digits.slice(0, 19);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  }

  function luhn(digits) {
    let sum = 0;
    let double = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = +digits[i];
      if (double) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      double = !double;
    }
    return sum % 10 === 0;
  }

  function formatExpiry(digits) {
    if (digits.length === 1 && +digits > 1) digits = '0' + digits; // "4" -> "04"
    digits = digits.slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }

  function formatCpf(digits) {
    digits = digits.slice(0, 11);
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }

  function isValidCpf(cpf) {
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    const check = (len) => {
      let sum = 0;
      for (let i = 0; i < len; i++) sum += +cpf[i] * (len + 1 - i);
      const rest = (sum * 10) % 11;
      return (rest === 10 ? 0 : rest) === +cpf[len];
    };
    return check(9) && check(10);
  }

  /* ---------- Validação ---------- */

  const validators = {
    number() {
      const d = onlyDigits(els.number.value);
      if (!d) return 'Informe o número do cartão.';
      const brand = detectBrand(d);
      const okLength = brand?.lengths ? brand.lengths.includes(d.length) : d.length >= 13 && d.length <= 19;
      if (!okLength || !luhn(d)) return 'Número de cartão inválido.';
      return '';
    },
    name() {
      const v = els.name.value.trim();
      if (!v) return 'Informe o nome impresso no cartão.';
      if (v.split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
      if (/\d/.test(v)) return 'O nome não deve conter números.';
      return '';
    },
    expiry() {
      const m = els.expiry.value.match(/^(\d{2})\/(\d{2})$/);
      if (!m) return 'Use o formato MM/AA.';
      const month = +m[1];
      const year = 2000 + +m[2];
      if (month < 1 || month > 12) return 'Mês inválido.';
      const now = new Date();
      const current = now.getFullYear() * 12 + now.getMonth() + 1;
      const exp = year * 12 + month;
      if (exp < current) return 'Cartão vencido.';
      if (year > now.getFullYear() + 20) return 'Ano inválido.';
      return '';
    },
    cvv() {
      const d = onlyDigits(els.cvv.value);
      const brand = detectBrand(onlyDigits(els.number.value));
      const len = brand?.cvv || 3;
      if (d.length !== len) return `O CVV deve ter ${len} dígitos.`;
      return '';
    },
    cpf() {
      const d = onlyDigits(els.cpf.value);
      if (!d) return 'Informe o CPF do titular.';
      if (!isValidCpf(d)) return 'CPF inválido.';
      return '';
    },
  };

  function validateField(key) {
    const input = els[key];
    const msg = validators[key]();
    const errorEl = document.getElementById(input.getAttribute('aria-describedby'));
    errorEl.textContent = msg;
    input.classList.toggle('invalid', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  /* ---------- Máscaras e eventos dos campos ---------- */

  els.number.addEventListener('input', () => {
    applyMask(els.number, formatCardNumber);
    const brand = detectBrand(onlyDigits(els.number.value));
    els.brand.textContent = brand ? brand.name : '';
    els.cvv.maxLength = brand?.cvv || 3;
    els.cvv.placeholder = brand?.cvv === 4 ? '1234' : '123';
  });
  els.expiry.addEventListener('input', () => applyMask(els.expiry, formatExpiry));
  els.cvv.addEventListener('input', () => { els.cvv.value = onlyDigits(els.cvv.value).slice(0, els.cvv.maxLength); });
  els.cpf.addEventListener('input', () => applyMask(els.cpf, formatCpf));

  Object.keys(validators).forEach((key) => {
    const input = els[key];
    // Valida ao sair do campo; se já estiver com erro, revalida enquanto digita.
    input.addEventListener('blur', () => { if (input.value) validateField(key); });
    input.addEventListener('input', () => { if (input.classList.contains('invalid')) validateField(key); });
  });

  /* ---------- Plano e resumo ---------- */

  function calcDiscount(subtotal) {
    const c = state.coupon && COUPONS[state.coupon];
    if (!c) return 0;
    const value = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : c.value;
    return Math.min(value, subtotal);
  }

  function render() {
    const plan = PLANS[state.plan];
    const discount = calcDiscount(plan.price);
    const total = plan.price - discount;

    els.summaryPlan.textContent = plan.label;
    els.summarySubtotal.textContent = brl(plan.price);
    els.discountLine.hidden = discount === 0;
    els.discountCode.textContent = state.coupon ? `(${state.coupon})` : '';
    els.summaryDiscount.textContent = `− ${brl(discount)}`;
    els.summaryTotal.textContent = brl(total);
    els.summaryRenewal.textContent = discount
      ? `Depois, ${brl(plan.price)}/${plan.period}. Cancele quando quiser.`
      : `Renova por ${brl(plan.price)}/${plan.period}. Cancele quando quiser.`;
  }

  form.addEventListener('change', (e) => {
    if (e.target.name !== 'plan') return;
    state.plan = e.target.value;

    // Se o cupom aplicado não vale para o novo plano, remove.
    const c = state.coupon && COUPONS[state.coupon];
    if (c?.plans && !c.plans.includes(state.plan)) {
      setCouponMsg(`O cupom ${state.coupon} vale apenas para o plano anual e foi removido.`, 'err');
      state.coupon = null;
      els.couponBtn.textContent = 'Aplicar';
      els.couponInput.disabled = false;
    }
    render();
  });

  /* ---------- Cupom ---------- */

  function setCouponMsg(text, type) {
    els.couponMsg.textContent = text;
    els.couponMsg.className = `coupon-msg ${type || ''}`;
  }

  function applyCoupon() {
    // Botão funciona como "Remover" quando há cupom aplicado.
    if (state.coupon) {
      state.coupon = null;
      els.couponInput.value = '';
      els.couponInput.disabled = false;
      els.couponBtn.textContent = 'Aplicar';
      setCouponMsg('');
      render();
      els.couponInput.focus();
      return;
    }

    const code = els.couponInput.value.trim().toUpperCase();
    if (!code) return setCouponMsg('Digite um código de cupom.', 'err');

    const c = COUPONS[code];
    if (!c) return setCouponMsg('Cupom inválido ou expirado.', 'err');
    if (c.plans && !c.plans.includes(state.plan)) {
      return setCouponMsg('Este cupom vale apenas para o plano anual.', 'err');
    }

    state.coupon = code;
    els.couponInput.value = code;
    els.couponInput.disabled = true;
    els.couponBtn.textContent = 'Remover';
    setCouponMsg(`Cupom aplicado: ${c.desc}.`, 'ok');
    render();
  }

  els.couponBtn.addEventListener('click', applyCoupon);
  els.couponInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); }
  });

  /* ---------- Envio ---------- */

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const keys = Object.keys(validators);
    const results = keys.map(validateField);
    const firstInvalid = keys[results.indexOf(false)];
    if (firstInvalid) {
      els[firstInvalid].focus();
      return;
    }

    els.submit.disabled = true;
    els.submit.innerHTML = '<span class="spinner" aria-hidden="true"></span>Processando…';

    // Simulação. Em produção, tokenize o cartão com o SDK do gateway
    // (Stripe, Pagar.me, Mercado Pago etc.) e envie apenas o token ao backend.
    // Nunca envie número/CVV do cartão para o seu próprio servidor.
    await new Promise((r) => setTimeout(r, 1600));

    const plan = PLANS[state.plan];
    const total = plan.price - calcDiscount(plan.price);
    els.successText.textContent =
      `${plan.label} ativado. Cobramos ${brl(total)} no cartão final ${onlyDigits(els.number.value).slice(-4)}. ` +
      `Você receberá o comprovante por e-mail.`;
    els.success.hidden = false;
    els.successClose.focus();

    els.submit.disabled = false;
    els.submit.innerHTML = '<span class="btn-label">Assinar agora</span>';
  });

  els.successClose.addEventListener('click', () => { els.success.hidden = true; });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.success.hidden) els.success.hidden = true;
  });

  render();
})();
