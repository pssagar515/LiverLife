(() => {
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
  const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  const CATALOG = {
    single: {
      id: 'single',
      name: 'Liver Life — Single',
      detail: '1 bottle',
      price: 649,
      thumb: 'assets/img/bottle-single-thumb.jpg',
    },
    combo: {
      id: 'combo',
      name: 'Liver Life — Combo',
      detail: '2 bottles · save ₹199',
      price: 1099,
      thumb: 'assets/img/bottle-combo-thumb.jpg',
    },
  };

  /* Set your Razorpay publishable key to take live/test payments.
     Leave empty to use local demo checkout (order still completes in the UI). */
  const RAZORPAY_KEY_ID = '';
  const STORE_EMAIL = 'orders@nayajeevan.example';
  const CART_KEY = 'liverlife_cart';
  const DETAILS_KEY = 'liverlife_checkout_details';

  /* ---------- nav ---------- */
  const nav = qs('[data-nav]');
  const mobileNav = qs('[data-mobile-nav]');
  const menuBtn = qs('[data-menu-toggle]');
  const sectionIds = ['benefits', 'shop', 'composition', 'reviews', 'faq'];

  function setMenuOpen(open) {
    document.body.classList.toggle('nav-open', open);
    menuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (mobileNav) mobileNav.hidden = !open;
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const onScroll = () => nav?.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  menuBtn?.addEventListener('click', () => {
    setMenuOpen(!document.body.classList.contains('nav-open'));
  });

  qs('[data-menu-close]')?.addEventListener('click', closeMenu);

  qsa('[data-mobile-nav] a').forEach((a) => {
    a.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) closeMenu();
  });

  function syncActiveNav() {
    const marker = window.scrollY + (nav?.offsetHeight || 64) + 24;
    let current = '';
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.offsetTop <= marker) current = id;
    }
    qsa('.nav-links a, .mobile-nav-panel > a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      a.classList.toggle('is-active', current !== '' && href === `#${current}`);
    });
  }

  window.addEventListener('scroll', syncActiveNav, { passive: true });
  syncActiveNav();

  /* ---------- shop qty steppers ---------- */
  function shopQty(product) {
    return Math.max(1, Number(qs(`[data-qty="${product}"]`)?.textContent || 1));
  }

  function syncShopButtons() {
    qsa('[data-action="add-cart"]').forEach((btn) => {
      const product = btn.dataset.product;
      const qty = shopQty(product);
      const price = CATALOG[product].price * qty;
      const span = btn.querySelector('[data-btn-price]');
      if (span) span.textContent = inr(price);
    });
  }

  qsa('[data-action="qty"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const el = qs(`[data-qty="${btn.dataset.product}"]`);
      if (!el) return;
      el.textContent = String(Math.max(1, Number(el.textContent || 1) + Number(btn.dataset.delta || 0)));
      syncShopButtons();
    });
  });
  syncShopButtons();

  /* ---------- cart state ---------- */
  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function setCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
  }

  function cartCount(cart = getCart()) {
    return Object.values(cart).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }

  function orderTotals() {
    const cart = getCart();
    const lines = [];
    let itemTotal = 0;

    Object.entries(cart).forEach(([id, qtyRaw]) => {
      const product = CATALOG[id];
      const qty = Math.max(0, Math.floor(Number(qtyRaw) || 0));
      if (!product || qty < 1) return;
      const lineTotal = product.price * qty;
      itemTotal += lineTotal;
      lines.push({ ...product, qty, lineTotal, paid: lineTotal, due: 0 });
    });

    return { lines, itemTotal, paidOnline: itemTotal, qty: cartCount(cart) };
  }

  function addToCart(productId, qty = 1, { open = true } = {}) {
    const cart = getCart();
    cart[productId] = Math.max(1, (Number(cart[productId]) || 0) + qty);
    setCart(cart);
    if (open) openCart(1);
  }

  /* ---------- drawer UI ---------- */
  const backdrop = qs('#cartBackdrop');
  const drawer = qs('#cartDrawer');
  const stepLabel = qs('#drawerStepLabel');
  const fab = qs('#cartFab');
  const navBadge = qs('#navCartBadge');
  const fabBadge = qs('#cartBadge');

  const STEPS = {
    1: { el: qs('#drawerCartStep'), label: 'Your cart' },
    2: { el: qs('#drawerDetailsStep'), label: 'Delivery address' },
    3: { el: qs('#drawerPaymentStep'), label: 'Payment' },
    4: { el: qs('#drawerProcessingStep'), label: 'Confirming…' },
    5: { el: qs('#drawerSuccessStep'), label: 'Order confirmed' },
  };

  let currentStep = 1;

  function setStep(step) {
    currentStep = step;
    Object.entries(STEPS).forEach(([n, cfg]) => {
      if (!cfg.el) return;
      cfg.el.style.display = Number(n) === step ? '' : 'none';
    });
    if (stepLabel) stepLabel.textContent = STEPS[step]?.label || '';
    [1, 2, 3, 4].forEach((n) => {
      const dot = qs(`#progress${n}`);
      if (!dot) return;
      dot.classList.toggle('is-active', step === n || (n === 4 && step === 5));
      dot.classList.toggle('is-done', step > n || (n === 4 && step === 5));
    });
    if (step === 1) renderCart();
    if (step === 3) renderPayment();
  }

  function openCart(step = 1) {
    document.body.classList.add('drawer-open');
    backdrop?.classList.add('open');
    drawer?.classList.add('open');
    setStep(step);
  }

  function closeCart() {
    document.body.classList.remove('drawer-open');
    backdrop?.classList.remove('open');
    drawer?.classList.remove('open');
  }

  function renderCart() {
    const panel = qs('#drawerCartPanel');
    const totals = orderTotals();
    const count = totals.qty;

    if (navBadge) {
      navBadge.hidden = count < 1;
      navBadge.textContent = String(count);
    }
    if (fabBadge) fabBadge.textContent = String(count);
    fab?.classList.toggle('is-visible', count > 0);

    if (!panel) return;

    if (!totals.lines.length) {
      panel.innerHTML = `<p class="drawer-empty">Your cart is empty. Add a single bottle or the combo pack to continue.</p>`;
      qs('#drawerCheckoutBtn')?.setAttribute('disabled', 'true');
      qs('#drawerCartTotal') && (qs('#drawerCartTotal').textContent = inr(0));
      qs('#drawerSplitNote') && (qs('#drawerSplitNote').textContent = '');
      return;
    }

    qs('#drawerCheckoutBtn')?.removeAttribute('disabled');
    panel.innerHTML = totals.lines
      .map(
        (line) => `
      <div class="drawer-cart-product" data-line="${line.id}">
        <img src="${line.thumb}" alt="" width="70" height="70">
        <div class="drawer-product-info">
          <strong>${line.name}</strong>
          <span>${line.detail} · ${inr(line.price)} each</span>
          <div class="drawer-qty-row">
            <button type="button" class="drawer-qty-btn" data-action="cart-qty" data-product="${line.id}" data-delta="-1" aria-label="Decrease">−</button>
            <strong>${line.qty}</strong>
            <button type="button" class="drawer-qty-btn" data-action="cart-qty" data-product="${line.id}" data-delta="1" aria-label="Increase">+</button>
          </div>
          <button type="button" class="drawer-remove" data-action="cart-remove" data-product="${line.id}">Remove</button>
        </div>
        <div class="drawer-line-total">${inr(line.lineTotal)}</div>
      </div>`,
      )
      .join('');

    updatePayCopy();
  }

  function updatePayCopy() {
    const totals = orderTotals();
    const setText = (id, text) => {
      const el = qs(id);
      if (el) el.textContent = text;
    };

    setText('#drawerCartTotal', inr(totals.itemTotal));
    setText('#drawerSplitNote', `Pay ${inr(totals.itemTotal)} in full online · nothing due on delivery`);
    setText('#payFullTitle', `Pay ${inr(totals.itemTotal)} now · paid in full`);
    setText('#payFullCopy', `Order total ${inr(totals.itemTotal)}. Pay online by UPI, card, or netbanking. The courier collects nothing.`);
    setText(
      '#drawerPayNote',
      `🔒 ${RAZORPAY_KEY_ID ? 'Razorpay' : 'Checkout'} charges ${inr(totals.itemTotal)} now. Paid in full — nothing due on delivery.`,
    );
    const payBtn = qs('#payNowBtn');
    if (payBtn) payBtn.textContent = `Pay ${inr(totals.itemTotal)} to confirm order →`;
  }

  function renderPayment() {
    const totals = orderTotals();
    const mini = qs('#drawerMiniOrder');
    if (mini) {
      mini.innerHTML = `
        ${totals.lines
          .map(
            (line) =>
              `<div class="drawer-mini-row"><span>${line.name} × ${line.qty}</span><strong>${inr(line.lineTotal)}</strong></div>`,
          )
          .join('')}
        <div class="drawer-mini-row drawer-mini-total"><span>Order total</span><strong>${inr(totals.itemTotal)}</strong></div>
        <p class="drawer-mini-meta" style="margin:.55rem 0 0">Paid in full online · delivery in 4–6 business days.</p>
      `;
    }
    updatePayCopy();
    const warn = qs('#drawerDemoWarning');
    if (warn) warn.hidden = Boolean(RAZORPAY_KEY_ID);
  }

  function loadSavedDetails() {
    const form = qs('#drawerDetailsForm');
    if (!form) return;
    try {
      const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) || '{}');
      Object.entries(saved).forEach(([key, value]) => {
        if (form.elements[key]) form.elements[key].value = value;
      });
    } catch {
      /* ignore */
    }
  }

  function saveDetails(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    localStorage.setItem(DETAILS_KEY, JSON.stringify(data));
    return data;
  }

  function validateDetails(form) {
    let ok = true;
    qsa('.chk-input', form).forEach((input) => input.classList.remove('is-invalid'));
    qsa('[required]', form).forEach((input) => {
      if (!input.checkValidity()) {
        input.classList.add('is-invalid');
        ok = false;
      }
    });
    if (!ok) {
      qs('.chk-input.is-invalid', form)?.focus();
      qs('#drawerPinResult').textContent = 'Please fill the required fields correctly.';
    } else {
      qs('#drawerPinResult').textContent = '';
    }
    return ok;
  }

  function makeOrderId() {
    return `LL-${Date.now().toString().slice(-8)}`;
  }

  function showSuccess({ orderId, paymentId, paidOnline, name }) {
    const setText = (id, text) => {
      const el = qs(id);
      if (el) el.textContent = text;
    };
    setText('#successGreeting', `Thanks${name ? `, ${name.split(' ')[0]}` : ''}. Your Liver Life order is confirmed.`);
    setText('#successOrderId', orderId);
    setText(
      '#successOrderDate',
      new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    );
    setText('#successPaymentId', paymentId || '—');
    setText('#successPaymentStatus', 'Paid in full');
    setText('#successPaidNow', inr(paidOnline));
    setCart({});
    setStep(5);
  }

  async function startPayment() {
    const totals = orderTotals();
    if (!totals.lines.length) {
      setStep(1);
      return;
    }
    const details = JSON.parse(localStorage.getItem(DETAILS_KEY) || '{}');
    const amountPaise = Math.round(totals.paidOnline * 100);
    const orderId = makeOrderId();

    setStep(4);

    if (RAZORPAY_KEY_ID && window.Razorpay) {
      const rzp = new window.Razorpay({
        key: RAZORPAY_KEY_ID,
        amount: amountPaise,
        currency: 'INR',
        name: 'Liver Life',
        description: totals.lines.map((l) => `${l.name} × ${l.qty}`).join(', '),
        image: CATALOG.single.thumb,
        prefill: {
          name: details.name || '',
          email: details.email || '',
          contact: details.phone || '',
        },
        notes: {
          order_id: orderId,
          pay_mode: 'full',
          address: [details.house, details.street, details.city, details.state, details.pincode]
            .filter(Boolean)
            .join(', '),
        },
        theme: { color: '#0c3326' },
        handler(response) {
          showSuccess({
            orderId,
            paymentId: response.razorpay_payment_id,
            paidOnline: totals.paidOnline,
            name: details.name,
          });
        },
        modal: {
          ondismiss() {
            setStep(3);
          },
        },
      });
      rzp.open();
      return;
    }

    // Demo checkout when no Razorpay key is configured yet.
    await new Promise((r) => setTimeout(r, 900));
    showSuccess({
      orderId,
      paymentId: `demo_${orderId.toLowerCase()}`,
      paidOnline: totals.paidOnline,
      name: details.name,
    });
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const action = t.dataset.action;

    if (action === 'add-cart') {
      addToCart(t.dataset.product, shopQty(t.dataset.product));
      return;
    }
    if (action === 'open-cart') {
      closeMenu();
      openCart(cartCount() ? 1 : 1);
      return;
    }
    if (action === 'close-cart') {
      closeCart();
      return;
    }
    if (action === 'step') {
      const step = Number(t.dataset.step);
      if (step === 2 && !orderTotals().lines.length) return;
      if (step === 3) {
        /* payment only after address */
      }
      setStep(step);
      return;
    }
    if (action === 'cart-qty') {
      const cart = getCart();
      const id = t.dataset.product;
      cart[id] = Math.max(0, (Number(cart[id]) || 0) + Number(t.dataset.delta || 0));
      if (cart[id] < 1) delete cart[id];
      setCart(cart);
      return;
    }
    if (action === 'cart-remove') {
      const cart = getCart();
      delete cart[t.dataset.product];
      setCart(cart);
      return;
    }
    if (action === 'pay') {
      startPayment();
      return;
    }
    if (action === 'download-receipt') {
      const orderId = qs('#successOrderId')?.textContent || 'order';
      const blob = new Blob(
        [
          `Liver Life order confirmation\n`,
          `Order ID: ${orderId}\n`,
          `Amount paid: ${qs('#successPaidNow')?.textContent || ''}\n`,
          `Payment: ${qs('#successPaymentId')?.textContent || ''}\n`,
          `Contact: ${STORE_EMAIL}\n`,
        ],
        { type: 'text/plain' },
      );
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${orderId}.txt`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  });

  qs('#drawerDetailsForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateDetails(form)) return;
    saveDetails(form);
    setStep(3);
  });

  /* ---------- review lightbox ---------- */
  const lightbox = qs('[data-lightbox]');
  const lightboxImg = qs('[data-lightbox-img]');
  qsa('[data-review-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!lightbox || !lightboxImg) return;
      lightboxImg.src = btn.dataset.full || btn.querySelector('img')?.src || '';
      lightboxImg.alt = btn.querySelector('img')?.alt || 'Customer photo';
      lightbox.hidden = false;
      document.body.classList.add('lightbox-open');
    });
  });
  qsa('[data-lightbox-close]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!lightbox) return;
      lightbox.hidden = true;
      document.body.classList.remove('lightbox-open');
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (lightbox && !lightbox.hidden) {
      lightbox.hidden = true;
      document.body.classList.remove('lightbox-open');
      return;
    }
    if (document.body.classList.contains('drawer-open') && currentStep !== 4) closeCart();
  });

  /* ---------- scroll reveal ---------- */
  const reveals = qsa('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -8% 0px' },
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  const year = qs('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  loadSavedDetails();
  renderCart();
})();
