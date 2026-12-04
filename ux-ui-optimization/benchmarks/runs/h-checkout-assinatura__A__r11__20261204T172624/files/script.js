(() => {
  'use strict';

  // ---------- Configuração ----------
  // Valores em centavos para evitar erros de ponto flutuante.
  const PLANS = {
    monthly: { label: 'Plano Mensal', price: 1990, period: 'mês' },
    annual:  { label: 'Plano Anual',  price: 19104, period: 'ano' },
  };

  // Cupons de demonstração. Em produção, valide o cupom no servidor.
  const COUPONS = {
    BEMVINDO10: { type: 'percent', value: 10, description: '10% de desconto' },
    ANUAL30:    { type: 'percent', value: 30, description: '30% no plano anual', plans: ['annual'] },
    MENOS5:     { type: 'fixed',   value: 500, description: 'R$ 5,00 de desconto' },
  };

  const BRANDS = [
    { name: 'Amex',       re: /^3[47]/,                     lengths: [15],     cvv: 4, gaps: [4, 10] },
    { name: 'Elo',        re: /^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/, lengths: [16], cvv: 3 },
    { name: 'Hipercard',  re: /^(606282|3841)/,             lengths: [13, 16, 19], cvv: 3 },
    { name: 'Diners',     re: /^3(0[0-5]|[68])/,            lengths: [14],     cvv: 3, gaps: [4, 10] },
    { name: 'Visa',       re: /^4/,                         lengths: [13, 16, 19], cvv: 3 },
    { name: 'Mastercard', re: /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/, lengths: [16], cvv: 3 },
  ];

  // ---------- Elementos ----------
  const $ = (id) => document.getElementById(id);
  const form = $('checkout-form');
  const els = {
    number: $('card-number'),
    name: $('card-name'),
    expiry: $('card-expiry'),
    cvv: $('card-cvv'),
    cpf: $('cpf'),
    brand: $('card-brand'),
    coupon: $('coupon'),
    couponBtn: $('coupon-apply'),
    couponMsg: $('coupon-msg'),
    planLabel: $('sum-plan-label'),
    subtotal: $('sum-subtotal'),
    discountRow: $('sum-discount-row'),
    discountLabel: $('sum-discount-label'),
    discount: $('sum-discount'),
    total: $('sum-total'),
    renewal: $('sum-renewal'),
    submit: $('submit-btn'),
    formError: $('form-error'),
    success: $('success'),
    successText: $('success-text'),
  };

  const state = { plan: 'annual', coupon: null };
  const touched = new Set();

  // ---------- Utilitários ----------
  const brl = (cents) =>
    (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const digits = (s) => s.replace(/\D/g, '');

  function detectBrand(num) {
    return BRANDS.find((b) => b.re.test(num)) || null;
  }

  function luhn(num) {
    let sum = 0;
    let dbl = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = +num[i];
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  function validCPF(cpf) {
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const len of [9, 10]) {
      let sum = 0;
      for (let i = 0; i < len; i++) sum += +cpf[i] * (len + 1 - i);
      const check = ((sum * 10) % 11) % 10;
      if (check !== +cpf[len]) return false;
    }
    return true;
  }

  // ---------- Máscaras ----------
  function formatCardNumber(raw) {
    const brand = detectBrand(raw);
    const maxLen = brand ? Math.max(...brand.lengths) : 19;
    const num = raw.slice(0, maxLen);
    if (brand && brand.gaps) {
      const [a, b] = brand.gaps;
      return [num.slice(0, a), num.slice(a, b), num.slice(b)].filter(Boolean).join(' ');
    }
    return num.replace(/(\d{4})(?=\d)/g, '$1 ');
  }

  // Reaplica a máscara preservando a posição do cursor (conta dígitos antes dele).
  function applyMask(input, formatter) {
    const pos = input.selectionStart ?? input.value.length;
    const digitsBefore = digits(input.value.slice(0, pos)).length;
    const formatted = formatter(digits(input.value));
    input.value = formatted;
    let count = 0;
    let newPos = formatted.length;
    for (let i = 0; i < formatted.length; i++) {
      if (count === digitsBefore) { newPos = i; break; }
      if (/\d/.test(formatted[i])) count++;
    }
    if (document.activeElement === input) input.setSelectionRange(newPos, newPos);
  }

  const formatExpiry = (d) => {
    d = d.slice(0, 4);
    if (d.length === 1 && +d > 1) d = '0' + d; // "5" -> "05"
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };

  const formatCPF = (d) => {
    d = d.slice(0, 11);
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  };

  // ---------- Validação ----------
  const validators = {
    number() {
      const num = digits(els.number.value);
      if (!num) return 'Informe o número do cartão.';
      const brand = detectBrand(num);
      const lengths = brand ? brand.lengths : [13, 14, 15, 16, 17, 18, 19];
      if (!lengths.includes(num.length) || !luhn(num)) return 'Número de cartão inválido.';
      return '';
    },
    name() {
      const v = els.name.value.trim();
      if (!v) return 'Informe o nome impresso no cartão.';
      if (v.split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
      return '';
    },
    expiry() {
      const m = els.expiry.value.match(/^(\d{2})\/(\d{2})$/);
      if (!m) return 'Use o formato MM/AA.';
      const month = +m[1];
      const year = 2000 + +m[2];
      if (month < 1 || month > 12) return 'Mês inválido.';
      const now = new Date();
      const endOfMonth = new Date(year, month, 1); // primeiro dia do mês seguinte
      if (endOfMonth <= now) return 'Cartão vencido.';
      if (year > now.getFullYear() + 20) return 'Validade inválida.';
      return '';
    },
    cvv() {
      const v = digits(els.cvv.value);
      const brand = detectBrand(digits(els.number.value));
      const len = brand ? brand.cvv : null;
      if (!v) return 'Informe o CVV.';
      if (len ? v.length !== len : v.length < 3) return `O CVV deve ter ${len || 3} dígitos.`;
      return '';
    },
    cpf() {
      const v = digits(els.cpf.value);
      if (!v) return 'Informe o CPF do titular.';
      if (!validCPF(v)) return 'CPF inválido.';
      return '';
    },
  };

  function showFieldError(key, msg) {
    const input = els[key];
    const errEl = document.getElementById(input.getAttribute('aria-describedby'));
    errEl.textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function validateField(key) {
    const msg = validators[key]();
    showFieldError(key, msg);
    return !msg;
  }

  // ---------- Eventos dos campos ----------
  els.number.addEventListener('input', () => {
    applyMask(els.number, formatCardNumber);
    const brand = detectBrand(digits(els.number.value));
    els.brand.textContent = brand ? brand.name : '';
    els.cvv.maxLength = brand ? brand.cvv : 4;
    els.cvv.placeholder = brand && brand.cvv === 4 ? '1234' : '123';
    if (touched.has('number')) validateField('number');
    if (touched.has('cvv')) validateField('cvv');
  });
  els.expiry.addEventListener('input', (e) => {
    // Permite apagar a barra sem travar o campo
    if (e.inputType === 'deleteContentBackward' && /^\d{2}$/.test(els.expiry.value)) return;
    applyMask(els.expiry, formatExpiry);
    if (touched.has('expiry')) validateField('expiry');
  });
  els.cvv.addEventListener('input', () => {
    els.cvv.value = digits(els.cvv.value);
    if (touched.has('cvv')) validateField('cvv');
  });
  els.cpf.addEventListener('input', () => {
    applyMask(els.cpf, formatCPF);
    if (touched.has('cpf')) validateField('cpf');
  });
  els.name.addEventListener('input', () => {
    if (touched.has('name')) validateField('name');
  });

  // Valida ao sair do campo (só depois que o usuário digitou algo)
  Object.keys(validators).forEach((key) => {
    els[key].addEventListener('blur', () => {
      if (!els[key].value && !touched.has(key)) return;
      touched.add(key);
      validateField(key);
    });
  });

  // ---------- Plano ----------
  form.querySelectorAll('input[name="plan"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      state.plan = radio.value;
      // Cupom pode não valer para o novo plano
      if (state.coupon && !couponAppliesTo(state.coupon, state.plan)) {
        setCouponMsg(`O cupom ${state.coupon.code} não vale para este plano e foi removido.`, 'err');
        state.coupon = null;
        els.coupon.disabled = false;
        els.couponBtn.disabled = false;
      }
      render();
    });
  });

  // ---------- Cupom ----------
  function couponAppliesTo(coupon, plan) {
    return !coupon.plans || coupon.plans.includes(plan);
  }

  function setCouponMsg(text, kind, withRemove = false) {
    els.couponMsg.className = `coupon-msg ${kind || ''}`;
    els.couponMsg.textContent = text;
    if (withRemove) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'link-btn';
      btn.textContent = 'Remover';
      btn.addEventListener('click', removeCoupon);
      els.couponMsg.appendChild(btn);
    }
  }

  function removeCoupon() {
    state.coupon = null;
    els.coupon.value = '';
    els.coupon.disabled = false;
    els.couponBtn.disabled = false;
    setCouponMsg('', '');
    render();
    els.coupon.focus();
  }

  function applyCoupon() {
    const code = els.coupon.value.trim().toUpperCase();
    if (!code) {
      setCouponMsg('Digite um código de cupom.', 'err');
      return;
    }
    const coupon = COUPONS[code];
    if (!coupon) {
      setCouponMsg('Cupom inválido ou expirado.', 'err');
      return;
    }
    if (!couponAppliesTo(coupon, state.plan)) {
      setCouponMsg('Este cupom só vale para o plano anual.', 'err');
      return;
    }
    state.coupon = { code, ...coupon };
    els.coupon.value = code;
    els.coupon.disabled = true;
    els.couponBtn.disabled = true;
    setCouponMsg(`Cupom ${code} aplicado: ${coupon.description}.`, 'ok', true);
    render();
  }

  els.couponBtn.addEventListener('click', applyCoupon);
  els.coupon.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); }
  });

  // ---------- Resumo ----------
  function calcTotals() {
    const plan = PLANS[state.plan];
    let discount = 0;
    const c = state.coupon;
    if (c) {
      discount = c.type === 'percent' ? Math.round(plan.price * c.value / 100) : c.value;
      discount = Math.min(discount, plan.price);
    }
    return { plan, subtotal: plan.price, discount, total: plan.price - discount };
  }

  function render() {
    const { plan, subtotal, discount, total } = calcTotals();
    els.planLabel.textContent = plan.label;
    els.subtotal.textContent = brl(subtotal);
    els.discountRow.hidden = !discount;
    els.discountLabel.textContent = state.coupon ? `Cupom ${state.coupon.code}` : 'Cupom';
    els.discount.textContent = `− ${brl(discount)}`;
    els.total.textContent = brl(total);

    const next = new Date();
    if (state.plan === 'annual') next.setFullYear(next.getFullYear() + 1);
    else next.setMonth(next.getMonth() + 1);
    const when = next.toLocaleDateString('pt-BR');
    els.renewal.textContent = discount
      ? `Desconto válido na primeira cobrança. Renova em ${when} por ${brl(subtotal)}/${plan.period}.`
      : `Renova automaticamente em ${when} por ${brl(subtotal)}/${plan.period}.`;
  }

  // ---------- Envio ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.formError.textContent = '';

    const keys = Object.keys(validators);
    keys.forEach((k) => touched.add(k));
    const results = keys.map((k) => validateField(k));
    if (results.includes(false)) {
      els[keys[results.indexOf(false)]].focus();
      els.formError.textContent = 'Corrija os campos destacados para continuar.';
      return;
    }

    setLoading(true);
    try {
      // Em produção: tokenize o cartão com o SDK do seu gateway (Stripe, Pagar.me, Mercado Pago etc.)
      // e envie apenas o token + plano + cupom para o seu backend. Nunca envie o número do cartão
      // para o seu próprio servidor.
      await fakePayment();
      const { plan, total } = calcTotals();
      els.successText.textContent =
        `Você assinou o ${plan.label} do Granix Premium. Cobramos ${brl(total)} no cartão final ${digits(els.number.value).slice(-4)}.`;
      els.success.hidden = false;
      els.success.querySelector('.success-card').focus();
    } catch (err) {
      els.formError.textContent = err.message;
    } finally {
      setLoading(false);
    }
  });

  function setLoading(on) {
    els.submit.disabled = on;
    els.submit.classList.toggle('loading', on);
    els.submit.querySelector('.btn-label').textContent = on ? 'Processando…' : 'Assinar agora';
  }

  function fakePayment() {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Simula recusa para o cartão de teste 4000 0000 0000 0002
        if (digits(els.number.value) === '4000000000000002') {
          reject(new Error('Pagamento recusado pelo banco emissor. Tente outro cartão.'));
        } else {
          resolve();
        }
      }, 1400);
    });
  }

  render();
})();
