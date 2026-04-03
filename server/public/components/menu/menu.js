const API = (() => {
  const explicit = window.__AAHA_API_BASE__ || localStorage.getItem("AAHA_API_BASE");
  if (explicit) return explicit.replace(/\/$/, "");
  if (window.location.hostname.includes("web.app") || window.location.hostname.includes("firebaseapp.com")) {
    return "https://server-pi-olive.vercel.app";
  }
  return "";
})();

// Prevent stale shell pages from old service workers.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
}
if (window.caches && caches.keys) {
  caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
}

async function apiFetch(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("aaha_cart") || "[]");
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("aaha_cart", JSON.stringify(cart));
}

function getCartCount(cart) {
  return cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function addToCart(cart, product) {
  if (!product) return cart;
  const existing = cart.find((i) => i.product_id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      product_id: product.id,
      name: product.title,
      price: product.price,
      quantity: 1,
      image: product.images?.[0] || ""
    });
  }
  return [...cart];
}

function setItemQty(cart, product, qty) {
  const safeQty = Math.max(0, Number(qty || 0));
  const existing = cart.find((i) => i.product_id === product.id);
  if (safeQty <= 0) {
    return cart.filter((i) => i.product_id !== product.id);
  }
  if (existing) {
    existing.quantity = safeQty;
    return [...cart];
  }
  cart.push({
    product_id: product.id,
    name: product.title,
    price: product.price,
    quantity: safeQty,
    image: product.images?.[0] || ""
  });
  return [...cart];
}

function updateQty(cart, id, qty) {
  if (qty <= 0) return cart.filter((i) => i.product_id !== id);
  return cart.map((i) => i.product_id === id ? { ...i, quantity: qty } : i);
}

function calculateTotals(cart) {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let delivery = 0;
  if (subtotal < 100) delivery = 40;
  else if (subtotal < 500) delivery = 20;
  return { subtotal, delivery, total: subtotal + delivery };
}

function normalizePhone(value) {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  const plus = trimmed.startsWith("+") ? "+" : "";
  const digits = trimmed.replace(/\D/g, "");
  return `${plus}${digits}`;
}

function initScrollReveal() {
  const targets = document.querySelectorAll(".reveal-card");
  if (!targets.length) return;
  document.body.classList.add("reveal-animate");
  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    const inViewNow = rect.top < (window.innerHeight * 0.98) && rect.bottom > 0;
    if (inViewNow) el.classList.add("is-visible");
  });
  if (typeof IntersectionObserver === "undefined") {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.01, rootMargin: "0px 0px -6% 0px" });
  targets.forEach((el) => observer.observe(el));
  window.setTimeout(() => {
    targets.forEach((el) => el.classList.add("is-visible"));
  }, 900);
}

function wireProductTilt(root) {
  if (!root) return;
  const cards = root.querySelectorAll(".product-card");
  cards.forEach((card) => {
    card.onmousemove = (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const ry = (x - 0.5) * 8;
      const rx = (0.5 - y) * 8;
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    };
    card.onmouseleave = () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    };
  });
}

function buildWhatsAppMessage(cart, totals, meta = {}) {
  const displayNumber = meta.orderNumber ? `Order #${meta.orderNumber}` : "Order";
  const dateLine = meta.orderDate ? `Date: ${meta.orderDate}` : "";
  const nameLine = meta.customerName ? `Customer: ${meta.customerName}` : "Customer: Guest";
  const phoneLine = meta.customerPhone ? `Phone: ${meta.customerPhone}` : "Phone: Not provided";
  let message = `AAHA ${displayNumber}\n${nameLine}\n${phoneLine}`;
  if (dateLine) message += `\n${dateLine}`;
  message += "\n\nItems:\n";
  cart.forEach((item, index) => {
    const lineTotal = item.price * item.quantity;
    message += `${index + 1}) ${item.name} x ${item.quantity} - Rs ${lineTotal}\n`;
  });
  message += `\nSubtotal: Rs ${totals.subtotal}`;
  message += `\nDelivery: Rs ${totals.delivery}`;
  message += `\nTotal: Rs ${totals.total}`;
  message += "\n\nPlease confirm the order number and share delivery address + payment mode.";
  return message;
}

function openWhatsAppDirect(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) {
    window.alert("WhatsApp number is not configured yet.");
    return;
  }

  const encoded = encodeURIComponent(message);
  const appUrl = `whatsapp://send?phone=${digits}&text=${encoded}`;
  const fallbackUrl = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://web.whatsapp.com/send?phone=${digits}&text=${encoded}`;

  window.location.href = appUrl;
  window.setTimeout(() => {
    if (document.visibilityState === "visible") {
      window.location.href = fallbackUrl;
    }
  }, 900);
}

async function checkoutCart(cart, settings, meta = {}) {
  if (!cart.length) return;
  if (!settings?.whatsappNumber) {
    window.alert("WhatsApp number is not configured yet.");
    return;
  }

  const customerPhone = "";
  const orderDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  fetch(`${API}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: cart,
      link_source: meta.slug || "menu",
      link_ref: meta.linkRef || "direct",
      customerPhone
    }),
    keepalive: true
  }).catch(() => {});

  const totals = calculateTotals(cart);
  const message = buildWhatsAppMessage(cart, totals, {
    orderNumber: meta.orderNumber || "NA",
    customerPhone,
    orderDate
  });

  openWhatsAppDirect(settings.whatsappNumber, message);
}

function readMenuCache() {
  try {
    const raw = localStorage.getItem("aaha_menu_cache_v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.cats) || !Array.isArray(parsed?.prods)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeMenuCache(payload) {
  try {
    localStorage.setItem("aaha_menu_cache_v1", JSON.stringify(payload));
  } catch {}
}

async function initMenu() {
  const urlParams = new URLSearchParams(window.location.search);
  const catSelect = document.getElementById("categoryFilter");
  const chipWrap = document.getElementById("categoryChips");
  const bannerWrap = document.getElementById("categoryBanners");
  const quickShortcutRow = document.getElementById("quickShortcutRow");
  const searchInput = document.getElementById("searchInput");
  const searchOverlay = document.getElementById("searchOverlay");
  const searchOverlayInput = document.getElementById("searchOverlayInput");
  const closeSearchOverlay = document.getElementById("closeSearchOverlay");
  const recentSearchChips = document.getElementById("recentSearchChips");
  const clearRecentSearches = document.getElementById("clearRecentSearches");
  const searchSuggestions = document.getElementById("searchSuggestions");
  const overlayProductGrid = document.getElementById("overlayProductGrid");
  const openFilterSheet = document.getElementById("openFilterSheet");
  const openSortSheet = document.getElementById("openSortSheet");
  const openFilterSheetOverlay = document.getElementById("openFilterSheetOverlay");
  const openSortSheetOverlay = document.getElementById("openSortSheetOverlay");
  const filterSheet = document.getElementById("filterSheet");
  const sortSheet = document.getElementById("sortSheet");
  const sheetCategoryFilter = document.getElementById("sheetCategoryFilter");
  const sheetInStockOnly = document.getElementById("sheetInStockOnly");
  const applyFilterSheet = document.getElementById("applyFilterSheet");
  const applySortSheet = document.getElementById("applySortSheet");
  const promoVideoEl = document.getElementById("promoVideo");
  const promoVideoWrap = document.getElementById("promoVideoWrap");
  const promoSoundToggle = document.getElementById("promoSoundToggle");
  const productGrid = document.getElementById("productGrid");

  let cats = [];
  let prods = [];
  let settings = {};
  let cart = loadCart();
  let activeCategory = "";
  let searchTerm = "";
  let inStockOnly = false;
  let sortMode = "relevance";
  let currentSlug = urlParams.get("slug") || "menu";
  let promoUnmutedPreferred = localStorage.getItem("aaha_promo_unmuted") === "1";
  let recentSearches = [];
  try {
    recentSearches = JSON.parse(localStorage.getItem("aaha_recent_searches") || "[]");
  } catch {
    recentSearches = [];
  }

  function updatePromoSoundUi() {
    if (!promoSoundToggle || !promoVideoEl) return;
    promoSoundToggle.textContent = promoVideoEl.muted ? "Sound: Off" : "Sound: On";
  }

  async function applyPromoPlaybackPolicy() {
    if (!promoVideoEl) return;
    promoVideoEl.loop = true;
    promoVideoEl.playsInline = true;
    promoVideoEl.volume = 1;
    promoVideoEl.muted = !promoUnmutedPreferred;
    updatePromoSoundUi();
    try {
      await promoVideoEl.play();
    } catch {
      // Browser blocked autoplay with sound; fallback to muted autoplay.
      promoVideoEl.muted = true;
      updatePromoSoundUi();
      try {
        await promoVideoEl.play();
      } catch {}
    }
    promoVideoEl.onended = () => {
      promoVideoEl.currentTime = 0;
      promoVideoEl.play().catch(() => {});
    };
    promoVideoEl.onpause = () => {
      if (document.visibilityState === "visible") {
        promoVideoEl.play().catch(() => {});
      }
    };
    promoVideoEl.onstalled = () => {
      promoVideoEl.load();
      promoVideoEl.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        promoVideoEl.play().catch(() => {});
      }
    });
  }

  function updatePromoLook(hasVideo) {
    if (!promoVideoWrap) return;
    promoVideoWrap.classList.toggle("has-video", !!hasVideo);
  }

  function renderLoadingState() {
    if (bannerWrap) {
      bannerWrap.innerHTML = Array.from({ length: 4 }).map(() => `
        <div class="banner-card reveal-card" style="min-height:120px;background:linear-gradient(90deg,#f1f5f9,#e2e8f0,#f1f5f9);background-size:200% 100%;animation:shimmer 1.2s linear infinite;"></div>
      `).join("");
    }
    if (productGrid) {
      productGrid.innerHTML = Array.from({ length: 8 }).map(() => `
        <div class="product-card reveal-card" style="min-height:220px;background:linear-gradient(90deg,#f8fafc,#e2e8f0,#f8fafc);background-size:200% 100%;animation:shimmer 1.2s linear infinite;"></div>
      `).join("");
    }
  }

  function renderFilters() {
    if (catSelect) {
      catSelect.innerHTML = `<option value="">All Categories</option>` + cats.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
      catSelect.value = activeCategory;
    }
    if (chipWrap) {
      const allChip = `<button class="chip ${activeCategory ? "" : "active"}" data-cat="">All</button>`;
      const chips = cats.map((c) => `<button class="chip ${activeCategory === c.id ? "active" : ""}" data-cat="${c.id}">${c.name}</button>`).join("");
      chipWrap.innerHTML = allChip + chips;
      chipWrap.querySelectorAll(".chip").forEach((chip) => {
        chip.onclick = () => {
          const id = chip.getAttribute("data-cat") || "";
          setActiveCategory(id);
        };
      });
    }
    if (sheetCategoryFilter) {
      sheetCategoryFilter.innerHTML = `<option value="">All Categories</option>` + cats.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
      sheetCategoryFilter.value = activeCategory;
    }
    if (sheetInStockOnly) sheetInStockOnly.checked = inStockOnly;
  }

  function renderQuickShortcuts() {
    if (!quickShortcutRow) return;
    const base = [
      { icon: "⚡", label: "Low Price" },
      { icon: "🛒", label: "Groceries" },
      { icon: "🎟️", label: "Coupons" },
      { icon: "✨", label: "Best Picks" }
    ];
    const fromCategories = cats.slice(0, 4).map((c) => ({
      icon: "•",
      label: c.name,
      catId: c.id
    }));
    const list = (fromCategories.length ? fromCategories : base).slice(0, 4);
    quickShortcutRow.innerHTML = list.map((item) => `
      <button class="quick-shortcut" data-cat="${item.catId || ""}" type="button">
        <span class="quick-shortcut-icon">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `).join("");
    quickShortcutRow.querySelectorAll(".quick-shortcut").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-cat");
        if (id) setActiveCategory(id);
        const target = document.getElementById("productGrid");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    });
  }

  function renderBanners() {
    if (!bannerWrap) return;
    bannerWrap.innerHTML = cats.map((c) => {
      const img = c.image ? `style="background-image:url('${c.image}')"` : "";
      const initials = c.name ? c.name[0].toUpperCase() : "A";
      return `
        <button class="banner-card reveal-card" data-cat="${c.id}" ${img}>
          <div class="banner-overlay"></div>
          <div class="banner-content">
            <div class="banner-title">${c.name}</div>
            <div class="banner-sub">Explore</div>
          </div>
          ${!c.image ? `<div class="banner-fallback">${initials}</div>` : ""}
        </button>
      `;
    }).join("");
    bannerWrap.querySelectorAll("[data-cat]").forEach((card) => {
      card.onclick = () => setActiveCategory(card.getAttribute("data-cat"));
    });
    initScrollReveal();
  }

  function renderProducts(list, target = productGrid) {
    if (!target) return;
    const catMap = new Map(cats.map((c) => [c.id, c.name]));
    target.innerHTML = list.map((p) => {
      const cartItem = cart.find((x) => x.product_id === p.id);
      const qty = Number(cartItem?.quantity || 0);
      return `
      <div class="product-card reveal-card ${p.stock <= 0 ? "out-of-stock" : ""}" data-open="${p.id}" role="button" tabindex="0" aria-label="Open ${p.title}">
        <div class="tag">${catMap.get(p.categoryId) || "Uncategorized"}</div>
        ${p.stock <= 0 ? `<div class="stock-badge">Out of stock</div>` : ""}
        ${p.images?.[0] ? `<img class="product-image" src="${p.images[0]}" />` : ""}
        <div class="product-title">${p.title}</div>
        <div class="product-meta">
          ${(p.description || "").slice(0, 60)}${(p.description || "").length > 60 ? "..." : ""}
          ${p.brand ? ` - ${p.brand}` : ""}${p.weight ? ` - ${p.weight}` : ""}
        </div>
        <div class="flex" style="justify-content:space-between;align-items:center">
          <div class="price-tag">Rs ${p.price}</div>
          ${p.stock <= 0
            ? `<button class="button secondary" data-add="${p.id}" disabled>Unavailable</button>`
            : qty > 0
              ? `<div class="qty-stepper" data-stepper="${p.id}">
                   <button type="button" data-dec="${p.id}">−</button>
                   <span>${qty}</span>
                   <button type="button" data-inc="${p.id}">+</button>
                 </div>`
              : `<button class="button secondary" data-add="${p.id}">Add</button>`
          }
        </div>
        <div class="small muted">${p.weight || "1 Pack"}</div>
      </div>
    `;
    }).join("");

    if (!list.length) {
      target.innerHTML = `<div class="empty-state">No products found.</div>`;
      return;
    }

    target.querySelectorAll("[data-open]").forEach((card) => {
      const open = () => {
        const productId = card.getAttribute("data-open");
        if (!productId) return;
        window.location.href = `/menu/product.html?id=${productId}`;
      };
      card.onclick = (event) => {
        if (event.target.closest("[data-add]")) return;
        open();
      };
      card.onkeydown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      };
    });

    target.querySelectorAll("[data-add]").forEach((btn) => {
      if (btn.hasAttribute("disabled")) return;
      btn.onclick = (event) => {
        event.stopPropagation();
        const id = btn.getAttribute("data-add");
        const product = prods.find((x) => x.id === id);
        cart = addToCart(cart, product);
        saveCart(cart);
        renderCart();
        applyFilters();
      };
    });
    target.querySelectorAll("[data-inc]").forEach((btn) => {
      btn.onclick = (event) => {
        event.stopPropagation();
        const id = btn.getAttribute("data-inc");
        const product = prods.find((x) => x.id === id);
        if (!product) return;
        const current = Number(cart.find((x) => x.product_id === id)?.quantity || 0);
        cart = setItemQty(cart, product, current + 1);
        saveCart(cart);
        renderCart();
        applyFilters();
      };
    });
    target.querySelectorAll("[data-dec]").forEach((btn) => {
      btn.onclick = (event) => {
        event.stopPropagation();
        const id = btn.getAttribute("data-dec");
        const product = prods.find((x) => x.id === id);
        if (!product) return;
        const current = Number(cart.find((x) => x.product_id === id)?.quantity || 0);
        cart = setItemQty(cart, product, current - 1);
        saveCart(cart);
        renderCart();
        applyFilters();
      };
    });
    wireProductTilt(target);
    initScrollReveal();
  }

  function renderCart() {
    const tbody = document.getElementById("cartRows");
    const totals = calculateTotals(cart);
    const count = getCartCount(cart);

    const subTotalEl = document.getElementById("subTotal");
    const deliveryEl = document.getElementById("deliveryCharge");
    const totalEl = document.getElementById("totalAmount");
    if (subTotalEl) subTotalEl.textContent = `Rs ${totals.subtotal}`;
    if (deliveryEl) deliveryEl.textContent = `Rs ${totals.delivery}`;
    if (totalEl) totalEl.textContent = `Rs ${totals.total}`;

    const countEl = document.getElementById("cartCount");
    if (countEl) countEl.textContent = `${count} item${count === 1 ? "" : "s"}`;
    const fabCount = document.getElementById("cartFabCount");
    if (fabCount) fabCount.textContent = count;
    const saveEl = document.getElementById("cartFabSave");
    if (saveEl) {
      const reward = Math.round(totals.subtotal * 0.1);
      saveEl.textContent = `Save Rs ${reward}`;
    }
    const miniCount = document.getElementById("miniCartItems");
    const miniSavings = document.getElementById("miniCartSavings");
    if (miniCount) miniCount.textContent = `${count} item${count === 1 ? "" : "s"}`;
    if (miniSavings) miniSavings.textContent = `You save Rs ${Math.round(totals.subtotal * 0.1)}`;

    if (!tbody) return;

    tbody.innerHTML = cart.length ? cart.map((i) => `
      <tr>
        <td>${i.name}</td>
        <td><input class="input" type="number" min="1" value="${i.quantity}" data-qty="${i.product_id}" /></td>
        <td>Rs ${i.price}</td>
        <td><button class="button secondary" data-remove="${i.product_id}">Remove</button></td>
      </tr>
    `).join("") : `<tr><td colspan="4" class="muted">No items added yet.</td></tr>`;

    tbody.querySelectorAll("[data-qty]").forEach((input) => {
      input.onchange = () => {
        cart = updateQty(cart, input.getAttribute("data-qty"), Number(input.value));
        saveCart(cart);
        renderCart();
      };
    });

    tbody.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.onclick = () => {
        cart = updateQty(cart, btn.getAttribute("data-remove"), 0);
        saveCart(cart);
        renderCart();
      };
    });

    const placeOrderBtn = document.getElementById("placeOrder");
    if (placeOrderBtn) {
      placeOrderBtn.onclick = () => checkoutCart(cart, settings, {
        slug: currentSlug,
        linkRef: urlParams.get("src") || "direct"
      });
    }
  }

  function applyFilters() {
    let filtered = prods.filter((p) => {
      const matchTerm = p.title.toLowerCase().includes(searchTerm);
      const matchCat = activeCategory ? p.categoryId === activeCategory : true;
      const matchStock = inStockOnly ? Number(p.stock || 0) > 0 : true;
      return matchTerm && matchCat && matchStock;
    });
    if (sortMode === "price_asc") filtered.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    else if (sortMode === "price_desc") filtered.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    else if (sortMode === "name_asc") filtered.sort((a, b) => (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }));
    renderProducts(filtered, productGrid);
    if (searchOverlay?.classList.contains("open")) {
      renderProducts(filtered, overlayProductGrid);
      renderSuggestions(searchTerm);
    }
  }

  function setActiveCategory(id) {
    activeCategory = id || "";
    catSelect.value = activeCategory;
    if (chipWrap) {
      chipWrap.querySelectorAll(".chip").forEach((c) => {
        const isActive = c.getAttribute("data-cat") === activeCategory;
        c.classList.toggle("active", isActive);
      });
      const allChip = chipWrap.querySelector(".chip[data-cat='']");
      if (allChip && !activeCategory) allChip.classList.add("active");
    }
    applyFilters();
  }

  function saveRecentSearch(term) {
    const clean = (term || "").trim();
    if (!clean) return;
    recentSearches = [clean, ...recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    localStorage.setItem("aaha_recent_searches", JSON.stringify(recentSearches));
  }

  function renderRecentSearches() {
    if (!recentSearchChips) return;
    if (!recentSearches.length) {
      recentSearchChips.innerHTML = `<span class="small muted">No recent search</span>`;
      return;
    }
    recentSearchChips.innerHTML = recentSearches.map((term) => `<button class="chip" data-recent="${term}">${term}</button>`).join("");
    recentSearchChips.querySelectorAll("[data-recent]").forEach((btn) => {
      btn.onclick = () => {
        const term = btn.getAttribute("data-recent") || "";
        if (searchOverlayInput) searchOverlayInput.value = term;
        searchTerm = term.toLowerCase();
        if (searchInput) searchInput.value = term;
        applyFilters();
      };
    });
  }

  function renderSuggestions(term) {
    if (!searchSuggestions) return;
    const q = (term || "").trim().toLowerCase();
    if (!q) {
      searchSuggestions.innerHTML = `<div class="small muted">Type to see matching products.</div>`;
      return;
    }
    const titles = prods.map((p) => p.title).filter(Boolean);
    const catsText = cats.map((c) => c.name).filter(Boolean);
    const options = [...new Set([...titles, ...catsText])]
      .filter((text) => text.toLowerCase().includes(q))
      .slice(0, 8);
    searchSuggestions.innerHTML = options.length
      ? options.map((text) => `<button class="search-suggestion" data-suggest="${text}">${text}</button>`).join("")
      : `<div class="small muted">No suggestions found.</div>`;
    searchSuggestions.querySelectorAll("[data-suggest]").forEach((btn) => {
      btn.onclick = () => {
        const text = btn.getAttribute("data-suggest") || "";
        if (searchOverlayInput) searchOverlayInput.value = text;
        if (searchInput) searchInput.value = text;
        searchTerm = text.toLowerCase();
        applyFilters();
      };
    });
  }

  function openSheet(type) {
    if (type === "filter" && filterSheet) filterSheet.classList.add("open");
    if (type === "sort" && sortSheet) sortSheet.classList.add("open");
  }
  function closeSheet(type) {
    if (type === "filter" && filterSheet) filterSheet.classList.remove("open");
    if (type === "sort" && sortSheet) sortSheet.classList.remove("open");
  }

  function openSearchOverlay() {
    if (!searchOverlay) return;
    searchOverlay.classList.add("open");
    searchOverlay.setAttribute("aria-hidden", "false");
    if (searchOverlayInput) {
      searchOverlayInput.value = searchInput?.value || "";
      window.setTimeout(() => searchOverlayInput.focus(), 40);
    }
    renderRecentSearches();
    renderSuggestions(searchTerm);
    applyFilters();
  }
  function closeSearchPanel() {
    if (!searchOverlay) return;
    searchOverlay.classList.remove("open");
    searchOverlay.setAttribute("aria-hidden", "true");
    saveRecentSearch(searchInput?.value || "");
    renderRecentSearches();
  }

  function hydrate(data) {
    cats = Array.isArray(data?.cats) ? data.cats : [];
    prods = Array.isArray(data?.prods) ? data.prods : [];
    settings = data?.settings || {};
    if (promoVideoEl && settings.promoVideoUrl) {
      promoVideoEl.src = settings.promoVideoUrl;
      promoVideoEl.load();
      updatePromoLook(true);
      applyPromoPlaybackPolicy();
    } else {
      updatePromoLook(false);
    }
    renderFilters();
    renderQuickShortcuts();
    renderBanners();
    applyFilters();
    renderCart();
    initScrollReveal();
  }

  searchInput.oninput = (e) => {
    searchTerm = e.target.value.toLowerCase();
    applyFilters();
  };
  searchInput.onfocus = () => {
    if (window.innerWidth <= 760) openSearchOverlay();
  };
  searchInput.onclick = () => {
    if (window.innerWidth <= 760) openSearchOverlay();
  };
  if (searchOverlayInput) {
    searchOverlayInput.oninput = (e) => {
      const val = e.target.value || "";
      searchTerm = val.toLowerCase();
      if (searchInput) searchInput.value = val;
      applyFilters();
    };
  }
  if (closeSearchOverlay) closeSearchOverlay.onclick = closeSearchPanel;
  if (clearRecentSearches) {
    clearRecentSearches.onclick = () => {
      recentSearches = [];
      localStorage.removeItem("aaha_recent_searches");
      renderRecentSearches();
    };
  }
  document.querySelectorAll("[data-close-sheet]").forEach((el) => {
    el.onclick = () => closeSheet(el.getAttribute("data-close-sheet"));
  });
  if (openFilterSheet) openFilterSheet.onclick = () => openSheet("filter");
  if (openSortSheet) openSortSheet.onclick = () => openSheet("sort");
  if (openFilterSheetOverlay) openFilterSheetOverlay.onclick = () => openSheet("filter");
  if (openSortSheetOverlay) openSortSheetOverlay.onclick = () => openSheet("sort");
  if (applyFilterSheet) {
    applyFilterSheet.onclick = () => {
      activeCategory = sheetCategoryFilter?.value || "";
      inStockOnly = !!sheetInStockOnly?.checked;
      if (catSelect) catSelect.value = activeCategory;
      closeSheet("filter");
      applyFilters();
    };
  }
  if (applySortSheet) {
    applySortSheet.onclick = () => {
      sortMode = document.querySelector("input[name='menuSort']:checked")?.value || "relevance";
      closeSheet("sort");
      applyFilters();
    };
  }

  catSelect.onchange = (e) => {
    setActiveCategory(e.target.value);
  };

  const drawer = document.getElementById("cartDrawer");
  const fab = document.getElementById("cartFab");
  const closeBtn = document.getElementById("closeCart");
  if (fab && drawer) {
    fab.onclick = () => drawer.classList.add("open");
  }
  if (closeBtn && drawer) {
    closeBtn.onclick = () => drawer.classList.remove("open");
  }

  renderLoadingState();
  renderCart();
  initScrollReveal();

  if (promoSoundToggle && promoVideoEl) {
    promoSoundToggle.onclick = async () => {
      promoVideoEl.muted = !promoVideoEl.muted;
      promoUnmutedPreferred = !promoVideoEl.muted;
      localStorage.setItem("aaha_promo_unmuted", promoUnmutedPreferred ? "1" : "0");
      updatePromoSoundUi();
      try {
        await promoVideoEl.play();
      } catch {}
    };
    updatePromoSoundUi();
  }

  const cached = readMenuCache();
  if (cached) {
    hydrate(cached);
  }

  try {
    const [freshCats, freshProds, freshSettings] = await Promise.all([
      apiFetch("/api/categories"),
      apiFetch("/api/products"),
      apiFetch("/api/settings/public")
    ]);
    const freshPayload = { cats: freshCats, prods: freshProds, settings: freshSettings, at: Date.now() };
    writeMenuCache(freshPayload);
    hydrate(freshPayload);
    currentSlug = urlParams.get("slug") || freshSettings.shortLinkSlug || "menu";
    if (urlParams.get("src") !== "short") {
      apiFetch("/api/links/track", { method: "POST", body: JSON.stringify({ slug: currentSlug }) }).catch(() => {});
    }
  } catch {
    if (!cached && productGrid) {
      productGrid.innerHTML = `<div class="empty-state">Loading took longer than expected. Please try again.</div>`;
    }
  }
}

async function initProductDetails() {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) return;
  const [product, allProducts] = await Promise.all([
    apiFetch(`/api/products/${id}`),
    apiFetch("/api/products").catch(() => [])
  ]);
  const titleEl = document.getElementById("prodTitle");
  const descEl = document.getElementById("prodDesc");
  const priceEl = document.getElementById("prodPrice");
  const mainImageEl = document.getElementById("pdpMainImage");
  const thumbsEl = document.getElementById("pdpThumbs");
  if (titleEl) titleEl.textContent = product.title;
  if (descEl) descEl.textContent = product.description || "No description added yet.";
  if (priceEl) priceEl.textContent = `Rs ${product.price}`;
  const meta = document.getElementById("prodMeta");
  if (meta) {
    const items = [
      product.brand && `Brand: ${product.brand}`,
      product.type && `Type: ${product.type}`,
      product.weight && `Weight: ${product.weight}`,
      Number.isFinite(product.stock) ? `Stock: ${product.stock}` : null
    ].filter(Boolean);
    meta.innerHTML = items.map((item) => `<span class="meta-pill">${item}</span>`).join("");
  }

  const images = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
  if (mainImageEl) {
    if (images.length) {
      mainImageEl.src = images[0];
      mainImageEl.style.display = "block";
    } else {
      mainImageEl.style.display = "none";
      mainImageEl.parentElement.innerHTML = `<div class="empty-state">No product image added yet.</div>`;
    }
  }
  if (thumbsEl) {
    thumbsEl.innerHTML = images.map((img, idx) => `
      <button class="pdp-thumb ${idx === 0 ? "active" : ""}" data-img="${img}">
        <img src="${img}" alt="Product thumbnail ${idx + 1}" />
      </button>
    `).join("");
    thumbsEl.querySelectorAll(".pdp-thumb").forEach((btn) => {
      btn.onclick = () => {
        const img = btn.getAttribute("data-img");
        if (mainImageEl && img) mainImageEl.src = img;
        thumbsEl.querySelectorAll(".pdp-thumb").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
      };
    });
  }

  const videoWrap = document.getElementById("prodVideos");
  if (videoWrap) {
    const videos = Array.isArray(product.videos) ? product.videos.filter(Boolean) : [];
    videoWrap.innerHTML = videos.map((vid) => `
      <video src="${vid}" controls></video>
    `).join("");
    if (!videos.length) {
      videoWrap.innerHTML = "";
    }
  }

  const btn = document.getElementById("addToCart");
  if (btn) {
    if (product.stock <= 0) {
      btn.textContent = "Out of stock";
      btn.disabled = true;
    } else {
      btn.onclick = () => {
        const cart = addToCart(loadCart(), product);
        saveCart(cart);
        btn.textContent = "Added";
        setTimeout(() => { btn.textContent = "Add to cart"; }, 1000);
      };
    }
  }

  const relatedWrap = document.getElementById("relatedProducts");
  if (relatedWrap) {
    const related = (Array.isArray(allProducts) ? allProducts : [])
      .filter((p) => p.id !== product.id)
      .filter((p) => (p.categoryId || "") === (product.categoryId || ""))
      .slice(0, 8);

    if (!related.length) {
      relatedWrap.innerHTML = `<div class="empty-state">More products coming soon in this category.</div>`;
    } else {
      relatedWrap.innerHTML = related.map((p) => `
        <article class="related-card" data-related-open="${p.id}" role="button" tabindex="0">
          ${p.images?.[0]
            ? `<img src="${p.images[0]}" alt="${p.title}" />`
            : `<div class="related-fallback">${(p.title || "A")[0].toUpperCase()}</div>`
          }
          <h4>${p.title}</h4>
          <p>${p.brand || "AAHA"}${p.weight ? ` · ${p.weight}` : ""}</p>
          <div class="related-price">Rs ${p.price}</div>
        </article>
      `).join("");

      relatedWrap.querySelectorAll("[data-related-open]").forEach((card) => {
        const open = () => {
          const relatedId = card.getAttribute("data-related-open");
          if (!relatedId) return;
          window.location.href = `/menu/product.html?id=${relatedId}`;
        };
        card.onclick = open;
        card.onkeydown = (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            open();
          }
        };
      });
    }
  }
  initScrollReveal();
}

async function initCartPage() {
  const rows = document.getElementById("cartPageRows");
  if (!rows) return;

  let cart = loadCart();
  let settings = readMenuCache()?.settings || {};
  let allProducts = [];
  let selectedIds = new Set();
  const urlParams = new URLSearchParams(window.location.search);

  function render() {
    const totals = calculateTotals(cart);
    const count = getCartCount(cart);
    const allChecked = !!cart.length && selectedIds.size === cart.length;
    const partlyChecked = selectedIds.size > 0 && selectedIds.size < cart.length;

    const countEl = document.getElementById("cartPageCount");
    const subtotalEl = document.getElementById("cartPageSubtotal");
    const deliveryEl = document.getElementById("cartPageDelivery");
    const totalEl = document.getElementById("cartPageTotal");
    const emptyEl = document.getElementById("cartEmpty");
    const wrapEl = document.getElementById("cartTableWrap");
    const selectAllBtn = document.getElementById("selectAllBtn");
    const removeSelectedBtn = document.getElementById("removeSelectedBtn");
    const clearCartBtn = document.getElementById("clearCartBtn");
    const selectAllCheckbox = document.getElementById("selectAllCart");
    const checkoutBtn = document.getElementById("cartCheckoutBtn");
    const stickyPay = document.getElementById("cartStickyPay");
    const stickyItems = document.getElementById("cartStickyItems");
    const stickySaved = document.getElementById("cartStickySaved");

    if (countEl) countEl.textContent = `${count} item${count === 1 ? "" : "s"}`;
    if (subtotalEl) subtotalEl.textContent = `Rs ${totals.subtotal}`;
    if (deliveryEl) deliveryEl.textContent = `Rs ${totals.delivery}`;
    if (totalEl) totalEl.textContent = `Rs ${totals.total}`;
    if (emptyEl) emptyEl.style.display = cart.length ? "none" : "grid";
    if (wrapEl) wrapEl.style.display = cart.length ? "block" : "none";
    if (checkoutBtn) checkoutBtn.disabled = !cart.length;
    if (stickyPay) stickyPay.textContent = cart.length ? `Proceed · Rs ${totals.total}` : "Proceed";
    if (stickyItems) stickyItems.textContent = `${count} item${count === 1 ? "" : "s"}`;
    if (stickySaved) stickySaved.textContent = `You save Rs ${Math.round(totals.subtotal * 0.1)}`;
    if (clearCartBtn) clearCartBtn.disabled = !cart.length;
    if (removeSelectedBtn) removeSelectedBtn.disabled = !selectedIds.size;
    if (selectAllBtn) selectAllBtn.textContent = allChecked ? "Clear Selection" : "Select All";
    if (selectAllCheckbox) {
      selectAllCheckbox.checked = allChecked;
      selectAllCheckbox.indeterminate = partlyChecked;
      selectAllCheckbox.onchange = () => {
        selectedIds = selectAllCheckbox.checked ? new Set(cart.map((item) => item.product_id)) : new Set();
        render();
      };
    }

    if (!cart.length) {
      rows.innerHTML = "";
    } else {
      rows.innerHTML = cart.map((item) => `
        <tr class="cart-line">
          <td class="cart-select-col" data-cell="select">
            <input class="cart-check" type="checkbox" data-select-id="${item.product_id}" ${selectedIds.has(item.product_id) ? "checked" : ""} />
          </td>
          <td data-label="Item" data-cell="item">
            <div class="cart-item-name">${item.name}</div>
            <div class="small muted">Selected for WhatsApp order</div>
          </td>
          <td data-label="Qty">
            <input class="input cart-qty-input" type="number" min="1" value="${item.quantity}" data-qty-id="${item.product_id}" />
          </td>
          <td data-label="Price">Rs ${item.price}</td>
          <td data-label="Total"><strong>Rs ${item.price * item.quantity}</strong></td>
          <td data-label="Action">
            <button class="button secondary" data-remove-id="${item.product_id}">Remove</button>
          </td>
        </tr>
      `).join("");
    }

    rows.querySelectorAll("[data-select-id]").forEach((input) => {
      input.onchange = () => {
        const id = input.getAttribute("data-select-id");
        if (input.checked) selectedIds.add(id);
        else selectedIds.delete(id);
        render();
      };
    });

    rows.querySelectorAll("[data-qty-id]").forEach((input) => {
      input.onchange = () => {
        cart = updateQty(cart, input.getAttribute("data-qty-id"), Number(input.value));
        selectedIds = new Set([...selectedIds].filter((id) => cart.some((item) => item.product_id === id)));
        saveCart(cart);
        render();
      };
    });

    rows.querySelectorAll("[data-remove-id]").forEach((btn) => {
      btn.onclick = () => {
        cart = updateQty(cart, btn.getAttribute("data-remove-id"), 0);
        selectedIds.delete(btn.getAttribute("data-remove-id"));
        saveCart(cart);
        render();
      };
    });

    if (selectAllBtn) {
      selectAllBtn.onclick = () => {
        selectedIds = allChecked ? new Set() : new Set(cart.map((item) => item.product_id));
        render();
      };
    }

    if (removeSelectedBtn) {
      removeSelectedBtn.onclick = () => {
        if (!selectedIds.size) return;
        cart = cart.filter((item) => !selectedIds.has(item.product_id));
        selectedIds = new Set();
        saveCart(cart);
        render();
      };
    }

    if (clearCartBtn) {
      clearCartBtn.onclick = () => {
        if (!cart.length) return;
        cart = [];
        selectedIds = new Set();
        saveCart(cart);
        render();
      };
    }

    if (checkoutBtn) {
      checkoutBtn.onclick = () => checkoutCart(cart, settings, {
        slug: urlParams.get("slug") || settings.shortLinkSlug || "menu",
        linkRef: "cart_page"
      });
    }
    if (stickyPay) {
      stickyPay.onclick = () => checkoutCart(cart, settings, {
        slug: urlParams.get("slug") || settings.shortLinkSlug || "menu",
        linkRef: "cart_page_sticky"
      });
    }

    renderCartRecommendations();
  }

  function renderCartRecommendations() {
    const recWrap = document.getElementById("cartRecommendations");
    if (!recWrap) return;
    const inCart = new Set(cart.map((item) => item.product_id));
    const recommended = allProducts
      .filter((p) => !inCart.has(p.id))
      .filter((p) => Number(p.stock || 0) > 0)
      .slice(0, 8);

    if (!recommended.length) {
      recWrap.innerHTML = `<div class="empty-state">No recommendations right now.</div>`;
      return;
    }
    recWrap.innerHTML = recommended.map((p) => `
      <article class="rec-card">
        ${p.images?.[0] ? `<img src="${p.images[0]}" alt="${p.title}" />` : `<div class="rec-fallback">${(p.title || "A")[0].toUpperCase()}</div>`}
        <h4>${p.title}</h4>
        <p>${p.weight || "1 Pack"}</p>
        <div class="rec-foot">
          <strong>Rs ${p.price}</strong>
          <button class="button secondary" data-rec-add="${p.id}" type="button">+</button>
        </div>
      </article>
    `).join("");

    recWrap.querySelectorAll("[data-rec-add]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-rec-add");
        const product = allProducts.find((x) => x.id === id);
        if (!product) return;
        cart = addToCart(cart, product);
        saveCart(cart);
        render();
      };
    });
  }

  try {
    const [publicSettings, products] = await Promise.all([
      apiFetch("/api/settings/public"),
      apiFetch("/api/products").catch(() => [])
    ]);
    settings = publicSettings;
    allProducts = Array.isArray(products) ? products : [];
  } catch {}

  render();
}

window.MenuApp = { initMenu, initProductDetails, initCartPage };
