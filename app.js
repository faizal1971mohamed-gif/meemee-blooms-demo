(() => {
  'use strict';

  /* ==================== CUSTOMER STOREFRONT (READ-ONLY CATALOG) ==================== */
  // Products, banner & store settings are controlled exclusively by the owner in admin.html
  const STORAGE_KEY = 'mb_demo';

  // Unga WhatsApp number inga podunga (91 + 10 digits), example: '919876543210'
  const OWNER_WHATSAPP = '';

  const SIZES = [
    { id: 'Mini', multiplier: 0.85 },
    { id: 'Standard', multiplier: 1 },
    { id: 'Deluxe', multiplier: 1.35 },
  ];

  const loadData = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const saved = loadData();
  const state = {
    currentScreen: 'splash', // 'splash' | 'home' | 'store' | 'order'
    prevScreen: 'home',
    category: 'all',
    searchQuery: '',
    slideIndex: 0,
    products: Array.isArray(saved?.products) ? saved.products : [],
    wishlist: Array.isArray(saved?.wishlist) ? saved.wishlist : [],
    wishlistSelected: new Set(Array.isArray(saved?.wishlist) ? saved.wishlist : []),
    cart: Array.isArray(saved?.cart) ? saved.cart : [],
    banner: saved?.banner || { image: '', title: '', pill: '' },
    boxes: Array.isArray(saved?.boxes) ? saved.boxes : [],
    settings: saved?.settings || { currency: '₹', whatsappNumber: '' },
    quickViewSize: 'Standard',
    quickViewProductId: null,
    splashTimer: null,
    carouselTimer: null,
    toastTimer: null,
  };

  const persistCustomerState = () => {
    try {
      const latest = loadData() || {};
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...latest,
          products: Array.isArray(latest.products) ? latest.products : state.products,
          banner: latest.banner || state.banner,
          settings: latest.settings || state.settings,
          wishlist: state.wishlist,
          cart: state.cart,
        })
      );
    } catch {
      // ignore storage issues
    }
  };

  const syncFromStorage = () => {
    const latest = loadData();
    if (!latest) return;
    state.products = Array.isArray(latest.products) ? latest.products : [];
    state.banner = latest.banner || { image: '', title: '', pill: '' };
    state.settings = latest.settings || { currency: '₹', whatsappNumber: '' };
    state.wishlist = state.wishlist.filter((id) => state.products.some((p) => p.id === id));
    state.cart = state.cart.filter((item) => state.products.some((p) => p.id === item.id));
    refreshCartPrices();
    state.boxes = Array.isArray(latest.boxes) ? latest.boxes : [];
    renderBoxes();
    renderBanners();
    renderHomeBest();
    renderStore();
    if (state.currentScreen === 'order') renderOrderSummary();
    if (!$('#sheet-wishlist').hidden) renderWishlistSheet();
    if (!$('#sheet-cart').hidden) renderCartSheet();
    updateBadges();
  };

  /* ==================== DOM HELPERS ==================== */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const formatMoney = (n) => `${state.settings.currency}${Number(n).toFixed(2).replace(/\.00$/, '')}`;
  const getProduct = (id) => state.products.find((p) => p.id === id);

  const refreshCartPrices = () => {
    state.cart.forEach((item) => {
      const product = getProduct(item.id);
      const size = SIZES.find((s) => s.id === item.size) || SIZES[1];
      if (product) item.price = Math.round(product.price * size.multiplier * 100) / 100;
    });
  };

  const escapeHtml = (str = '') =>
    String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const IMAGE_ICON_SVG = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2"/>
      <circle cx="8.5" cy="10" r="1.5"/>
      <path d="M21 15l-5-5L5 19"/>
    </svg>
  `;

  const showToast = (msg) => {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  };

  /* ==================== SPLASH FLOW (start -> end) ==================== */
  const startSplashSequence = () => {
    clearTimeout(state.splashTimer);
    const splash = $('#screen-splash');
    const shopBtn = $('#btn-shop-now');

    state.currentScreen = 'splash';
    splash.dataset.state = 'start';
    splash.classList.add('is-active');
    shopBtn.disabled = true;

    $('#app-header').hidden = true;
    $('#search-bar-wrap').hidden = true;
    $('#bottom-nav').hidden = true;
    $$('.screen').forEach((s) => {
      if (s.id !== 'screen-splash') s.classList.remove('is-active');
    });
    closeAllOverlays();

    state.splashTimer = setTimeout(() => {
      splash.dataset.state = 'end';
      shopBtn.disabled = false;
    }, 1000);
  };

  /* ==================== NAVIGATION ==================== */
  const navigateTo = (screen, options = {}) => {
    if (options.category) state.category = options.category;
    closeAllOverlays();

    if (state.currentScreen !== screen && state.currentScreen !== 'splash') {
      state.prevScreen = state.currentScreen;
    }
    state.currentScreen = screen;
    clearTimeout(state.splashTimer);

    $$('.screen').forEach((s) => s.classList.remove('is-active'));
    const target = $(`#screen-${screen}`);
    if (target) {
      target.classList.add('is-active');
      if (target.classList.contains('screen-scroll')) target.scrollTop = 0;
    }

    const showChrome = screen === 'home' || screen === 'store';
    $('#app-header').hidden = !showChrome;
    if (!showChrome) $('#search-bar-wrap').hidden = true;
    $('#bottom-nav').hidden = screen === 'splash';

    $$('.bottom-nav .nav-item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.nav === screen);
    });

    if (screen === 'home') {
      renderBanners();
      renderHomeBest();
    }
    if (screen === 'store') renderStore();
    if (screen === 'order') renderOrderSummary();
    updateBadges();
  };

  /* ==================== HERO BANNERS ==================== */
  const renderBanners = () => {
    const track = $('#carousel-track');
    const dots = $('#carousel-dots');

    const hasCustomBanner = state.banner.image || state.banner.title || state.banner.pill;
    const slides = [
      hasCustomBanner
        ? `
          <article class="carousel-slide" style="background: linear-gradient(135deg, #F5B82E 0%, #F9CD52 100%);">
            ${state.banner.image ? `<img src="${escapeHtml(state.banner.image)}" alt="" class="carousel-bg-img" />` : ''}
            ${
              state.banner.title || state.banner.pill
                ? `<div class="carousel-overlay">
                    ${state.banner.pill ? `<span class="carousel-pill">${escapeHtml(state.banner.pill)}</span>` : ''}
                    ${state.banner.title ? `<h2 class="carousel-title">${escapeHtml(state.banner.title)}</h2>` : ''}
                    <button type="button" class="carousel-cta" data-nav="store" data-category="all">Shop Now</button>
                  </div>`
                : ''
            }
          </article>
        `
        : '',
      // Slide 2, 3: admin la photo potta mattum kaattum
      ...(state.banner.slides || []).map((img) =>
        img ? `<article class="carousel-slide" style="background: linear-gradient(135deg, #F5B82E 0%, #F9CD52 100%);"><img src="${escapeHtml(img)}" alt="" class="carousel-bg-img" /></article>` : ''
      ),
    ].filter(Boolean);
    if (!slides.length) slides.push(`<article class="carousel-slide" style="background: linear-gradient(135deg, #F5B82E 0%, #F9CD52 100%);"></article>`);
    if (state.slideIndex >= slides.length) state.slideIndex = 0;

    track.innerHTML = slides.join('');
    dots.innerHTML = slides
      .map(
        (_, i) =>
          `<button type="button" class="dot ${i === state.slideIndex ? 'is-active' : ''}" data-slide="${i}" role="tab" aria-selected="${i === state.slideIndex}" aria-label="Slide ${i + 1}"></button>`
      )
      .join('');
    track.style.transform = `translateX(-${state.slideIndex * 100}%)`;
  };

  /* ==================== 5 CATEGORY BOXES ==================== */
  // index.html la irukka 5 tiles kulla admin save panna box-a podurom
  const renderBoxes = () => {
    $$('.category-tiles .cat-tile').forEach((tile, i) => {
      const box = state.boxes[i] || {};
      const sq = tile.querySelector('.cat-square');
      const defaults = ['All', 'Bouquets', 'Tulips', 'Mini', 'Gifts'];
      const icons = ['🌼', '💐', '🌷', '🌸', '🎁'];
      const category = box.category || tile.dataset.category;
      tile.dataset.category = category;
      tile.setAttribute('aria-label', box.label || category);
      sq.style.background = box.bgColor && box.bgColor !== '#f8cf5c' ? box.bgColor : '';
      sq.innerHTML = box.image
        ? `<img src="${escapeHtml(box.image)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" />`
        : `<span style="display:grid;place-items:center;height:100%;font-size:1.5rem">${escapeHtml(box.emoji || icons[i])}</span>`;
      let label = tile.querySelector('.cat-label');
      if (!label) {
        label = document.createElement('span');
        label.className = 'cat-label';
        label.style.cssText = 'display:block;font-size:.68rem;margin-top:4px';
        tile.append(label);
      }
      label.textContent = box.label || defaults[i];
    });
  };

  /* ==================== PRODUCT CARDS ==================== */
  const createBlankPlaceholderCard = () => `
    <article class="product-card blank-card">
      <div class="product-media blank-media">
        ${IMAGE_ICON_SVG}
        <button type="button" class="wish-btn" data-action="blank-wish" aria-label="Add to wishlist">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
            <path d="M12 20.5s-7.5-4.7-9.3-9C1.2 8 3.4 4.5 7 4.5c2 0 3.6 1 5 2.7 1.4-1.7 3-2.7 5-2.7 3.6 0 5.8 3.5 4.3 7-1.8 4.3-9.3 9-9.3 9z"/>
          </svg>
        </button>
      </div>
      <div class="product-info">
        <div class="product-price-row">
          <span class="price-now blank-price">Price</span>
        </div>
        <span class="btn-card-cart">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="20" r="1.5"/>
            <circle cx="17" cy="20" r="1.5"/>
            <path d="M3 4h2l2.4 10.4a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H6"/>
          </svg>
          Add to Cart
        </span>
      </div>
    </article>
  `;

  const createProductCard = (product) => {
    const isWished = state.wishlist.includes(product.id);
    const discountPct =
      product.oldPrice && product.oldPrice > product.price
        ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
        : 0;

    return `
      <article class="product-card" data-product-id="${escapeHtml(product.id)}">
        <div class="product-media ${product.image ? '' : 'blank-media'}" data-action="quick-view" data-id="${escapeHtml(product.id)}">
          ${product.image ? `<img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.title)}" loading="lazy" />` : IMAGE_ICON_SVG}
          ${product.tag ? `<span class="product-tag">${escapeHtml(product.tag)}</span>` : ''}
          <button type="button" class="wish-btn ${isWished ? 'is-active' : ''}" data-action="toggle-wish" data-id="${escapeHtml(product.id)}" aria-label="${isWished ? 'Remove from wishlist' : 'Add to wishlist'}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="${isWished ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.1">
              <path d="M12 20.5s-7.5-4.7-9.3-9C1.2 8 3.4 4.5 7 4.5c2 0 3.6 1 5 2.7 1.4-1.7 3-2.7 5-2.7 3.6 0 5.8 3.5 4.3 7-1.8 4.3-9.3 9-9.3 9z"/>
            </svg>
          </button>
        </div>
        <div class="product-info">
          <h3 class="product-title" data-action="quick-view" data-id="${escapeHtml(product.id)}">${escapeHtml(product.title)}</h3>
          <div class="product-price-row">
            <span class="price-now">${formatMoney(product.price)}</span>
            ${product.oldPrice && product.oldPrice > product.price ? `<span class="price-old">${formatMoney(product.oldPrice)}</span>` : ''}
            ${discountPct > 0 ? `<span class="price-off">${discountPct}%</span>` : ''}
          </div>
          <button type="button" class="btn-card-cart" data-action="add-cart" data-id="${escapeHtml(product.id)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="9" cy="20" r="1.5"/>
              <circle cx="17" cy="20" r="1.5"/>
              <path d="M3 4h2l2.4 10.4a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H6"/>
            </svg>
            Add to Cart
          </button>
        </div>
      </article>
    `;
  };

  const renderHomeBest = () => {
    const grid = $('#home-best-grid');
    const actionBtn = $('#home-section-action');
    const best = state.products.filter((p) => p.bestSeller);
    const itemsToShow = best.length > 0 ? best : state.products.slice(0, 4);

    if (itemsToShow.length === 0) {
      actionBtn.hidden = true;
      grid.innerHTML = createBlankPlaceholderCard() + createBlankPlaceholderCard();
    } else {
      actionBtn.hidden = false;
      grid.innerHTML = itemsToShow.map(createProductCard).join('');
    }
  };

  const renderStore = () => {
    $$('#store-filters .chip').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.category === state.category);
    });

    const grid = $('#store-grid');
    const empty = $('#store-empty');

    if (state.products.length === 0) {
      $('#store-count').textContent = '0 items';
      empty.hidden = true;
      grid.innerHTML = Array.from({ length: 6 }, () => createBlankPlaceholderCard()).join('');
      return;
    }

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.products.filter((p) => {
      const catMatch = state.category === 'all' || p.category === state.category;
      const searchMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.detail || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });

    $('#store-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;
    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.hidden = false;
    } else {
      empty.hidden = true;
      grid.innerHTML = filtered.map(createProductCard).join('');
    }
  };

  /* ==================== WISHLIST ==================== */
  const toggleWishlist = (productId, btnEl) => {
    const product = getProduct(productId);
    if (!product) return;
    const idx = state.wishlist.indexOf(productId);
    if (idx === -1) {
      state.wishlist.push(productId);
      state.wishlistSelected.add(productId);
      showToast(`Saved ${product.title} to Wishlist`);
    } else {
      state.wishlist.splice(idx, 1);
      state.wishlistSelected.delete(productId);
      showToast('Removed from Wishlist');
    }

    if (btnEl) {
      btnEl.classList.add('pop');
      setTimeout(() => btnEl.classList.remove('pop'), 320);
    }

    persistCustomerState();
    renderHomeBest();
    if (state.currentScreen === 'store') renderStore();
    if (!$('#sheet-wishlist').hidden) renderWishlistSheet();
    updateBadges();
  };

  const renderWishlistSheet = () => {
    const body = $('#wishlist-body');
    const footer = $('#wishlist-footer');
    const selectAllBtn = $('#btn-wishlist-select-all');

    state.wishlist = state.wishlist.filter((id) => Boolean(getProduct(id)));

    if (state.wishlist.length === 0) {
      body.innerHTML = `
        <div class="empty-state" style="padding:18px 10px 6px;">
          <h3>Your wishlist is empty</h3>
          <p>Tap the heart on any item in our store to save it here.</p>
          <button type="button" class="btn-primary-yellow" data-nav="store">Browse Store</button>
        </div>
      `;
      footer.hidden = true;
      selectAllBtn.hidden = true;
      return;
    }

    footer.hidden = false;
    selectAllBtn.hidden = false;
    const allSelected = state.wishlist.every((id) => state.wishlistSelected.has(id));
    selectAllBtn.textContent = allSelected ? 'Clear Selection' : 'Select All';

    body.innerHTML = state.wishlist
      .map((id) => {
        const p = getProduct(id);
        const selected = state.wishlistSelected.has(id);
        const discountPct =
          p.oldPrice && p.oldPrice > p.price ? `${Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)}% off` : '';
        return `
          <div class="wish-card ${selected ? 'is-selected' : ''}" data-action="toggle-wish-select" data-id="${escapeHtml(p.id)}" role="checkbox" aria-checked="${selected}" tabindex="0">
            ${p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" class="wish-thumb" />` : `<div class="wish-thumb blank-media" style="display:grid;place-items:center;">${IMAGE_ICON_SVG}</div>`}
            <div class="wish-meta">
              <div class="wish-title">${escapeHtml(p.title)}</div>
              ${p.detail ? `<div class="wish-detail">${escapeHtml(p.detail)}</div>` : ''}
              <div class="wish-price-row">
                <strong>${formatMoney(p.price)}</strong>
                ${discountPct ? `<span class="wish-discount">${discountPct}</span>` : ''}
              </div>
            </div>
            <div class="wish-controls">
              <span class="wish-radio" aria-hidden="true">
                ${selected ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>' : ''}
              </span>
              <button type="button" class="wish-remove" data-action="remove-wish" data-id="${escapeHtml(p.id)}">Remove</button>
            </div>
          </div>
        `;
      })
      .join('');

    const selectedCount = state.wishlist.filter((id) => state.wishlistSelected.has(id)).length;
    $('#wishlist-cta-text').textContent =
      selectedCount > 0 ? `Add to Cart (${selectedCount})` : 'Select Items to Add';
    $('#btn-wishlist-to-cart').disabled = selectedCount === 0;
  };

  /* ==================== CART ==================== */
  const addToCart = (productId, size = 'Standard', qty = 1, silent = false) => {
    const product = getProduct(productId);
    if (!product) return;
    const sizeObj = SIZES.find((s) => s.id === size) || SIZES[1];
    const unitPrice = Math.round(product.price * sizeObj.multiplier * 100) / 100;

    const existing = state.cart.find((item) => item.id === productId && item.size === size);
    if (existing) existing.qty += qty;
    else state.cart.push({ id: productId, size, qty, price: unitPrice });

    persistCustomerState();
    updateBadges();
    if (!silent) showToast(`Added ${product.title} to Cart`);
  };

  const getCartTotal = () => state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const getCartCount = () => state.cart.reduce((sum, item) => sum + item.qty, 0);

  const renderCartSheet = () => {
    const body = $('#cart-body');
    const footer = $('#cart-footer');
    state.cart = state.cart.filter((item) => Boolean(getProduct(item.id)));

    if (state.cart.length === 0) {
      body.innerHTML = `
        <div class="empty-state">
          <div class="empty-emoji" aria-hidden="true">🛒</div>
          <h3>Your cart is empty</h3>
          <p>Explore our store to add your favorite blooms.</p>
          <button type="button" class="btn-primary-yellow" data-nav="store">Shop Now</button>
        </div>
      `;
      footer.hidden = true;
      return;
    }

    footer.hidden = false;
    body.innerHTML = state.cart
      .map((item, idx) => {
        const p = getProduct(item.id);
        return `
          <div class="cart-item">
            ${p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" class="cart-thumb" />` : `<div class="cart-thumb blank-media" style="display:grid;place-items:center;">${IMAGE_ICON_SVG}</div>`}
            <div class="cart-meta">
              <div class="cart-title">${escapeHtml(p.title)}</div>
              <div class="cart-sub">Size: ${item.size}</div>
              <div class="cart-price">${formatMoney(item.price * item.qty)}</div>
            </div>
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-action="cart-dec" data-idx="${idx}" aria-label="Decrease quantity">−</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" data-action="cart-inc" data-idx="${idx}" aria-label="Increase quantity">+</button>
            </div>
          </div>
        `;
      })
      .join('');

    $('#cart-subtotal').textContent = formatMoney(getCartTotal());
  };

  /* ==================== QUICK VIEW ==================== */
  const openQuickView = (productId) => {
    const p = getProduct(productId);
    if (!p) return;
    state.quickViewProductId = productId;
    state.quickViewSize = 'Standard';
    renderQuickView();
    openOverlay('sheet-product');
  };

  const renderQuickView = () => {
    const p = getProduct(state.quickViewProductId);
    if (!p) return;
    const sizeObj = SIZES.find((s) => s.id === state.quickViewSize) || SIZES[1];
    const displayPrice = Math.round(p.price * sizeObj.multiplier * 100) / 100;
    const isWished = state.wishlist.includes(p.id);

    $('#qv-body').innerHTML = `
      ${p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" class="qv-img" />` : `<div class="qv-img blank-media" style="display:grid;place-items:center;">${IMAGE_ICON_SVG}</div>`}
      <div class="section-head">
        <h2 id="qv-title" class="qv-title">${escapeHtml(p.title)}</h2>
        <button type="button" class="icon-btn" data-action="toggle-wish" data-id="${escapeHtml(p.id)}" aria-label="Toggle wishlist" style="color:${isWished ? '#e53935' : '#5c3411'}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="${isWished ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.1">
            <path d="M12 20.5s-7.5-4.7-9.3-9C1.2 8 3.4 4.5 7 4.5c2 0 3.6 1 5 2.7 1.4-1.7 3-2.7 5-2.7 3.6 0 5.8 3.5 4.3 7-1.8 4.3-9.3 9-9.3 9z"/>
          </svg>
        </button>
      </div>
      <div class="product-price-row">
        <strong class="price-now" style="font-size:1.15rem">${formatMoney(displayPrice)}</strong>
        ${p.oldPrice && p.oldPrice > p.price ? `<span class="price-old">${formatMoney(Math.round(p.oldPrice * sizeObj.multiplier))}</span>` : ''}
      </div>
      ${p.description || p.detail ? `<p class="qv-desc">${escapeHtml(p.description || p.detail)}</p>` : ''}
      <div>
        <div style="font-size:0.75rem;font-weight:700;color:var(--cocoa);margin-bottom:6px;">Choose Size</div>
        <div class="size-row">
          ${SIZES.map((s) => `<button type="button" class="size-btn ${s.id === state.quickViewSize ? 'is-active' : ''}" data-action="qv-size" data-size="${s.id}">${s.id}</button>`).join('')}
        </div>
      </div>
      <button type="button" class="btn-add-cart-lg" data-action="qv-add" style="margin-top:6px;">
        Add to Cart · ${formatMoney(displayPrice)}
      </button>
    `;
  };

  /* ==================== ORDER SUMMARY & WHATSAPP ==================== */
  const renderOrderSummary = () => {
    const body = $('#order-summary-body');
    const label = $('#order-summary-label');
    state.cart = state.cart.filter((item) => Boolean(getProduct(item.id)));

    if (state.cart.length === 0) {
      label.textContent = 'Custom Order';
      body.innerHTML = `<p>No cart items attached — describe your order below.</p>`;
      return;
    }

    label.textContent = `Order Summary (${getCartCount()} items)`;
    const rows = state.cart
      .map((item) => {
        const p = getProduct(item.id);
        return `
          <div class="summary-row">
            <span>${item.qty}× ${escapeHtml(p.title)} (${item.size})</span>
            <strong>${formatMoney(item.price * item.qty)}</strong>
          </div>
        `;
      })
      .join('');

    body.innerHTML = `${rows}<div class="summary-row summary-total"><span>Total</span><span>${formatMoney(getCartTotal())}</span></div>`;
  };

  const buildWhatsAppMessage = ({ name, phone, city, address, pincode, description }) => {
    const lines = [
      '🌼 *New Order — Meemee Blooms* 🌼',
      '',
      `*Name:* ${name}`,
      `*Phone:* ${phone}`,
      `*City:* ${city}`,
      `*Delivery Address:* ${address}`,
      `*Pincode:* ${pincode}`,
    ];

    if (state.cart.length > 0) {
      lines.push('', '*Items:*');
      state.cart.forEach((item) => {
        const p = getProduct(item.id);
        lines.push(`• ${item.qty}× ${p ? p.title : item.id} (${item.size}) — ${formatMoney(item.price * item.qty)}`);
      });
      lines.push(`*Total:* ${formatMoney(getCartTotal())}`);
    }

    if (description) lines.push('', `*Description:* ${description}`);
    lines.push('', 'Little Things, Made with Love ♡');
    return lines.join('\n');
  };

  /* ==================== BADGES & OVERLAYS ==================== */
  const updateBadges = () => {
    const cartCount = getCartCount();
    const headerBadge = $('#header-cart-badge');
    const navCartBadge = $('#nav-cart-badge');
    const navWishBadge = $('#nav-wishlist-badge');

    headerBadge.textContent = cartCount;
    headerBadge.hidden = cartCount === 0;
    navCartBadge.textContent = cartCount;
    navCartBadge.hidden = cartCount === 0;
    navWishBadge.textContent = state.wishlist.length;
    navWishBadge.hidden = state.wishlist.length === 0;
  };

  const openOverlay = (id) => {
    closeAllOverlays();
    $('#overlay-backdrop').hidden = false;
    $(`#${id}`).hidden = false;
    if (id === 'sheet-wishlist') {
      renderWishlistSheet();
      $$('.bottom-nav .nav-item').forEach((b) => b.classList.toggle('is-active', b.id === 'nav-wishlist'));
    }
    if (id === 'sheet-cart') {
      renderCartSheet();
      $$('.bottom-nav .nav-item').forEach((b) => b.classList.toggle('is-active', b.id === 'nav-cart'));
    }
  };

  const closeAllOverlays = () => {
    $('#overlay-backdrop').hidden = true;
    ['side-drawer', 'sheet-wishlist', 'sheet-cart', 'sheet-product', 'modal-whatsapp'].forEach((id) => {
      const el = $(`#${id}`);
      if (el) el.hidden = true;
    });
    if (state.currentScreen !== 'splash') {
      $$('.bottom-nav .nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === state.currentScreen));
    }
  };

  /* ==================== CAROUSEL & SWIPE DISMISS ==================== */
  const goToSlide = (index) => {
    const count = $$('#carousel-dots .dot').length || 1;
    state.slideIndex = (index + count) % count;
    $('#carousel-track').style.transform = `translateX(-${state.slideIndex * 100}%)`;
    $$('#carousel-dots .dot').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === state.slideIndex);
      dot.setAttribute('aria-selected', String(i === state.slideIndex));
    });
  };

  const initCarousel = () => {
    $('#carousel-dots').addEventListener('click', (e) => {
      const dot = e.target.closest('.dot');
      if (!dot) return;
      goToSlide(Number(dot.dataset.slide));
    });
    state.carouselTimer = setInterval(() => {
      if (state.currentScreen === 'home') goToSlide(state.slideIndex + 1);
    }, 4500);
  };

  const initSheetSwipeDismiss = () => {
    const handle = $('#wishlist-handle');
    const sheet = $('#sheet-wishlist');
    let startY = null;

    handle.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
      sheet.style.transition = 'none';
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (startY === null) return;
      sheet.style.transform = `translateY(${Math.max(0, e.clientY - startY)}px)`;
    });
    const endDrag = (e) => {
      if (startY === null) return;
      const dy = e.clientY - startY;
      startY = null;
      sheet.style.transition = '';
      sheet.style.transform = '';
      if (dy > 80) closeAllOverlays();
    };
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
  };

  /* ==================== EVENTS ==================== */
  const bindEvents = () => {
    $('#btn-shop-now').addEventListener('click', () => {
      if ($('#screen-splash').dataset.state === 'end') navigateTo('home');
    });

    $('#btn-menu').addEventListener('click', () => openOverlay('side-drawer'));
    $('#btn-drawer-close').addEventListener('click', closeAllOverlays);
    $('#btn-header-cart').addEventListener('click', () => openOverlay('sheet-cart'));
    $('#overlay-backdrop').addEventListener('click', closeAllOverlays);

    $('#btn-search-toggle').addEventListener('click', () => {
      const wrap = $('#search-bar-wrap');
      const willOpen = wrap.hidden;
      wrap.hidden = !willOpen;
      if (willOpen) $('#search-input').focus();
    });

    $('#search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      $('#btn-search-clear').hidden = !state.searchQuery;
      if (state.currentScreen !== 'store') navigateTo('store', { category: 'all' });
      else renderStore();
    });

    $('#btn-search-clear').addEventListener('click', () => {
      state.searchQuery = '';
      $('#search-input').value = '';
      $('#btn-search-clear').hidden = true;
      renderStore();
    });

    $$('#store-filters .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.category = chip.dataset.category;
        renderStore();
      });
    });

    $('#btn-reset-filters').addEventListener('click', () => {
      state.category = 'all';
      state.searchQuery = '';
      $('#search-input').value = '';
      $('#btn-search-clear').hidden = true;
      renderStore();
    });

    $('#btn-order-back').addEventListener('click', () => navigateTo(state.prevScreen || 'home'));
    $('#btn-edit-cart').addEventListener('click', () => openOverlay('sheet-cart'));

    $('#btn-wishlist-select-all').addEventListener('click', () => {
      const allSelected = state.wishlist.every((id) => state.wishlistSelected.has(id));
      if (allSelected) state.wishlistSelected.clear();
      else state.wishlist.forEach((id) => state.wishlistSelected.add(id));
      renderWishlistSheet();
    });

    $('#btn-wishlist-to-cart').addEventListener('click', () => {
      const selected = state.wishlist.filter((id) => state.wishlistSelected.has(id));
      if (selected.length === 0) return;
      selected.forEach((id) => addToCart(id, 'Standard', 1, true));
      closeAllOverlays();
      showToast(`Added ${selected.length} ${selected.length === 1 ? 'item' : 'items'} to Cart`);
    });

    $('#btn-proceed-order').addEventListener('click', () => navigateTo('order'));

    $('#order-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = $('#order-name');
      const phoneInput = $('#order-phone');
      const cityInput = $('#order-city');
      const addressInput = $('#order-address');
      const pincodeInput = $('#order-pincode');
      const descInput = $('#order-description');

      const name = nameInput.value.trim();
      const phone = phoneInput.value.trim();
      const city = cityInput.value.trim();
      const address = addressInput.value.trim();
      const pincode = pincodeInput.value.trim();
      const description = descInput.value.trim();

      let valid = true;
      const setErr = (input, errId, msg) => {
        $(`#${errId}`).textContent = msg;
        input.classList.toggle('is-invalid', Boolean(msg));
        if (msg) valid = false;
      };

      setErr(nameInput, 'err-name', name ? '' : 'Please enter your name');
      setErr(phoneInput, 'err-phone', phone.replace(/\D/g, '').length >= 7 ? '' : 'Enter a valid phone number');
      setErr(cityInput, 'err-city', city ? '' : 'Please enter your city');
      setErr(addressInput, 'err-address', address ? '' : 'Please enter your full delivery address');
      setErr(pincodeInput, 'err-pincode', /^[0-9]{6}$/.test(pincode) ? '' : 'Enter a valid 6-digit pincode');
      if (!valid) return;

      const message = buildWhatsAppMessage({ name, phone, city, address, pincode, description });
      const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

      $('#wa-message-preview').textContent = message;
      $('#btn-wa-open').href = waUrl;
      openOverlay('modal-whatsapp');

      // WhatsApp direct ah open aagum; block aana modal la button irukku
      window.open(waUrl, '_blank');
    });

    $('#btn-wa-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('#wa-message-preview').textContent);
        showToast('Order message copied!');
      } catch {
        showToast('Select text to copy');
      }
    });

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close]');
      if (closeBtn) {
        closeAllOverlays();
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        const { action, id, idx, size } = actionBtn.dataset;
        if (action === 'replay-splash') return startSplashSequence();
        if (action === 'open-wishlist') {
          if (state.currentScreen === 'splash') navigateTo('home');
          return openOverlay('sheet-wishlist');
        }
        if (action === 'open-cart') {
          if (state.currentScreen === 'splash') navigateTo('home');
          return openOverlay('sheet-cart');
        }
        if (action === 'toggle-wish') {
          e.stopPropagation();
          toggleWishlist(id, actionBtn);
          if (!$('#sheet-product').hidden && state.quickViewProductId === id) renderQuickView();
          return;
        }
        if (action === 'blank-wish') return showToast('Product add pannadhum wishlist la save pannalaam');
        if (action === 'add-cart') {
          e.stopPropagation();
          return addToCart(id, 'Standard', 1);
        }
        if (action === 'quick-view') return openQuickView(id);
        if (action === 'qv-size') {
          state.quickViewSize = size;
          return renderQuickView();
        }
        if (action === 'qv-add') {
          addToCart(state.quickViewProductId, state.quickViewSize, 1);
          return closeAllOverlays();
        }
        if (action === 'remove-wish') {
          e.stopPropagation();
          return toggleWishlist(id);
        }
        if (action === 'toggle-wish-select') {
          if (state.wishlistSelected.has(id)) state.wishlistSelected.delete(id);
          else state.wishlistSelected.add(id);
          return renderWishlistSheet();
        }
        if (action === 'cart-inc') {
          state.cart[Number(idx)].qty += 1;
          persistCustomerState();
          renderCartSheet();
          return updateBadges();
        }
        if (action === 'cart-dec') {
          const i = Number(idx);
          state.cart[i].qty -= 1;
          if (state.cart[i].qty <= 0) state.cart.splice(i, 1);
          persistCustomerState();
          renderCartSheet();
          return updateBadges();
        }
      }

      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        navigateTo(navBtn.dataset.nav, { category: navBtn.dataset.category });
      }
    });

    // Live sync whenever the owner updates products/banner/settings in admin.html
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) syncFromStorage();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllOverlays();
    });
  };

  /* ==================== INIT ==================== */
  refreshCartPrices();
  renderBoxes();
  renderBanners();
  renderHomeBest();
  renderStore();
  updateBadges();
  initCarousel();
  initSheetSwipeDismiss();
  bindEvents();
  startSplashSequence();
})();

/* Bottom nav: viral (finger) vechu glass ah slide pannalaam */
(() => {
  const nav = document.getElementById('bottom-nav');
  let startX = null;
  let dragging = false;
  const position = (x) => {
    const r = nav.getBoundingClientRect();
    return Math.min(4, Math.max(0, ((x - r.left - 6) / (r.width - 12)) * 5 - 0.5));
  };
  nav.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  nav.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    if (!dragging && Math.abs(e.clientX - startX) < 8) return;
    if (!dragging) {
      dragging = true;
      nav.setPointerCapture(e.pointerId);
      nav.classList.add('is-dragging');
    }
    nav.style.setProperty('--i', position(e.clientX));
  });
  const end = (e) => {
    const wasDragging = dragging;
    startX = null;
    dragging = false;
    nav.classList.remove('is-dragging');
    nav.style.removeProperty('--i');
    if (wasDragging && e.type === 'pointerup') {
      nav.querySelectorAll('.nav-item')[Math.round(position(e.clientX))].click();
    }
  };
  nav.addEventListener('pointerup', end);
  nav.addEventListener('pointercancel', end);
})();
