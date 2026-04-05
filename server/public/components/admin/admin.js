const API = (() => {
  const explicit = window.__AAHA_API_BASE__ || localStorage.getItem("AAHA_API_BASE");
  if (explicit) return explicit.replace(/\/$/, "");
  if (window.location.hostname.includes("web.app") || window.location.hostname.includes("firebaseapp.com")) {
    return "https://server-pi-olive.vercel.app";
  }
  return "";
})();

// Hard reset stale service workers/caches that can cause blank/old pages.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
}
if (window.caches && caches.keys) {
  caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
}

async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("aaha_token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function uploadMedia(base64Data, resourceType = "image") {
  const res = await apiFetch("/api/upload", {
    method: "POST",
    body: JSON.stringify({ data: base64Data, resourceType })
  });
  return res.url;
}

async function uploadFileToCloudinaryDirect(file, resourceType = "auto", folder = "aaha") {
  const sign = await apiFetch("/api/upload/signature", {
    method: "POST",
    body: JSON.stringify({ resourceType, folder })
  });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sign.apiKey);
  form.append("timestamp", String(sign.timestamp));
  form.append("signature", sign.signature);
  form.append("folder", sign.folder || folder);
  form.append("resource_type", sign.resourceType || resourceType);
  const endpoint = `https://api.cloudinary.com/v1_1/${sign.cloudName}/${sign.resourceType || resourceType}/upload`;
  const res = await fetch(endpoint, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Cloudinary upload failed");
  }
  return data.secure_url;
}
const PROMO_VIDEO_MAX_BYTES = 1024 * 1024 * 1024; // 1GB (provider/account limits may still be lower)

function setMessage(text) {
  const el = document.getElementById("notice");
  if (!el) return;
  if (!text) {
    el.style.display = "none";
    return;
  }
  el.textContent = text;
  el.style.display = "block";
}

  function requireAuth() {
    const user = JSON.parse(localStorage.getItem("aaha_user") || "null");
    if (!user) {
      window.location.href = "/admin/login.html";
      return null;
    }
    return user;
  }

  function applyNavPermissions(user) {
    const links = document.querySelectorAll(".sidebar-nav a[data-perm]");
    links.forEach((link) => {
      const perm = link.dataset.perm;
      if (!perm) return;
      if (user.role === "super_admin") {
        link.style.display = "";
        return;
      }
      const allowed = user.permissions && user.permissions[perm];
      link.style.display = allowed ? "" : "none";
    });
  }

  function hasPermission(user, perm) {
    if (!user) return false;
    if (user.role === "super_admin") return true;
    return !!(user.permissions && user.permissions[perm]);
  }

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function loadData(options = {}) {
  const {
    includeAnalytics = true,
    includeSettings = true
  } = options;

  const tasks = [
    apiFetch("/api/categories"),
    apiFetch("/api/products"),
    includeAnalytics ? apiFetch("/api/analytics?range=monthly") : Promise.resolve(null),
    includeSettings ? apiFetch("/api/settings/public") : Promise.resolve(null)
  ];

  const [cats, prods, analytics, settings] = await Promise.all(tasks);
  return { cats, prods, analytics, settings };
}

  function renderSidebar(user) {
  const name = document.getElementById("userName");
  if (name) name.textContent = user.name || user.username;
    document.querySelectorAll(".sidebar-nav a").forEach((link) => {
      if (link.getAttribute("href") === window.location.pathname) {
        link.classList.add("active");
      }
    const href = (link.getAttribute("href") || "").toLowerCase();
    const text = (link.textContent || "").toLowerCase();
      if (href.includes("customer") || text.includes("customer requirements")) {
        link.remove();
      }
    });
    applyNavPermissions(user);
    const logout = document.getElementById("logoutBtn");
  if (logout) logout.onclick = () => {
    localStorage.removeItem("aaha_token");
    localStorage.removeItem("aaha_user");
    window.location.href = "/admin/login.html";
  };
  ensureSidebarToggle();
}

function ensureSidebarToggle() {
  const layout = document.querySelector(".admin-layout");
  const sidebar = document.querySelector(".sidebar");
  const header = document.querySelector(".content-header");
  if (!layout || !sidebar || !header) return;
  if (document.getElementById("sidebarToggleBtn")) return;

  const btn = document.createElement("button");
  btn.id = "sidebarToggleBtn";
  btn.className = "sidebar-toggle";
  btn.type = "button";
  btn.setAttribute("aria-label", "Toggle navigation menu");
  btn.innerHTML = `
    <span></span>
    <span></span>
    <span></span>
  `;
  header.prepend(btn);

  const applyState = () => {
    const collapsed = layout.classList.contains("sidebar-collapsed");
    btn.classList.toggle("active", collapsed);
    btn.setAttribute("aria-expanded", String(!collapsed));
  };

  btn.addEventListener("click", () => {
    layout.classList.toggle("sidebar-collapsed");
    applyState();
  });
  applyState();
}

async function initLogin() {
  const form = document.getElementById("loginForm");
  const toggle = document.getElementById("togglePwd");
  const pwd = document.getElementById("password");
  if (toggle && pwd) {
    toggle.onclick = () => { pwd.type = pwd.type === "password" ? "text" : "password"; };
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const username = document.getElementById("username").value.trim();
      const password = document.getElementById("password").value;
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem("aaha_token", data.token);
      localStorage.setItem("aaha_user", JSON.stringify(data.user));
      window.location.href = "/admin/dashboard.html";
    } catch (err) {
      setMessage(err.message);
    }
  };
}

async function initDashboard() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);
  const { cats, prods, analytics } = await loadData();
  document.getElementById("totalSales").textContent = `Rs ${analytics?.totals?.totalSales || 0}`;
  document.getElementById("totalOrders").textContent = analytics?.totals?.totalOrders || 0;
  document.getElementById("catCount").textContent = cats.length;
  document.getElementById("prodCount").textContent = prods.length;

  const origin = window.location.origin;
  const customerLink = `${origin}/menu`;
  const linkInput = document.getElementById("portalLink");
  if (linkInput) linkInput.value = customerLink;
  const copyBtn = document.getElementById("copyPortal");
  if (copyBtn) {
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(customerLink);
        copyBtn.classList.add("copied");
        setTimeout(() => copyBtn.classList.remove("copied"), 1200);
      } catch {
        window.prompt("Copy link:", customerLink);
      }
    };
  }
}

function initLinks() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);

  const liveOrigin = "https://aaha-952ac.web.app";
  const origin = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? liveOrigin
    : window.location.origin;
  const hardAdmin = `${liveOrigin}/admin`;
  const hardMenu = `${liveOrigin}/menu`;
  const hardLinks = `${liveOrigin}/links`;
  const customer = `${origin}/menu`;
  const shortDefault = `${origin}/s/menu`;
  const customerInput = document.getElementById("customerLink");
  const adminInput = document.getElementById("adminLink");
  const customerMenuInput = document.getElementById("customerMenuLink");
  const linkPageInput = document.getElementById("linkPageUrl");
  const jwtInput = document.getElementById("jwtSecret");
  const jwtCopy = document.getElementById("copySecret");
  const jwtRole = document.getElementById("secretRole");
  const jwtHint = document.getElementById("secretHint");
  if (customerInput) customerInput.value = customer;
  if (adminInput) adminInput.value = `${origin}/admin`;
  if (customerMenuInput) customerMenuInput.value = `${origin}/menu`;
  if (linkPageInput) linkPageInput.value = `${origin}/links`;
  if (origin !== liveOrigin) {
    if (adminInput) adminInput.value = hardAdmin;
    if (customerMenuInput) customerMenuInput.value = hardMenu;
    if (linkPageInput) linkPageInput.value = hardLinks;
  }
  const shortInput = document.getElementById("shortLink");
  const msgInput = document.getElementById("linkMessage");
  const baseInput = document.getElementById("shortLinkBase");
  const slugInput = document.getElementById("shortLinkSlug");
  const genSlug = document.getElementById("generateSlug");
  const saveMsg = document.getElementById("saveLinkSettings");
  const saveBase = document.getElementById("saveShortLink");
  const totalEl = document.getElementById("linkTotal");
  const lastEl = document.getElementById("linkLast");
  const ordersEl = document.getElementById("linkOrders");
  const chartEl = document.getElementById("linkChart");
  const rangeSelect = document.getElementById("linkRange");
  const rangeFrom = document.getElementById("linkFrom");
  const rangeTo = document.getElementById("linkTo");
  const promoVideoInput = document.getElementById("promoVideoInput");
  const promoVideoDrop = document.getElementById("promoVideoDrop");
  const promoVideoUrlInput = document.getElementById("promoVideoUrl");
  const promoVideoPreview = document.getElementById("promoVideoPreview");
  const promoVideoFileName = document.getElementById("promoVideoFileName");
  const promoVideoStatus = document.getElementById("promoVideoStatus");
  const savePromoVideoBtn = document.getElementById("savePromoVideo");
  let stagedPromoVideoUrl = "";
  let stagedPromoVideoFile = null;
  let promoUploadInProgress = false;

  function setPromoStatus(text, type = "default") {
    if (!promoVideoStatus) return;
    promoVideoStatus.textContent = text || "";
    promoVideoStatus.classList.remove("success", "error", "working");
    if (type === "success") promoVideoStatus.classList.add("success");
    else if (type === "error") promoVideoStatus.classList.add("error");
    else if (type === "working") promoVideoStatus.classList.add("working");
  }

  function updateShortPreview(base, slug) {
    if (!shortInput) return;
    const safeSlug = slug || "menu";
    const baseUrl = base ? base.replace(/\/$/, "") : origin;
    shortInput.value = base ? `${baseUrl}/${safeSlug}` : `${baseUrl}/s/${safeSlug}`;
  }

  const secret = "aaha_jwt_2026_super_secret_9k3x";
  if (jwtInput) {
    if (user.role === "super_admin") {
      jwtInput.value = secret;
      if (jwtRole) jwtRole.textContent = "Super Admin";
      if (jwtHint) jwtHint.textContent = "Keep this secret stored safely.";
    } else {
      jwtInput.value = "****************";
      jwtInput.classList.add("masked");
      if (jwtCopy) jwtCopy.disabled = true;
      if (jwtRole) jwtRole.textContent = "Hidden";
    }
  }

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy");
      const input = document.getElementById(targetId);
      const value = input ? input.value : customer;
      try {
        await navigator.clipboard.writeText(value);
        btn.classList.add("copied");
        btn.title = "Copied";
        setTimeout(() => btn.classList.remove("copied"), 1200);
      } catch {
        window.prompt("Copy link:", value);
      }
    });
  });

  const installBtn = document.getElementById("installApp");
  function openWhatsAppMessage(message) {
    const encoded = encodeURIComponent(message);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `whatsapp://send?text=${encoded}`;
      return;
    }
    // Desktop: open WhatsApp Web in a new tab.
    window.open(`https://web.whatsapp.com/send?text=${encoded}`, "_blank", "noopener");
  }
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) {
      installBtn.style.display = "inline-flex";
      installBtn.disabled = false;
    }
  });
  if (installBtn) {
    installBtn.disabled = true;
    installBtn.onclick = async () => {
      if (!deferredPrompt) {
        setMessage("Install not available yet. Open in Chrome and allow the install prompt.");
        return;
      }
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.disabled = true;
    };
  }

  async function loadLinkSettings() {
    try {
      const settings = await apiFetch("/api/settings/public");
      const message = settings.linkMessage || "AAHA customer menu link:";
      const base = settings.shortLinkBase || "";
      const slug = settings.shortLinkSlug || "menu";
      const promoVideoUrl = settings.promoVideoUrl || "";
      if (msgInput) msgInput.value = message;
      if (baseInput) baseInput.value = base;
      if (slugInput) slugInput.value = slug;
      stagedPromoVideoUrl = promoVideoUrl;
      if (promoVideoUrlInput) promoVideoUrlInput.value = promoVideoUrl;
      if (promoVideoPreview) {
        promoVideoPreview.src = promoVideoUrl;
        promoVideoPreview.style.display = promoVideoUrl ? "block" : "none";
      }
      if (promoVideoFileName) promoVideoFileName.textContent = "";
      setPromoStatus(
        promoVideoUrl ? "Video already uploaded. You can replace it anytime." : "No video uploaded yet.",
        promoVideoUrl ? "success" : "default"
      );
      updateShortPreview(base, slug);
    } catch {}
  }

  async function loadLinkStats() {
    try {
      let query = "days=7";
      if (rangeSelect && rangeSelect.value === "30") query = "days=30";
      if (rangeSelect && rangeSelect.value === "custom" && rangeFrom?.value && rangeTo?.value) {
        query = `from=${rangeFrom.value}&to=${rangeTo.value}`;
      }
      const slug = slugInput?.value || "menu";
      const stats = await apiFetch(`/api/links/stats?${query}&slug=${encodeURIComponent(slug)}`);
      if (totalEl) totalEl.textContent = stats.total || 0;
      if (ordersEl) ordersEl.textContent = stats.totalOrders || 0;
      if (lastEl) {
        lastEl.textContent = stats.lastOpened?._seconds
          ? new Date(stats.lastOpened._seconds * 1000).toLocaleString()
          : "-";
      }
      if (chartEl) {
        const max = Math.max(1, ...stats.items.map((i) => i.count || 0));
        chartEl.innerHTML = stats.items.map((item) => `
          <div class="bar-row">
            <div class="bar-label">${item.date}</div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${((item.count || 0) / max) * 100}%"></div>
            </div>
          </div>
        `).join("");
      }
    } catch {}
  }

  if (saveMsg) {
    saveMsg.onclick = async () => {
      try {
        await apiFetch("/api/settings/links", {
          method: "PUT",
          body: JSON.stringify({ linkMessage: msgInput?.value || "" })
        });
        setMessage("Share message saved.");
      } catch (err) {
        setMessage(err.message);
      }
    };
  }

  if (saveBase) {
    saveBase.onclick = async () => {
      try {
        await apiFetch("/api/settings/links", {
          method: "PUT",
          body: JSON.stringify({
            shortLinkBase: baseInput?.value || "",
            shortLinkSlug: slugInput?.value || "menu"
          })
        });
        await loadLinkSettings();
        setMessage("Short link saved.");
      } catch (err) {
        setMessage(err.message);
      }
    };
  }

  if (genSlug) {
    genSlug.onclick = () => {
      const slug = Math.random().toString(36).slice(2, 8);
      if (slugInput) slugInput.value = slug;
      updateShortPreview(baseInput?.value || "", slug);
    };
  }

  if (baseInput) {
    baseInput.oninput = () => updateShortPreview(baseInput.value || "", slugInput?.value || "menu");
  }
  if (slugInput) {
    slugInput.oninput = () => updateShortPreview(baseInput?.value || "", slugInput.value || "menu");
  }

  if (rangeSelect) {
    rangeSelect.onchange = () => loadLinkStats();
  }
  if (rangeFrom) rangeFrom.onchange = () => loadLinkStats();
  if (rangeTo) rangeTo.onchange = () => loadLinkStats();

  function setPromoDropState(active) {
    if (!promoVideoDrop) return;
    promoVideoDrop.classList.toggle("dragover", !!active);
  }

  async function uploadPromoFile(file) {
    if (!file) return;
    try {
      const fileName = (file.name || "").toLowerCase();
      const looksLikeVideo = file.type.startsWith("video/") || /\.(mp4|webm|ogg|mov|m4v)$/i.test(fileName);
      if (!looksLikeVideo) {
        throw new Error("Please select a valid video file.");
      }
      if (file.size > PROMO_VIDEO_MAX_BYTES) {
        throw new Error("Video is above 1GB. Please choose a smaller video.");
      }
      promoUploadInProgress = true;
      if (savePromoVideoBtn) savePromoVideoBtn.disabled = true;
      if (promoVideoFileName) promoVideoFileName.textContent = `Selected: ${file.name}`;
      setMessage("Uploading promo video... please wait.");
      setPromoStatus("Uploading promo video... please wait.", "working");
      const uploadedUrl = await uploadFileToCloudinaryDirect(file, "video", "aaha/promo");
      stagedPromoVideoUrl = uploadedUrl;
      stagedPromoVideoFile = null;
      if (promoVideoUrlInput) promoVideoUrlInput.value = uploadedUrl;
      if (promoVideoPreview) {
        promoVideoPreview.src = uploadedUrl;
        promoVideoPreview.style.display = "block";
      }
      setMessage("Promo video uploaded. Click Save Promo Video to publish.");
      setPromoStatus("Video uploaded successfully. Click Save Promo Video to publish.", "success");
    } catch (err) {
      const msg = err?.message || "Failed to upload promo video.";
      if (/file size too large/i.test(msg)) {
        setMessage("Upload failed: provider file-size limit reached. Try a smaller video or higher upload plan.");
        setPromoStatus("Upload failed: provider file-size limit reached.", "error");
      } else {
        setMessage(msg);
        setPromoStatus(`Upload failed: ${msg}`, "error");
      }
    } finally {
      promoUploadInProgress = false;
      if (savePromoVideoBtn) savePromoVideoBtn.disabled = false;
    }
  }

  if (promoVideoInput) {
    promoVideoInput.onchange = async () => {
      const file = promoVideoInput.files?.[0];
      stagedPromoVideoFile = file || null;
      await uploadPromoFile(file);
      promoVideoInput.value = "";
    };
  }

  if (promoVideoDrop) {
    promoVideoDrop.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      if (promoVideoInput) promoVideoInput.click();
    });
    promoVideoDrop.addEventListener("dragover", (e) => {
      e.preventDefault();
      setPromoDropState(true);
    });
    promoVideoDrop.addEventListener("dragleave", () => setPromoDropState(false));
    promoVideoDrop.addEventListener("drop", async (e) => {
      e.preventDefault();
      setPromoDropState(false);
      const file = e.dataTransfer?.files?.[0];
      stagedPromoVideoFile = file || null;
      await uploadPromoFile(file);
    });
  }

  if (savePromoVideoBtn) {
    savePromoVideoBtn.onclick = async () => {
      try {
        if (promoUploadInProgress) {
          setMessage("Upload is in progress. Please wait.");
          setPromoStatus("Upload is in progress. Please wait.", "working");
          return;
        }
        if (!stagedPromoVideoUrl && stagedPromoVideoFile) {
          await uploadPromoFile(stagedPromoVideoFile);
        }
        if (!stagedPromoVideoUrl) {
          setMessage("Please select and upload a promotional video first.");
          setPromoStatus("Please select and upload a promotional video first.", "error");
          return;
        }
        savePromoVideoBtn.disabled = true;
        savePromoVideoBtn.textContent = "Saving...";
        setPromoStatus("Saving promotional video settings...", "working");
        await apiFetch("/api/settings/links", {
          method: "PUT",
          body: JSON.stringify({ promoVideoUrl: stagedPromoVideoUrl || "" })
        });
        setMessage("Promotional video updated for customer menu.");
        setPromoStatus("Promotional video saved and linked to customer menu.", "success");
        await loadLinkSettings();
      } catch (err) {
        setMessage(err.message || "Failed to save promotional video.");
        setPromoStatus(`Save failed: ${err.message || "Unknown error"}`, "error");
      } finally {
        savePromoVideoBtn.disabled = false;
        savePromoVideoBtn.textContent = "Save Promo Video";
      }
    };
  }

  loadLinkSettings();
  loadLinkStats();
}

async function initWhatsApp() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);
  const { settings } = await loadData();
  const listEl = document.getElementById("waNumberList");
  const addBtn = document.getElementById("addNumber");
  const saveBtn = document.getElementById("saveWhatsapp");
  const activeSelect = document.getElementById("activeNumber");
  const chatsEl = document.getElementById("waChats");
  const chatSearch = document.querySelector(".wa-search input");
  const activeAvatar = document.getElementById("waActiveAvatar");
  const activeName = document.getElementById("waActiveName");
  const activeMeta = document.getElementById("waActiveMeta");
  const activeTag = document.getElementById("waActiveTag");
  const openApp = document.getElementById("waOpenApp");
  const openWeb = document.getElementById("waOpenWeb");
  const contactName = document.getElementById("contactName");
  const contactNumber = document.getElementById("contactNumber");
  const contactTag = document.getElementById("contactTag");
  const contactLine = document.getElementById("contactLine");
  const contactOrders = document.getElementById("contactOrders");
  const saveContactDetails = document.getElementById("saveContactDetails");
  const saveContact = document.getElementById("saveContact");
  const deleteContact = document.getElementById("deleteContact");
  const editContactBtn = document.getElementById("editContactBtn");
  const contactNameAlt = document.getElementById("contactNameAlt");
  const contactNumberAlt = document.getElementById("contactNumberAlt");
  const contactTagAlt = document.getElementById("contactTagAlt");
  const contactLineAlt = document.getElementById("contactLineAlt");
  const contactOrdersAlt = document.getElementById("contactOrdersAlt");
  const saveContactAlt = document.getElementById("saveContactAlt");
  const deleteContactAlt = document.getElementById("deleteContactAlt");

  const statusButtons = document.querySelectorAll(".wa-status-btn");

  let numbers = Array.isArray(settings.whatsappNumbers) && settings.whatsappNumbers.length
    ? settings.whatsappNumbers
    : (settings.whatsappNumber ? [{
      id: "primary",
      label: "Primary",
      number: settings.whatsappNumber,
      isDefault: true
    }] : []);

  numbers = numbers.map((n, idx) => ({
    id: n.id || `line_${idx + 1}`,
    label: n.label || `Line ${idx + 1}`,
    number: n.number || "",
    isDefault: !!n.isDefault
  }));
  if (numbers.length && !numbers.some((n) => n.isDefault)) numbers[0].isDefault = true;
  const defaultLineId = numbers.find((n) => n.isDefault)?.id || "";

  let contacts = Array.isArray(settings.whatsappContacts) ? settings.whatsappContacts : [];
  contacts = contacts.map((c) => ({
    ...c,
    lineId: c.lineId || defaultLineId
  }));
  let activeChat = contacts.find((c) => c.lineId === defaultLineId) || contacts[0] || null;
  let editingContactId = null;

  function sanitizeNumber(value) {
    return (value || "").replace(/\D/g, "");
  }

  function normalizeIndianNumber(value) {
    let cleaned = sanitizeNumber(value);
    if (cleaned.startsWith("91") && cleaned.length > 10) {
      cleaned = cleaned.slice(2);
    }
    if (cleaned.length > 10) cleaned = cleaned.slice(-10);
    return cleaned;
  }

  function validatePhone(value) {
    const cleaned = normalizeIndianNumber(value);
    if (cleaned.length !== 10) {
      return { ok: false, msg: "Enter a 10-digit number (we add +91 automatically)." };
    }
    return { ok: true, cleaned };
  }

  function renderNumbers() {
    if (!listEl) return;
    listEl.innerHTML = numbers.length ? numbers.map((n, idx) => `
      <div class="wa-number-row" data-idx="${idx}">
        <input class="input" data-field="label" placeholder="Label" value="${n.label || ""}" />
        <input class="input" data-field="number" placeholder="10-digit number" inputmode="numeric" pattern="[0-9]*" value="${n.number || ""}" />
        <label class="checkbox">
          <input type="radio" name="waDefault" ${n.isDefault ? "checked" : ""} data-field="default" />
          <span>Default</span>
        </label>
        <button class="button secondary" data-open="${idx}">Open WhatsApp</button>
        <button class="button red" data-remove="${idx}">Remove</button>
      </div>
    `).join("") : `<div class="empty-state">No WhatsApp numbers added.</div>`;

    listEl.querySelectorAll("[data-field]").forEach((input) => {
      input.oninput = () => {
        const row = input.closest("[data-idx]");
        const index = Number(row.getAttribute("data-idx"));
        const field = input.getAttribute("data-field");
        if (field === "label") numbers[index].label = input.value;
        if (field === "number") {
          input.value = normalizeIndianNumber(input.value);
          numbers[index].number = input.value;
        }
      };
    });

    listEl.querySelectorAll("input[name='waDefault']").forEach((radio) => {
      radio.onchange = () => {
        const row = radio.closest("[data-idx]");
        const index = Number(row.getAttribute("data-idx"));
        numbers = numbers.map((n, i) => ({ ...n, isDefault: i === index }));
      };
    });

    listEl.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.onclick = () => {
        const index = Number(btn.getAttribute("data-remove"));
        numbers.splice(index, 1);
        if (numbers.length && !numbers.some((n) => n.isDefault)) {
          numbers[0].isDefault = true;
        }
        renderNumbers();
        renderActiveNumbers();
      };
    });

    listEl.querySelectorAll("[data-open]").forEach((btn) => {
      btn.onclick = () => {
        const index = Number(btn.getAttribute("data-open"));
        const num = numbers[index]?.number;
        if (!num) return;
        const phone = `91${normalizeIndianNumber(num)}`;
        window.location.href = `whatsapp://send?phone=${phone}`;
        setTimeout(() => {
          window.open(`https://wa.me/${phone}`, "_blank");
        }, 600);
      };
    });
  }

  function renderActiveNumbers() {
    if (!activeSelect) return;
    activeSelect.innerHTML = numbers.length ? numbers.map((n, idx) => `
      <option value="${n.id || idx}" ${n.isDefault ? "selected" : ""}>${n.label || `Line ${idx + 1}`} · ${n.number || "-"}</option>
    `).join("") : `<option value="">No numbers</option>`;
    const options = numbers.length ? numbers.map((n, idx) => `
      <option value="${n.id || idx}">${n.label || `Line ${idx + 1}`} · ${n.number || "-"}</option>
    `).join("") : `<option value="">No numbers</option>`;
    if (contactLine) contactLine.innerHTML = options;
    if (contactLineAlt) contactLineAlt.innerHTML = options;
  }

  function renderChats() {
    if (!chatsEl) return;
    const term = (chatSearch?.value || "").toLowerCase();
    const activeId = activeSelect?.value || numbers.find((n) => n.isDefault)?.id || "";
    const filtered = contacts
      .filter((chat) => (chat.lineId || "") === activeId)
      .filter((chat) =>
        (chat.name || "").toLowerCase().includes(term) ||
        (chat.number || "").toLowerCase().includes(term) ||
        (chat.tag || "").toLowerCase().includes(term)
      );
    chatsEl.innerHTML = filtered.length ? filtered.map((chat) => `
      <button class="wa-chat-item ${activeChat?.id === chat.id ? "active" : ""}" data-chat="${chat.id}">
        <div class="wa-avatar">${chat.name?.[0] || "C"}</div>
        <div>
          <div class="wa-name">${chat.name || "Customer"}</div>
          <div class="wa-preview">${chat.tag || "Customer"} · +91 ${chat.number || ""}</div>
        </div>
        <span class="wa-time">${chat.status || "In Process"}</span>
      </button>
    `).join("") : `<div class="empty-state">No Contact Added Yet</div>`;

    chatsEl.querySelectorAll("[data-chat]").forEach((btn) => {
      btn.onclick = () => {
        const chat = contacts.find((c) => c.id === btn.getAttribute("data-chat"));
        if (chat) {
          activeChat = chat;
          renderChats();
          renderActiveChat();
        }
      };
    });
  }

  function renderActiveChat() {
    if (!activeChat) {
      if (activeName) activeName.textContent = "Select a contact";
      if (activeMeta) activeMeta.textContent = "";
      if (activeTag) activeTag.textContent = "";
      if (openWeb) openWeb.href = "#";
      if (openApp) openApp.dataset.phone = "";
      return;
    }
    if (activeAvatar) activeAvatar.textContent = activeChat.name?.[0] || "C";
    if (activeName) activeName.textContent = activeChat.name || "Customer";
    if (activeMeta) activeMeta.textContent = activeChat.number ? `+91 ${activeChat.number}` : "";
    if (activeTag) activeTag.textContent = activeChat.tag || "Customer";
    const phone = `91${normalizeIndianNumber(activeChat.number)}`;
    if (openWeb) openWeb.href = `https://wa.me/${phone}`;
    if (openApp) openApp.dataset.phone = phone;
    if (contactName) contactName.value = activeChat.name || "";
    if (contactNumber) contactNumber.value = activeChat.number || "";
    if (contactTag) contactTag.value = activeChat.tag || "";
    if (contactLine) contactLine.value = activeChat.lineId || "";
    if (contactOrders) contactOrders.value = activeChat.orderDetails || "";
    if (contactNameAlt) contactNameAlt.value = activeChat.name || "";
    if (contactNumberAlt) contactNumberAlt.value = activeChat.number || "";
    if (contactTagAlt) contactTagAlt.value = activeChat.tag || "";
    if (contactLineAlt) contactLineAlt.value = activeChat.lineId || "";
    if (contactOrdersAlt) contactOrdersAlt.value = activeChat.orderDetails || "";
    statusButtons.forEach((btn) => {
      btn.classList.toggle("active", (activeChat.status || "inprocess") === btn.dataset.status);
    });
  }

  if (addBtn) {
    addBtn.onclick = () => {
      numbers.push({
        id: `line_${Date.now()}`,
        label: `Line ${numbers.length + 1}`,
        number: "",
        isDefault: numbers.length === 0
      });
      renderNumbers();
      renderActiveNumbers();
    };
  }

  if (saveBtn) {
    saveBtn.onclick = async () => {
      try {
        const cleaned = [];
        for (let idx = 0; idx < numbers.length; idx += 1) {
          const n = numbers[idx];
          if (!n.number || !n.number.trim()) continue;
          const check = validatePhone(n.number);
          if (!check.ok) {
            setMessage(`Line ${idx + 1}: ${check.msg}`);
            return;
          }
          cleaned.push({
            id: n.id || `line_${idx + 1}`,
            label: n.label || `Line ${idx + 1}`,
            number: check.cleaned,
            isDefault: !!n.isDefault
          });
        }

        if (cleaned.length && !cleaned.some((n) => n.isDefault)) {
          cleaned[0].isDefault = true;
        }
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: cleaned, whatsappContacts: contacts })
        });
        setMessage("WhatsApp numbers updated.");
      } catch (err) {
        setMessage(err.message);
      }
    };
  }

  if (activeSelect) {
    activeSelect.onchange = () => {
      const id = activeSelect.value;
      numbers = numbers.map((n) => ({ ...n, isDefault: (n.id || n.number) === id }));
      renderNumbers();
      renderChats();
      activeChat = contacts.find((c) => c.lineId === id) || null;
      renderActiveChat();
    };
  }

  if (chatSearch) {
    chatSearch.oninput = () => renderChats();
  }

  if (openApp) {
    openApp.onclick = () => {
      const phone = openApp.dataset.phone;
      if (!phone) return;
      window.location.href = `whatsapp://send?phone=${phone}`;
    };
  }

  if (contactNumber) {
    contactNumber.oninput = () => {
      contactNumber.value = normalizeIndianNumber(contactNumber.value);
    };
  }
  if (contactNumberAlt) {
    contactNumberAlt.oninput = () => {
      contactNumberAlt.value = normalizeIndianNumber(contactNumberAlt.value);
    };
  }

  if (saveContactDetails) {
    saveContactDetails.onclick = async () => {
      if (!activeChat) return;
      activeChat.orderDetails = contactOrders?.value.trim() || "";
      try {
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: numbers, whatsappContacts: contacts })
        });
        setMessage("Order details updated.");
      } catch (err) {
        setMessage(err.message);
      }
      renderChats();
      renderActiveChat();
    };
  }

  const waTabButtons = document.querySelectorAll(".tab-button");
  const waTabSections = document.querySelectorAll(".tab-section");
  function activateWaTab(name) {
    waTabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === name));
    waTabSections.forEach((section) => section.classList.toggle("active", section.dataset.section === name));
  }
  if (waTabButtons.length) {
    waTabButtons.forEach((btn) => {
      btn.onclick = () => activateWaTab(btn.dataset.tab);
    });
  }

  statusButtons.forEach((btn) => {
    btn.onclick = () => {
      if (!activeChat) return;
      activeChat.status = btn.dataset.status;
      renderActiveChat();
      renderChats();
    };
  });

  if (editContactBtn) {
    editContactBtn.onclick = () => {
      if (!activeChat) return;
      editingContactId = activeChat.id;
      if (contactName) contactName.focus();
    };
  }

  if (saveContact) {
    saveContact.onclick = async () => {
      if (!contactNumber) return;
      const phoneCheck = validatePhone(contactNumber.value);
      if (!phoneCheck.ok) {
        setMessage(phoneCheck.msg);
        return;
      }
      const lineId = contactLine?.value || numbers.find((n) => n.isDefault)?.id || "";
      const payload = {
        id: editingContactId || `contact_${Date.now()}`,
        name: contactName?.value.trim() || "Customer",
        number: phoneCheck.cleaned,
        tag: contactTag?.value.trim() || "Customer",
        status: activeChat?.status || "inprocess",
        lineId,
        orderDetails: contactOrders?.value.trim() || ""
      };
      if (editingContactId) {
        contacts = contacts.map((c) => (c.id === editingContactId ? payload : c));
        activeChat = payload;
      } else {
        contacts = [payload, ...contacts];
        activeChat = payload;
      }
      try {
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: numbers, whatsappContacts: contacts })
        });
        setMessage("Contact saved.");
      } catch (err) {
        setMessage(err.message);
      }
      editingContactId = null;
      renderChats();
      renderActiveChat();
    };
  }

  if (saveContactAlt) {
    saveContactAlt.onclick = async () => {
      if (!contactNumberAlt) return;
      const phoneCheck = validatePhone(contactNumberAlt.value);
      if (!phoneCheck.ok) {
        setMessage(phoneCheck.msg);
        return;
      }
      const lineId = contactLineAlt?.value || numbers.find((n) => n.isDefault)?.id || "";
      const payload = {
        id: editingContactId || `contact_${Date.now()}`,
        name: contactNameAlt?.value.trim() || "Customer",
        number: phoneCheck.cleaned,
        tag: contactTagAlt?.value.trim() || "Customer",
        status: activeChat?.status || "inprocess",
        lineId,
        orderDetails: contactOrdersAlt?.value.trim() || ""
      };
      if (editingContactId) {
        contacts = contacts.map((c) => (c.id === editingContactId ? payload : c));
        activeChat = payload;
      } else {
        contacts = [payload, ...contacts];
        activeChat = payload;
      }
      try {
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: numbers, whatsappContacts: contacts })
        });
        setMessage("Contact saved.");
      } catch (err) {
        setMessage(err.message);
      }
      editingContactId = null;
      renderChats();
      renderActiveChat();
    };
  }

  if (deleteContact) {
    deleteContact.onclick = async () => {
      if (!activeChat) return;
      if (!confirm("Delete this contact?")) return;
      contacts = contacts.filter((c) => c.id !== activeChat.id);
      activeChat = contacts[0] || null;
      try {
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: numbers, whatsappContacts: contacts })
        });
        setMessage("Contact deleted.");
      } catch (err) {
        setMessage(err.message);
      }
      renderChats();
      renderActiveChat();
    };
  }

  if (deleteContactAlt) {
    deleteContactAlt.onclick = async () => {
      if (!activeChat) return;
      if (!confirm("Delete this contact?")) return;
      contacts = contacts.filter((c) => c.id !== activeChat.id);
      activeChat = contacts[0] || null;
      try {
        await apiFetch("/api/settings/whatsapp", {
          method: "PUT",
          body: JSON.stringify({ whatsappNumbers: numbers, whatsappContacts: contacts })
        });
        setMessage("Contact deleted.");
      } catch (err) {
        setMessage(err.message);
      }
      renderChats();
      renderActiveChat();
    };
  }

  renderNumbers();
  renderActiveNumbers();
  renderChats();
  renderActiveChat();
}

async function initCategories() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);
  const data = await loadData();
  let cats = data.cats || [];
  let prods = data.prods || [];
  const list = document.getElementById("categoryList");
  const productsWrap = document.getElementById("categoryProducts");
  const title = document.getElementById("activeCategoryTitle");
  const meta = document.getElementById("activeCategoryMeta");
  const details = document.getElementById("categoryDetails");
  const selectAllCategories = document.getElementById("selectAllCategories");
  const deleteSelectedCategories = document.getElementById("deleteSelectedCategories");
  const productToolbar = document.getElementById("categoryProductToolbar");
  let activeCategoryId = null;
  const selectedCategoryIds = new Set();
  const selectedCategoryProductIds = new Set();

  function updateCategorySelectionUI() {
    if (selectAllCategories) {
      selectAllCategories.checked = !!cats.length && cats.every((c) => selectedCategoryIds.has(c.id));
    }
    if (deleteSelectedCategories) {
      deleteSelectedCategories.disabled = selectedCategoryIds.size === 0;
    }
  }

  function renderCategoryChips() {
    list.innerHTML = cats.length ? cats.map((c) => {
      const count = prods.filter((p) => p.categoryId === c.id).length;
      return `
        <div class="category-menu-card ${activeCategoryId === c.id ? "active" : ""}" data-cat="${c.id}">
          <input class="category-select" type="checkbox" data-select="${c.id}" ${selectedCategoryIds.has(c.id) ? "checked" : ""} />
          <div class="category-avatar" data-image="${c.image || ""}" data-upload="${c.id}">
            ${c.image ? `<img src="${c.image}" alt="${c.name}" />` : `<span class="plus">+</span>`}
          </div>
          <div class="category-info">
            <div class="category-name">${c.name}</div>
            <div class="category-count">${count}</div>
          </div>
          <button class="category-card-delete" data-del="${c.id}">×</button>
          <input class="category-file" type="file" accept="image/*" data-file="${c.id}" />
        </div>
      `;
    }).join("") : `<div class="empty-state">No categories added.</div>`;

    list.querySelectorAll("[data-cat]").forEach((card) => {
      card.onclick = (e) => {
        if (e.target.closest("[data-del]") || e.target.closest("[data-select]")) return;
        showCategory(card.getAttribute("data-cat"));
      };
    });
    list.querySelectorAll("[data-select]").forEach((box) => {
      box.onclick = (e) => e.stopPropagation();
      box.onchange = () => {
        const id = box.getAttribute("data-select");
        if (box.checked) selectedCategoryIds.add(id);
        else selectedCategoryIds.delete(id);
        updateCategorySelectionUI();
      };
    });
    list.querySelectorAll("[data-del]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-del");
        if (!confirm("Delete this category?")) return;
        const previous = [...cats];
        try {
          await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
          cats = cats.filter((c) => c.id !== id);
          selectedCategoryIds.delete(id);
          if (activeCategoryId === id) {
            activeCategoryId = null;
            title.textContent = "Select a category";
            meta.textContent = "Choose a category to view its products.";
            details.classList.remove("open");
            details.innerHTML = "";
            productsWrap.classList.remove("open");
            productsWrap.innerHTML = "";
            if (productToolbar) {
              productToolbar.classList.remove("active");
              productToolbar.innerHTML = "";
            }
          }
          renderCategoryChips();
        } catch (err) {
          cats = previous;
          renderCategoryChips();
          setMessage(err.message);
        }
      };
    });

    list.querySelectorAll("[data-upload]").forEach((avatar) => {
      avatar.onclick = (e) => {
        e.stopPropagation();
        const id = avatar.getAttribute("data-upload");
        const input = list.querySelector(`[data-file="${id}"]`);
        if (input) input.click();
      };
    });
    list.querySelectorAll("[data-file]").forEach((input) => {
      input.onchange = async () => {
        const id = input.getAttribute("data-file");
        const file = input.files?.[0];
        if (!file) return;
        try {
          const base64Data = await toBase64(file);
          const image = await uploadMedia(base64Data, "image");
          await apiFetch(`/api/categories/${id}`, {
            method: "PUT",
            body: JSON.stringify({ image })
          });
          const cat = cats.find((c) => c.id === id);
          if (cat) cat.image = image;
          renderCategoryChips();
          if (activeCategoryId === id) showCategory(id);
        } catch (err) {
          setMessage(err.message);
        }
      };
    });
    updateCategorySelectionUI();
  }

  function showCategory(id) {
    activeCategoryId = id;
    renderCategoryChips();
    const cat = cats.find((c) => c.id === id);
    const items = prods.filter((p) => p.categoryId === id);
    selectedCategoryProductIds.clear();
    title.textContent = cat ? cat.name : "Select a category";
    meta.textContent = cat ? `${items.length} products` : "Choose a category to view its products.";
    if (details) {
      details.innerHTML = cat ? `
        <div class="category-details-card">
          ${cat.image ? `<img src="${cat.image}" alt="${cat.name}" />` : `<div class="category-fallback">${cat.name[0] || "C"}</div>`}
          <div>
            <div class="eyebrow">Category</div>
            <h3>${cat.name}</h3>
            <p class="muted">${items.length} products in this category</p>
          </div>
          <button class="category-close" id="closeCategory">×</button>
        </div>
      ` : "";
      details.classList.add("open");
    }
    productsWrap.classList.add("open");
    productsWrap.innerHTML = items.length ? items.map((p) => `
      <div class="mini-card">
        <input type="checkbox" class="row-check" data-select="${p.id}" />
        ${p.images?.[0] ? `<img src="${p.images[0]}" alt="${p.title}" />` : `<div class="item-fallback">+</div>`}
        <div class="mini-title">${p.title}</div>
        <div class="mini-meta">Rs ${p.price}</div>
        <div class="mini-actions">
          <button class="button secondary" data-edit="${p.id}">Edit</button>
          <button class="button red" data-delete="${p.id}">Delete</button>
        </div>
      </div>
    `).join("") : `<div class="empty-state">No product is added.</div>`;

    if (productToolbar) {
      productToolbar.classList.toggle("active", items.length > 0);
      productToolbar.innerHTML = items.length ? `
        <label class="checkbox">
          <input id="selectAllCategoryProducts" type="checkbox" />
          <span>Select all products</span>
        </label>
        <button id="deleteSelectedCategoryProducts" class="button red" disabled>Delete Selected</button>
      ` : "";
    }

    productsWrap.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.onclick = () => {
        window.location.href = `/admin/products.html?edit=${btn.getAttribute("data-edit")}`;
      };
    });
    productsWrap.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-delete");
        if (!confirm("Delete this product?")) return;
        try {
          await apiFetch(`/api/products/${id}`, { method: "DELETE" });
          prods = prods.filter((p) => p.id !== id);
          renderCategoryChips();
          showCategory(activeCategoryId);
        } catch (err) {
          setMessage(err.message);
        }
      };
    });

    productsWrap.querySelectorAll("[data-select]").forEach((box) => {
      box.onchange = () => {
        const pid = box.getAttribute("data-select");
        if (box.checked) selectedCategoryProductIds.add(pid);
        else selectedCategoryProductIds.delete(pid);
        const deleteBtn = document.getElementById("deleteSelectedCategoryProducts");
        const selectAll = document.getElementById("selectAllCategoryProducts");
        if (selectAll) selectAll.checked = items.every((p) => selectedCategoryProductIds.has(p.id));
        if (deleteBtn) deleteBtn.disabled = selectedCategoryProductIds.size === 0;
      };
    });

    const selectAll = document.getElementById("selectAllCategoryProducts");
    if (selectAll) {
      selectAll.onchange = () => {
        if (selectAll.checked) {
          items.forEach((p) => selectedCategoryProductIds.add(p.id));
        } else {
          selectedCategoryProductIds.clear();
        }
        showCategory(activeCategoryId);
      };
    }
    const deleteBtn = document.getElementById("deleteSelectedCategoryProducts");
    if (deleteBtn) {
      deleteBtn.onclick = async () => {
        if (!selectedCategoryProductIds.size) return;
        if (!confirm("Delete selected products?")) return;
        const ids = Array.from(selectedCategoryProductIds);
        prods = prods.filter((p) => !selectedCategoryProductIds.has(p.id));
        selectedCategoryProductIds.clear();
        renderCategoryChips();
        showCategory(activeCategoryId);
        try {
          await Promise.all(ids.map((pid) => apiFetch(`/api/products/${pid}`, { method: "DELETE" })));
          setMessage("Selected products deleted.");
        } catch (err) {
          setMessage(err.message);
        }
      };
    }

    const closeBtn = document.getElementById("closeCategory");
    if (closeBtn) {
      closeBtn.onclick = () => {
        activeCategoryId = null;
        title.textContent = "Select a category";
        meta.textContent = "Choose a category to view its products.";
        details.classList.remove("open");
        details.innerHTML = "";
        productsWrap.classList.remove("open");
        productsWrap.innerHTML = "";
        if (productToolbar) {
          productToolbar.classList.remove("active");
          productToolbar.innerHTML = "";
        }
        renderCategoryChips();
      };
    }
  }

  renderCategoryChips();

  productsWrap.classList.add("collapse");
  document.getElementById("saveCategory").onclick = async () => {
    try {
      const name = document.getElementById("catName").value.trim();
      const created = await apiFetch("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name })
      });
      cats = [{ id: created.id, ...created }, ...cats];
      document.getElementById("catName").value = "";
      renderCategoryChips();
      setMessage("Category added.");
    } catch (err) {
      setMessage(err.message);
    }
  };

  if (selectAllCategories) {
    selectAllCategories.onchange = () => {
      if (selectAllCategories.checked) {
        cats.forEach((c) => selectedCategoryIds.add(c.id));
      } else {
        selectedCategoryIds.clear();
      }
      renderCategoryChips();
    };
  }

  if (deleteSelectedCategories) {
    deleteSelectedCategories.onclick = async () => {
      if (!selectedCategoryIds.size) return;
      if (!confirm("Delete selected categories?")) return;
      const ids = Array.from(selectedCategoryIds);
      const previous = [...cats];
      cats = cats.filter((c) => !selectedCategoryIds.has(c.id));
      selectedCategoryIds.clear();
      renderCategoryChips();
      try {
        await Promise.all(ids.map((cid) => apiFetch(`/api/categories/${cid}`, { method: "DELETE" })));
        setMessage("Selected categories deleted.");
      } catch (err) {
        cats = previous;
        renderCategoryChips();
        setMessage(err.message);
      }
    };
  }
}

async function initProducts() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);

  const tabButtons = document.querySelectorAll(".tab-button");
  const tabSections = document.querySelectorAll(".tab-section");
  function activateTab(name, options = {}) {
    tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === name));
    tabSections.forEach((section) => section.classList.toggle("active", section.dataset.section === name));
    if (name === "create" && !options.keepEdit) setEditMode(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (tabButtons.length) {
    tabButtons.forEach((btn) => {
      btn.onclick = () => activateTab(btn.dataset.tab);
    });
  }

  let cats = [];
  let prods = [];
  try {
    const data = await loadData({ includeAnalytics: false, includeSettings: false });
    cats = data.cats || [];
    prods = data.prods || [];
  } catch (err) {
    setMessage("Unable to load products right now. Please check the server.");
    return;
  }
  let categories = [...cats];
  let editingId = null;
  let editingProduct = null;
  let imageItems = [];
  let videoItems = [];
  let selectedCategoryId = "";
  const categoryOptions = document.getElementById("categoryOptions");
  const categorySearch = document.getElementById("categorySearch");
  const categoryEmpty = document.getElementById("categoryEmpty");
  const categorySelected = document.getElementById("categorySelected");

  function renderCategoryOptions(filter = "", open = false) {
    const term = filter.toLowerCase();
    const list = categories.filter((c) => c.name.toLowerCase().includes(term));
    categoryOptions.innerHTML = list.length ? list.map((c) => `
      <div class="category-option" data-cat="${c.id}">${c.name}</div>
    `).join("") : "";
    if (categoryEmpty) categoryEmpty.style.display = open && !list.length ? "block" : "none";
    if (categoryOptions) categoryOptions.classList.toggle("open", open);
    categoryOptions.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.onclick = () => {
        selectedCategoryId = btn.getAttribute("data-cat");
        const cat = categories.find((c) => c.id === selectedCategoryId);
        if (categorySearch) categorySearch.value = cat ? cat.name : "";
        categoryOptions.classList.remove("open");
        if (categoryEmpty) categoryEmpty.style.display = "none";
      };
    });
  }
  if (categorySearch) {
    categorySearch.oninput = (e) => renderCategoryOptions(e.target.value, true);
    categorySearch.onfocus = () => renderCategoryOptions(categorySearch.value, true);
  }
  document.addEventListener("click", (e) => {
    if (!categorySearch?.contains(e.target) && !categoryOptions?.contains(e.target)) {
      categoryOptions?.classList.remove("open");
      if (categoryEmpty) categoryEmpty.style.display = "none";
    }
  });
  if (categoryOptions) renderCategoryOptions("", false);

  const table = document.getElementById("productRows");
  const selectAllProducts = document.getElementById("selectAllProducts");
  const deleteSelectedProducts = document.getElementById("deleteSelectedProducts");
  const stockFilter = document.getElementById("stockFilter");
  const categoryFilterProducts = document.getElementById("categoryFilterProducts");
  const bulkStockValue = document.getElementById("bulkStockValue");
  const applyBulkStock = document.getElementById("applyBulkStock");
  const refreshProductsBtn = document.getElementById("refreshProductsBtn");
  const productSyncStatus = document.getElementById("productSyncStatus");
  const productStatTotal = document.getElementById("productStatTotal");
  const productStatOut = document.getElementById("productStatOut");
  const productLastSync = document.getElementById("productLastSync");
  const selectedProductIds = new Set();
  let stockFilterValue = "all";
  let categoryFilterValue = "all";
  let catMap = new Map(categories.map((c) => [c.id, c.name]));
  let refreshTimer = null;
  let isRefreshingProducts = false;

  const sortProducts = (list) => [...list].sort((a, b) => (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }));
  const formatProductSyncTime = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  function refreshCatMap() {
    catMap = new Map(categories.map((c) => [c.id, c.name]));
  }

  function getFilteredProducts() {
    return sortProducts(prods.filter((p) => {
      if (stockFilterValue === "out" && Number(p.stock ?? 0) > 0) return false;
      if (categoryFilterValue !== "all" && p.categoryId !== categoryFilterValue) return false;
      return true;
    }));
  }

  function setProductSyncStatus(text, mode = "ok") {
    if (!productSyncStatus) return;
    productSyncStatus.textContent = text;
    productSyncStatus.className = `sync-pill ${mode}`;
  }

  function renderProductStats() {
    const outOfStock = prods.filter((p) => Number(p.stock ?? 0) <= 0).length;
    if (productStatTotal) productStatTotal.textContent = prods.length;
    if (productStatOut) productStatOut.textContent = outOfStock;
  }

  function rerenderProductsView() {
    refreshCatMap();
    renderCategoryFilterOptions();
    renderCategoryOptions(categorySearch ? categorySearch.value : "", categoryOptions?.classList.contains("open"));
    renderProductTable();
  }

  async function refreshProducts(options = {}) {
    if (isRefreshingProducts) return;
    isRefreshingProducts = true;
    setProductSyncStatus(options.manual ? "Refreshing…" : "Live syncing…", "working");
    try {
      const previousIds = new Set(prods.map((product) => product.id));
      const [nextCategories, nextProducts] = await Promise.all([
        apiFetch("/api/categories"),
        apiFetch("/api/products")
      ]);
      categories = Array.isArray(nextCategories) ? nextCategories : [];
      prods = Array.isArray(nextProducts)
        ? nextProducts.map((product) => ({ ...product, __isNew: !previousIds.has(product.id) }))
        : [];
      Array.from(selectedProductIds).forEach((id) => {
        if (!prods.some((product) => product.id === id)) selectedProductIds.delete(id);
      });
      rerenderProductsView();
      const newCount = prods.filter((product) => product.__isNew).length;
      if (newCount && !options.silent) {
        setMessage(`${newCount} new product${newCount === 1 ? "" : "s"} synced.`);
      } else if (options.manual) {
        setMessage("Products refreshed.");
      }
      if (productLastSync) productLastSync.textContent = formatProductSyncTime();
      setProductSyncStatus(`Live • ${formatProductSyncTime()}`, "ok");
    } catch (err) {
      setProductSyncStatus("Live update paused", "error");
      if (!options.silent) setMessage(err.message);
    } finally {
      isRefreshingProducts = false;
    }
  }

  function startProductAutoRefresh() {
    if (refreshTimer) window.clearInterval(refreshTimer);
    refreshTimer = window.setInterval(() => {
      if (document.hidden) return;
      refreshProducts({ silent: true });
    }, 8000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshProducts({ silent: true });
    });
    window.addEventListener("beforeunload", () => {
      if (refreshTimer) window.clearInterval(refreshTimer);
    }, { once: true });
  }

  function renderCategoryFilterOptions() {
    if (!categoryFilterProducts) return;
    const previous = categoryFilterValue || categoryFilterProducts.value || "all";
    categoryFilterProducts.innerHTML = `<option value="all">All Categories</option>` + categories
      .slice()
      .sort((a, b) => (a.name || "").localeCompare(b.name || "", "en", { sensitivity: "base" }))
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join("");
    categoryFilterProducts.value = categories.some((c) => c.id === previous) ? previous : "all";
    categoryFilterValue = categoryFilterProducts.value;
  }

  function updateProductSelectionUI(list) {
    if (selectAllProducts) {
      selectAllProducts.checked = !!list.length && list.every((p) => selectedProductIds.has(p.id));
    }
    if (deleteSelectedProducts) {
      deleteSelectedProducts.disabled = selectedProductIds.size === 0;
    }
    if (applyBulkStock) {
      const qty = Number(bulkStockValue?.value || 0);
      applyBulkStock.disabled = selectedProductIds.size === 0 || Number.isNaN(qty);
    }
  }

  function renderProductTable() {
    const sortedProds = getFilteredProducts();
    table.innerHTML = sortedProds.length ? sortedProds.map((p) => `
      <tr>
        <td><input type="checkbox" class="row-check" data-select="${p.id}" ${selectedProductIds.has(p.id) ? "checked" : ""} /></td>
        <td>
          ${p.images?.[0]
            ? `<img src="${p.images[0]}" style="width:48px;height:48px;border-radius:10px;object-fit:cover" />`
            : `<button class="media-add" data-edit="${p.id}" title="Add images">+</button>`}
        </td>
        <td>
          <div class="title">${p.title}</div>
          <div class="muted small">${p.brand || "Unbranded"}</div>
          <div class="thumb-row">
            ${(p.images || []).slice(0, 3).map((img) => `<img src="${img}" />`).join("")}
            ${(p.videos || []).length ? `<span class="video-badge">${p.videos.length} video</span>` : ""}
          </div>
        </td>
        <td>${catMap.get(p.categoryId) || "-"}</td>
        <td>Rs ${p.price}</td>
        <td>${p.weight || "-"}</td>
        <td>${p.stock ?? 0}</td>
        <td>
          <div class="action-row">
            <button class="button secondary" data-edit="${p.id}">Edit</button>
            <button class="button red" data-delete="${p.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join("") : `
      <tr>
        <td colspan="8">
          <div class="empty-state">No product is added.</div>
        </td>
      </tr>
    `;

    table.querySelectorAll("[data-select]").forEach((box) => {
      box.onchange = () => {
        const id = box.getAttribute("data-select");
        if (box.checked) selectedProductIds.add(id);
        else selectedProductIds.delete(id);
        updateProductSelectionUI(sortedProds);
      };
    });

    table.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.onclick = () => {
        const product = prods.find((p) => p.id === btn.getAttribute("data-edit"));
        if (product) {
          activateTab("create", { keepEdit: true });
          setEditMode(product);
          if (btn.classList.contains("media-add")) {
            setTimeout(() => imageInput?.click(), 200);
          }
        }
      };
    });

    table.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-delete");
        if (!confirm("Delete this product?")) return;
        const previous = [...prods];
        prods = prods.filter((p) => p.id !== id);
        selectedProductIds.delete(id);
        renderProductTable();
        try {
          setProductSyncStatus("Deleting…", "working");
          await apiFetch(`/api/products/${id}`, { method: "DELETE" });
          setMessage("Product deleted.");
          await refreshProducts({ silent: true });
        } catch (err) {
          prods = previous;
          renderProductTable();
          setMessage(err.message);
        }
      };
    });

    updateProductSelectionUI(sortedProds);
    renderProductStats();
  }

  if (selectAllProducts) {
    selectAllProducts.onchange = () => {
      const sortedProds = getFilteredProducts();
      if (selectAllProducts.checked) {
        sortedProds.forEach((p) => selectedProductIds.add(p.id));
      } else {
        selectedProductIds.clear();
      }
      renderProductTable();
    };
  }

  if (refreshProductsBtn) {
    refreshProductsBtn.onclick = () => refreshProducts({ manual: true });
  }

  if (deleteSelectedProducts) {
    deleteSelectedProducts.onclick = async () => {
      if (!selectedProductIds.size) return;
      if (!confirm("Delete selected products?")) return;
      const ids = Array.from(selectedProductIds);
      const previous = [...prods];
      prods = prods.filter((p) => !selectedProductIds.has(p.id));
      selectedProductIds.clear();
      renderProductTable();
      try {
        setProductSyncStatus("Deleting…", "working");
        await Promise.all(ids.map((id) => apiFetch(`/api/products/${id}`, { method: "DELETE" })));
        setMessage("Selected products deleted.");
        await refreshProducts({ silent: true });
      } catch (err) {
        prods = previous;
        renderProductTable();
        setMessage(err.message);
      }
    };
  }

  if (stockFilter) {
    stockFilter.onchange = () => {
      stockFilterValue = stockFilter.value || "all";
      renderProductTable();
    };
  }

  if (categoryFilterProducts) {
    categoryFilterProducts.onchange = () => {
      categoryFilterValue = categoryFilterProducts.value || "all";
      renderProductTable();
    };
  }

  if (bulkStockValue) {
    bulkStockValue.oninput = () => updateProductSelectionUI([]);
  }

  if (applyBulkStock) {
    applyBulkStock.onclick = async () => {
      const qty = Number(bulkStockValue?.value || 0);
      if (Number.isNaN(qty) || qty < 0) return;
      if (!selectedProductIds.size) return;
      const ids = Array.from(selectedProductIds);
      const previous = [...prods];
      prods = prods.map((p) => (selectedProductIds.has(p.id) ? { ...p, stock: qty } : p));
      renderProductTable();
      try {
        setProductSyncStatus("Updating stock…", "working");
        await Promise.all(ids.map((id) => apiFetch(`/api/products/${id}`, {
          method: "PUT",
          body: JSON.stringify({ stock: qty })
        })));
        setMessage("Stock updated.");
        await refreshProducts({ silent: true });
      } catch (err) {
        prods = previous;
        renderProductTable();
        setMessage(err.message);
      }
    };
  }

  const imageInput = document.getElementById("prodFiles");
  const videoInput = document.getElementById("prodVideoFiles");
  const imagePreviewExisting = document.getElementById("imagePreviewExisting");
  const videoPreviewExisting = document.getElementById("videoPreviewExisting");
  const editBanner = document.getElementById("editBanner");
  const editName = document.getElementById("editProductName");
  const cancelEdit = document.getElementById("cancelEdit");
  const saveBtn = document.getElementById("saveProduct");
  const addCategoryBtn = document.getElementById("addCategoryBtn");
  const newCategoryName = document.getElementById("newCategoryName");

  if (addCategoryBtn) {
    addCategoryBtn.onclick = async () => {
      const name = categorySearch.value.trim();
      if (!name) return;
      try {
        const created = await apiFetch("/api/categories", {
          method: "POST",
          body: JSON.stringify({ name })
        });
        categories = [{ id: created.id, ...created }, ...categories];
        if (categorySearch) categorySearch.value = created.name || name;
        refreshCatMap();
        renderCategoryFilterOptions();
        renderCategoryOptions(categorySearch ? categorySearch.value : "");
        selectedCategoryId = created.id;
        renderProductTable();
      } catch (err) {
        setMessage(err.message);
      }
    };
  }
  renderCategoryFilterOptions();
  renderProductTable();
  if (productLastSync) productLastSync.textContent = formatProductSyncTime();
  setProductSyncStatus(`Live • ${formatProductSyncTime()}`, "ok");
  startProductAutoRefresh();

  const bulkFile = document.getElementById("bulkFile");
  const bulkPreview = document.getElementById("bulkPreview");
  const bulkWarnings = document.getElementById("bulkWarnings");
  const bulkProceed = document.getElementById("bulkProceed");
  const downloadTemplateCsv = document.getElementById("downloadTemplateCsv");
  const downloadTemplateXlsx = document.getElementById("downloadTemplateXlsx");

  const templateHeaders = ["title", "price", "category", "description", "brand", "type", "weight", "stock"];
  const templateHints = [
    "add the product name",
    "add price (e.g. Rs 120)",
    "add category name",
    "add short description",
    "add brand (optional)",
    "add type (optional)",
    "add weight (e.g. 500g)",
    "add stock (optional)"
  ];

  function downloadBlob(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildCsv(rows) {
    return rows.map((row) => row.map((cell) => {
      const value = String(cell ?? "");
      if (value.includes(",") || value.includes('"') || value.includes("\n")) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(",")).join("\n");
  }

  if (downloadTemplateCsv) {
    downloadTemplateCsv.onclick = () => {
      const csv = buildCsv([templateHeaders, templateHints]);
      downloadBlob(csv, "aaha_products_template.csv", "text/csv;charset=utf-8;");
    };
  }

  if (downloadTemplateXlsx) {
    downloadTemplateXlsx.onclick = () => {
      if (!window.XLSX) {
        setMessage("XLSX library not loaded. Please use CSV.");
        return;
      }
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([templateHeaders, templateHints]);
      XLSX.utils.book_append_sheet(wb, ws, "Products");
      XLSX.writeFile(wb, "aaha_products_template.xlsx");
    };
  }

  function normalizeText(value) {
    return String(value || "").trim();
  }

  function parseNumber(value) {
    const cleaned = String(value || "").replace(/[^0-9.]/g, "");
    if (!cleaned) return NaN;
    return Number(cleaned);
  }

  function parseStock(value) {
    if (value === null || value === undefined || value === "") return 0;
    const cleaned = String(value || "").replace(/[^0-9]/g, "");
    return cleaned ? Number(cleaned) : 0;
  }

  function normalizeHeader(value) {
    return String(value || "").trim().toLowerCase();
  }

  function mapHeader(header) {
    const h = normalizeHeader(header);
    const map = {
      title: ["title", "product", "product name", "name"],
      price: ["price", "amount", "mrp", "rate"],
      category: ["category", "cat", "item", "group"],
      description: ["description", "desc"],
      brand: ["brand", "company"],
      type: ["type", "variant"],
      weight: ["weight", "size", "kg", "grams", "g"],
      stock: ["stock", "qty", "quantity"]
    };
    for (const [key, list] of Object.entries(map)) {
      if (list.some((item) => h === item)) return key;
    }
    return null;
  }

  function isHintRow(row) {
    const joined = row.join(" ").toLowerCase();
    return joined.includes("add the") || joined.includes("add price") || joined.includes("add category");
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const next = text[i + 1];
      if (char === "\"" && inQuotes && next === "\"") {
        current += "\"";
        i++;
        continue;
      }
      if (char === "\"") {
        inQuotes = !inQuotes;
        continue;
      }
      if (char === "," && !inQuotes) {
        row.push(current.trim());
        current = "";
        continue;
      }
      if ((char === "\n" || char === "\r") && !inQuotes) {
        if (char === "\r" && next === "\n") {
          i++;
        }
        row.push(current.trim());
        current = "";
        if (row.some((cell) => cell !== "")) {
          rows.push(row);
        }
        row = [];
        continue;
      }
      current += char;
    }
    if (current.length || row.length) {
      row.push(current.trim());
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
    }
    return rows;
  }

  let bulkRows = [];
  let bulkErrors = [];

  function parseBulkRows(rows) {
    bulkRows = [];
    bulkErrors = [];
    if (!rows.length) {
      bulkErrors.push("No rows found in file.");
      return;
    }
    const headerIndex = rows.findIndex((row) => {
      const normalized = row.map(normalizeHeader);
      return normalized.some((cell) => mapHeader(cell) === "title")
        && normalized.some((cell) => mapHeader(cell) === "price")
        && normalized.some((cell) => mapHeader(cell) === "category");
    });
    if (headerIndex < 0) {
      bulkErrors.push("Header row not found. Use the template format.");
      return;
    }
    const headerRow = rows[headerIndex].map(normalizeHeader);
    const colMap = {};
    headerRow.forEach((cell, idx) => {
      const field = mapHeader(cell);
      if (field && colMap[field] === undefined) colMap[field] = idx;
    });

    const required = ["title", "price", "category"];
    const missingRequired = required.filter((key) => colMap[key] === undefined);
    if (missingRequired.length) {
      bulkErrors.push(`Missing required columns: ${missingRequired.join(", ")}`);
      return;
    }

    const existingByTitle = new Map((prods || []).map((p) => [normalizeText(p.title).toLowerCase(), p]));
    const seen = new Set();

    rows.slice(headerIndex + 1).forEach((row, idx) => {
      if (!row || !row.length) return;
      if (isHintRow(row)) return;
      if (!row.some((cell) => String(cell || "").trim() !== "")) return;

      const getCell = (key) => row[colMap[key]] ?? "";
      const title = normalizeText(getCell("title"));
      const category = normalizeText(getCell("category"));
      const price = parseNumber(getCell("price"));
      const brand = normalizeText(getCell("brand"));
      const type = normalizeText(getCell("type"));
      const weight = normalizeText(getCell("weight"));
      const stock = parseStock(getCell("stock"));
      const description = normalizeText(getCell("description"));

      const rowErrors = [];
      if (!title) rowErrors.push("Missing title");
      if (!category) rowErrors.push("Missing category");
      if (Number.isNaN(price)) rowErrors.push("Invalid price");

      const key = title.toLowerCase();
      if (title) {
        if (seen.has(key)) {
          rowErrors.push("Duplicate title inside file");
        }
        seen.add(key);
        const existing = existingByTitle.get(key);
        if (existing) {
          const existingCat = catMap.get(existing.categoryId) || "Uncategorized";
          rowErrors.push(`Duplicate with existing product: ${existing.title} (Rs ${existing.price}, ${existingCat})`);
        }
      }

      bulkRows.push({
        rowNumber: headerIndex + idx + 2,
        title,
        category,
        price,
        brand,
        type,
        weight,
        stock,
        description,
        errors: rowErrors
      });
    });
  }

  function renderBulkPreview() {
    if (!bulkPreview || !bulkWarnings || !bulkProceed) return;
    const warnings = [];
    bulkRows.forEach((row) => {
      row.errors.forEach((err) => warnings.push(`Row ${row.rowNumber}: ${err}`));
    });
    bulkErrors.forEach((err) => warnings.push(err));

    bulkWarnings.innerHTML = warnings.length
      ? warnings.map((w) => `<div class="bulk-warning">${w}</div>`).join("")
      : "";

    if (!bulkRows.length) {
      bulkPreview.innerHTML = "";
      bulkProceed.disabled = true;
      return;
    }

    const rowsHtml = bulkRows.map((row) => `
      <tr class="${row.errors.length ? "bulk-row-error" : ""}">
        <td>${row.rowNumber}</td>
        <td>${row.title || "-"}</td>
        <td>${row.category || "-"}</td>
        <td>${Number.isNaN(row.price) ? "-" : row.price}</td>
        <td>${row.brand || "-"}</td>
        <td>${row.type || "-"}</td>
        <td>${row.weight || "-"}</td>
        <td>${row.stock ?? 0}</td>
      </tr>
    `).join("");

    bulkPreview.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Row</th>
            <th>Title</th>
            <th>Category</th>
            <th>Price</th>
            <th>Brand</th>
            <th>Type</th>
            <th>Weight</th>
            <th>Stock</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    const hasErrors = warnings.length > 0;
    bulkProceed.disabled = hasErrors || !bulkRows.length;
  }

  async function ensureCategory(name) {
    const key = name.toLowerCase();
    let existing = categories.find((c) => c.name.toLowerCase() === key);
    if (existing) return existing.id;
    const created = await apiFetch("/api/categories", {
      method: "POST",
      body: JSON.stringify({ name })
    });
    const newCat = { id: created.id, name: created.name || name };
    categories = [newCat, ...categories];
    refreshCatMap();
    return newCat.id;
  }

  if (bulkFile) {
    bulkFile.onchange = async () => {
      const file = bulkFile.files?.[0];
      if (!file) return;
      const ext = file.name.toLowerCase().split(".").pop();
      try {
        let rows = [];
        if (ext === "csv") {
          const text = await file.text();
          rows = parseCSV(text);
        } else if (ext === "xlsx" && window.XLSX) {
          const data = await file.arrayBuffer();
          const wb = XLSX.read(data, { type: "array" });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false });
        } else {
          setMessage("Unsupported file type. Use CSV or XLSX.");
          return;
        }
        parseBulkRows(rows);
        renderBulkPreview();
      } catch (err) {
        setMessage("Unable to parse file. Please check the format.");
      }
    };
  }

  if (bulkProceed) {
    bulkProceed.onclick = async () => {
      if (bulkProceed.disabled) return;
      try {
        bulkProceed.disabled = true;
        setProductSyncStatus("Importing…", "working");
        setMessage("Importing products... Please wait.");
        for (const row of bulkRows) {
          if (row.errors.length) continue;
          const categoryId = await ensureCategory(row.category);
          await apiFetch("/api/products", {
            method: "POST",
            body: JSON.stringify({
              title: row.title,
              description: row.description,
              price: Number(row.price),
              brand: row.brand,
              type: row.type,
              weight: row.weight,
              stock: Number(row.stock || 0),
              category: categoryId,
              images: [],
              videos: []
            })
          });
        }
        setMessage("Bulk import complete.");
        await refreshProducts({ silent: true });
        bulkRows = [];
        renderBulkPreview();
      } catch (err) {
        setMessage(err.message || "Import failed.");
        bulkProceed.disabled = false;
      }
    };
  }

  function renderMediaGrid(container, items, kind) {
    if (!container) return;
    container.innerHTML = items.map((item, idx) => `
      <div class="media-item" draggable="true" data-idx="${idx}" data-kind="${kind}">
        <div class="media-handle">::</div>
        ${kind === "image" ? `<img src="${item.preview || item.url}" />` : `<video src="${item.preview || item.url}" muted></video>`}
        <button class="media-remove" data-remove="${idx}">x</button>
        <span class="media-pill">${item.kind === "existing" ? "Existing" : "New"}</span>
      </div>
    `).join("");

    container.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.onclick = () => {
        const index = Number(btn.getAttribute("data-remove"));
        if (kind === "image") imageItems.splice(index, 1);
        if (kind === "video") videoItems.splice(index, 1);
        renderMediaGrid(container, kind === "image" ? imageItems : videoItems, kind);
      };
    });

    container.querySelectorAll(".media-item").forEach((itemEl) => {
      itemEl.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", itemEl.getAttribute("data-idx"));
      });
      itemEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        itemEl.classList.add("dragover");
      });
      itemEl.addEventListener("dragleave", () => itemEl.classList.remove("dragover"));
      itemEl.addEventListener("drop", (e) => {
        e.preventDefault();
        itemEl.classList.remove("dragover");
        const from = Number(e.dataTransfer.getData("text/plain"));
        const to = Number(itemEl.getAttribute("data-idx"));
        if (from === to) return;
        const arr = kind === "image" ? imageItems : videoItems;
        const [moved] = arr.splice(from, 1);
        arr.splice(to, 0, moved);
        renderMediaGrid(container, arr, kind);
      });
    });
  }

  function addFilesToItems(items, files) {
    const list = Array.from(files).map((file) => ({
      kind: "new",
      file,
      preview: URL.createObjectURL(file)
    }));
    return [...items, ...list];
  }

  if (imageInput) {
    imageInput.onchange = () => {
      imageItems = addFilesToItems(imageItems, imageInput.files);
      renderMediaGrid(imagePreviewExisting, imageItems, "image");
      imageInput.value = "";
    };
  }

  if (videoInput) {
    videoInput.onchange = () => {
      videoItems = addFilesToItems(videoItems, videoInput.files);
      renderMediaGrid(videoPreviewExisting, videoItems, "video");
      videoInput.value = "";
    };
  }

  function setEditMode(product) {
    editingId = product?.id || null;
    editingProduct = product || null;
    if (!product) {
    editBanner.style.display = "none";
    editName.textContent = "";
    saveBtn.textContent = "Save Product";
      imageItems = [];
      videoItems = [];
      renderMediaGrid(imagePreviewExisting, imageItems, "image");
      renderMediaGrid(videoPreviewExisting, videoItems, "video");
      document.getElementById("prodTitle").value = "";
      document.getElementById("prodPrice").value = "";
      document.getElementById("prodBrand").value = "";
      document.getElementById("prodType").value = "";
      document.getElementById("prodWeight").value = "";
      document.getElementById("prodStock").value = "";
      document.getElementById("prodDesc").value = "";
      if (imageInput) imageInput.value = "";
      if (videoInput) videoInput.value = "";
      return;
    }

    editBanner.style.display = "flex";
    editName.textContent = product.title;
    saveBtn.textContent = "Update Product";
    document.getElementById("prodTitle").value = product.title || "";
    document.getElementById("prodPrice").value = product.price || 0;
    document.getElementById("prodBrand").value = product.brand || "";
    document.getElementById("prodType").value = product.type || "";
    document.getElementById("prodWeight").value = product.weight || "";
    document.getElementById("prodStock").value = product.stock ?? 0;
    document.getElementById("prodDesc").value = product.description || "";
    selectedCategoryId = product.categoryId || "";
    const cat = categories.find((c) => c.id === selectedCategoryId);
    if (categorySearch) categorySearch.value = cat ? cat.name : "";
    imageItems = (product.images || []).map((url) => ({ kind: "existing", url }));
    videoItems = (product.videos || []).map((url) => ({ kind: "existing", url }));
    renderMediaGrid(imagePreviewExisting, imageItems, "image");
    renderMediaGrid(videoPreviewExisting, videoItems, "video");
  }

  if (cancelEdit) cancelEdit.onclick = () => setEditMode(null);

  const urlEdit = new URLSearchParams(window.location.search).get("edit");
  if (urlEdit) {
    const product = prods.find((p) => p.id === urlEdit);
    if (product) {
      activateTab("create", { keepEdit: true });
      setEditMode(product);
    }
  }

  const imageDrop = document.getElementById("imageDrop");
  const videoDrop = document.getElementById("videoDrop");
  function wireDrop(zone, input, preview, acceptType) {
    if (!zone || !input) return;
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("dragover");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("dragover"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("dragover");
      const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith(acceptType));
      if (acceptType === "image/") {
        imageItems = addFilesToItems(imageItems, files);
        renderMediaGrid(imagePreviewExisting, imageItems, "image");
      } else {
        videoItems = addFilesToItems(videoItems, files);
        renderMediaGrid(videoPreviewExisting, videoItems, "video");
      }
    });
    zone.addEventListener("click", () => input.click());
  }
  wireDrop(imageDrop, imageInput, imagePreviewExisting, "image/");
  wireDrop(videoDrop, videoInput, videoPreviewExisting, "video/");

  document.getElementById("saveProduct").onclick = async () => {
    try {
      saveBtn.disabled = true;
      setProductSyncStatus(editingId ? "Updating product…" : "Adding product…", "working");
      const payload = {
        title: document.getElementById("prodTitle").value.trim(),
        description: document.getElementById("prodDesc").value.trim(),
        price: Number(document.getElementById("prodPrice").value),
        brand: document.getElementById("prodBrand").value.trim(),
        type: document.getElementById("prodType").value.trim(),
        weight: document.getElementById("prodWeight").value.trim(),
        stock: Number(document.getElementById("prodStock").value || 0),
        category: selectedCategoryId,
        images: [],
        videos: []
      };

      async function resolveMedia(items, type) {
        const urls = [];
        for (const item of items) {
          if (item.kind === "existing") {
            urls.push(item.url);
          } else {
            const base64Data = await toBase64(item.file);
            const url = await uploadMedia(base64Data, type);
            urls.push(url);
          }
        }
        return urls;
      }

      payload.images = await resolveMedia(imageItems, "image");
      payload.videos = await resolveMedia(videoItems, "video");

      let saved = null;
      if (editingId) {
        saved = await apiFetch(`/api/products/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        const idx = prods.findIndex((p) => p.id === editingId);
        if (idx >= 0) prods[idx] = saved;
      } else {
        saved = await apiFetch("/api/products", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        prods = [saved, ...prods];
      }
      setEditMode(null);
      renderProductTable();
      activateTab("list");
      setMessage("Product saved.");
      await refreshProducts({ silent: true });
    } catch (err) {
      setMessage(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  };
}

async function initUsers() {
  const user = requireAuth();
  if (!user) return;
  renderSidebar(user);
  let users = await apiFetch("/api/users");
  let editingUserId = null;

  const userRows = document.getElementById("userRows");
  const userSearch = document.getElementById("userSearch");
  const saveBtn = document.getElementById("saveUser");
  const cancelBtn = document.getElementById("cancelUserEdit");
  const title = document.getElementById("userFormTitle");
  const togglePwd = document.getElementById("toggleUserPwd");
  const roleSelect = document.getElementById("userRole");
  const permissionBox = document.getElementById("permissionBox");
  const permInputs = [
    "perm_add_product",
    "perm_edit_product",
    "perm_delete_product",
    "perm_view_orders",
    "perm_manage_orders",
    "perm_view_analytics",
    "perm_manage_categories",
    "perm_manage_users",
    "perm_manage_whatsapp",
    "perm_manage_money",
    "perm_manage_employees"
  ];

  function setAllPermissions(value) {
    permInputs.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.checked = value;
    });
  }

  function syncPermissionVisibility() {
    if (!roleSelect || !permissionBox) return;
    const isSuper = roleSelect.value === "super_admin";
    permissionBox.style.display = isSuper ? "none" : "grid";
  }

  function renderUserRows(list) {
    userRows.innerHTML = list.length ? list.map((u) => `
      <tr>
        <td><strong>${u.username}</strong></td>
        <td>${u.name}</td>
        <td>${u.phone || "-"}</td>
        <td><span class="role-pill ${u.role}">${(u.role || "staff").replace("_", " ")}</span></td>
        <td>
          <div class="action-row">
            <button class="button blue" data-edit="${u.id}">Edit</button>
            <button class="button red" data-delete="${u.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join("") : `<tr><td colspan="5"><div class="empty-state">No users found.</div></td></tr>`;

    userRows.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.onclick = () => {
        const u = users.find((x) => x.id === btn.getAttribute("data-edit"));
        if (!u) return;
        editingUserId = u.id;
        title.textContent = "Edit User";
        cancelBtn.style.display = "inline-flex";
        document.getElementById("userUsername").value = u.username || "";
        document.getElementById("userFullName").value = u.name || "";
        document.getElementById("userRole").value = u.role || "staff";
        document.getElementById("userPhone").value = u.phone || "";
        document.getElementById("userPassword").value = "";
        document.getElementById("perm_add_product").checked = !!u.permissions?.add_product;
        document.getElementById("perm_edit_product").checked = !!u.permissions?.edit_product;
        document.getElementById("perm_delete_product").checked = !!u.permissions?.delete_product;
        document.getElementById("perm_view_orders").checked = !!u.permissions?.view_orders;
        document.getElementById("perm_manage_orders").checked = !!u.permissions?.manage_orders;
        document.getElementById("perm_view_analytics").checked = !!u.permissions?.view_analytics;
        document.getElementById("perm_manage_categories").checked = !!u.permissions?.manage_categories;
        document.getElementById("perm_manage_users").checked = !!u.permissions?.manage_users;
        document.getElementById("perm_manage_whatsapp").checked = !!u.permissions?.manage_whatsapp;
        document.getElementById("perm_manage_money").checked = !!u.permissions?.manage_money;
        document.getElementById("perm_manage_employees").checked = !!u.permissions?.manage_employees;
        syncPermissionVisibility();
        activateUserTab("createUser");
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });

    userRows.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-delete");
        if (!confirm("Delete this user?")) return;
        try {
          await apiFetch(`/api/users/${id}`, { method: "DELETE" });
          users = users.filter((u) => u.id !== id);
          renderUserRows(users);
          setMessage("User deleted.");
        } catch (err) {
          setMessage(err.message);
        }
      };
    });
  }

  renderUserRows(users);

  if (userSearch) {
    userSearch.oninput = (e) => {
      const term = e.target.value.toLowerCase();
      const filtered = users.filter((u) =>
        u.username.toLowerCase().includes(term) ||
        (u.name || "").toLowerCase().includes(term) ||
        (u.phone || "").toLowerCase().includes(term)
      );
      renderUserRows(filtered);
    };
  }

  if (togglePwd) {
    togglePwd.onclick = () => {
      const input = document.getElementById("userPassword");
      input.type = input.type === "password" ? "text" : "password";
    };
  }

  if (roleSelect) {
    roleSelect.onchange = () => {
      syncPermissionVisibility();
    };
  }

  if (cancelBtn) {
    cancelBtn.onclick = () => {
      editingUserId = null;
      title.textContent = "Add New User";
      cancelBtn.style.display = "none";
      document.getElementById("userUsername").value = "";
      document.getElementById("userFullName").value = "";
      document.getElementById("userRole").value = "staff";
      document.getElementById("userPhone").value = "";
      document.getElementById("userPassword").value = "";
      setAllPermissions(false);
      syncPermissionVisibility();
    };
  }

  document.getElementById("saveUser").onclick = async () => {
    try {
      const role = document.getElementById("userRole").value;
      const isSuper = role === "super_admin";
      const payload = {
        role,
        username: document.getElementById("userUsername").value.trim(),
        name: document.getElementById("userFullName").value.trim(),
        phone: document.getElementById("userPhone").value.trim(),
        password: document.getElementById("userPassword").value,
        permissions: isSuper ? {
          add_product: true,
          edit_product: true,
          delete_product: true,
          view_orders: true,
          manage_orders: true,
          view_analytics: true,
          manage_categories: true,
          manage_users: true,
          manage_whatsapp: true,
          manage_money: true,
          manage_employees: true
        } : {
          add_product: document.getElementById("perm_add_product").checked,
          edit_product: document.getElementById("perm_edit_product").checked,
          delete_product: document.getElementById("perm_delete_product").checked,
          view_orders: document.getElementById("perm_view_orders").checked,
          manage_orders: document.getElementById("perm_manage_orders").checked,
          view_analytics: document.getElementById("perm_view_analytics").checked,
          manage_categories: document.getElementById("perm_manage_categories").checked,
          manage_users: document.getElementById("perm_manage_users").checked,
          manage_whatsapp: document.getElementById("perm_manage_whatsapp").checked,
          manage_money: document.getElementById("perm_manage_money").checked,
          manage_employees: document.getElementById("perm_manage_employees").checked
        }
      };
      if (editingUserId) {
        const updated = await apiFetch(`/api/users/${editingUserId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        const idx = users.findIndex((u) => u.id === editingUserId);
        if (idx >= 0) users[idx] = updated;
        setMessage("User updated.");
      } else {
        const created = await apiFetch("/api/users", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        users = [created, ...users];
        setMessage("User created.");
      }
      renderUserRows(users);
      editingUserId = null;
      title.textContent = "Add New User";
      cancelBtn.style.display = "none";
      document.getElementById("userUsername").value = "";
      document.getElementById("userFullName").value = "";
      document.getElementById("userRole").value = "staff";
      document.getElementById("userPhone").value = "";
      document.getElementById("userPassword").value = "";
      permInputs.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.checked = false;
      });
      syncPermissionVisibility();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const userTabButtons = document.querySelectorAll(".tab-button");
  const userTabSections = document.querySelectorAll(".tab-section");
  function activateUserTab(name) {
    userTabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === name));
    userTabSections.forEach((section) => section.classList.toggle("active", section.dataset.section === name));
  }
  if (userTabButtons.length) {
    userTabButtons.forEach((btn) => {
      btn.onclick = () => activateUserTab(btn.dataset.tab);
    });
  }
  syncPermissionVisibility();
}

  async function initAnalytics() {
    const user = requireAuth();
    if (!user) return;
    renderSidebar(user);
    const { analytics } = await loadData();
    const totalSales = analytics?.totals?.totalSales || 0;
    const totalOrders = analytics?.totals?.totalOrders || 0;
    document.getElementById("salesValue").textContent = `Rs ${totalSales}`;
    document.getElementById("ordersValue").textContent = totalOrders;
    const completedSales = analytics?.totals?.completedSales || 0;
    const pendingSales = analytics?.totals?.pendingSales || 0;
    const completedEl = document.getElementById("completedSalesValue");
    const pendingEl = document.getElementById("pendingSalesValue");
    if (completedEl) completedEl.textContent = `Rs ${completedSales}`;
    if (pendingEl) pendingEl.textContent = `Rs ${pendingSales}`;
  const avg = totalOrders ? Math.round(totalSales / totalOrders) : 0;
  const avgEl = document.getElementById("avgOrderValue");
  if (avgEl) avgEl.textContent = `Rs ${avg}`;

  const products = analytics?.products || [];
  const top = products.reduce((best, p) => (p.revenue > (best?.revenue || 0) ? p : best), null);
  const topEl = document.getElementById("topProductValue");
  if (topEl) topEl.textContent = top ? top.name : "-";

  const table = document.getElementById("analyticsRows");
  table.innerHTML = products.map((p) => `
    <tr>
      <td>${p.name}</td>
      <td>${p.quantity}</td>
      <td>Rs ${p.revenue}</td>
    </tr>
  `).join("");

  const chart = document.getElementById("analyticsChart");
  if (chart) {
    const max = Math.max(1, ...products.map((p) => p.revenue));
    chart.innerHTML = products.map((p) => `
      <div class="bar-row">
        <div class="bar-label">${p.name}</div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(p.revenue / max) * 100}%"></div>
        </div>
      </div>
    `).join("");
    }
  }

  function bindTabs(buttonSelector, sectionSelector, tabAttr = "data-tab", sectionAttr = "data-section") {
    const buttons = document.querySelectorAll(buttonSelector);
    const sections = document.querySelectorAll(sectionSelector);
    buttons.forEach((btn) => {
      btn.onclick = () => {
        const target = btn.getAttribute(tabAttr);
        buttons.forEach((b) => b.classList.remove("active"));
        sections.forEach((s) => s.classList.remove("active"));
        btn.classList.add("active");
        sections.forEach((s) => {
          const key = s.getAttribute(sectionAttr);
          if (key === target) s.classList.add("active");
        });
      };
    });
  }

  async function initOrders() {
    const user = requireAuth();
    if (!user) return;
    renderSidebar(user);
    if (!hasPermission(user, "manage_orders")) {
      setMessage("Access restricted. Please contact Super Admin.");
      return;
    }

    bindTabs(".tab-button", ".tab-section");
    function activateTab(tabName) {
      document.querySelectorAll(".tab-button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tabName);
      });
      document.querySelectorAll(".tab-section").forEach((section) => {
        section.classList.toggle("active", section.dataset.section === tabName);
      });
    }

    const listEl = document.getElementById("orderList");
    const phoneFilter = document.getElementById("orderPhoneFilter");
    const searchInput = document.getElementById("orderSearch");
    const refreshBtn = document.getElementById("refreshOrders");
    const manualTarget = document.getElementById("manualOrderTarget");
    const pendingList = document.getElementById("pendingList");
    const completedList = document.getElementById("completedList");
    const completionDetail = document.getElementById("completionDetail");
    const syncStatusEl = document.getElementById("orderSyncStatus");
    const totalStatEl = document.getElementById("orderStatTotal");
    const pendingStatEl = document.getElementById("orderStatPending");
    const completedStatEl = document.getElementById("orderStatCompleted");
    const lastSyncEl = document.getElementById("orderLastSync");

    const getPhone = (order) => order.customerPhone || order?.manual?.customerPhone || "";
    const getName = (order) => order.customerName || order?.manual?.customerName || "";
    const getTimeValue = (order) => {
      const raw = order?.updatedAt || order?.createdAt;
      if (raw?._seconds) return raw._seconds * 1000;
      const value = raw ? new Date(raw).getTime() : 0;
      return Number.isFinite(value) ? value : 0;
    };
    const sortOrders = (list) => [...list].sort((a, b) => {
      return getTimeValue(b) - getTimeValue(a) || Number(b.dailyOrderNumber || 0) - Number(a.dailyOrderNumber || 0);
    });
    const formatSyncTime = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

    let orders = sortOrders(await apiFetch("/api/orders"));
    let refreshTimer = null;
    let isRefreshing = false;

    function setSyncStatus(text, mode = "ok") {
      if (!syncStatusEl) return;
      syncStatusEl.textContent = text;
      syncStatusEl.className = `sync-pill ${mode}`;
    }

    function renderPhoneOptions() {
      const previous = phoneFilter.value || "all";
      const phones = Array.from(new Set(orders.map(getPhone).filter(Boolean)));
      phoneFilter.innerHTML = `<option value="all">All Phones</option>` + phones.map((p) => `<option value="${p}">${p}</option>`).join("");
      phoneFilter.value = phones.includes(previous) || previous === "all" ? previous : "all";
    }

    function renderStats() {
      const pending = orders.filter((o) => o.status !== "completed").length;
      const completed = orders.filter((o) => o.status === "completed").length;
      if (totalStatEl) totalStatEl.textContent = orders.length;
      if (pendingStatEl) pendingStatEl.textContent = pending;
      if (completedStatEl) completedStatEl.textContent = completed;
      if (lastSyncEl) lastSyncEl.textContent = formatSyncTime();
    }

    function renderOrders() {
      const term = (searchInput.value || "").trim().toLowerCase();
      const selected = phoneFilter.value || "all";
      const filtered = orders.filter((order) => {
        const phone = getPhone(order);
        const name = getName(order).toLowerCase();
        const matchesPhone = selected === "all" || phone === selected;
        const matchesSearch = !term || phone.includes(term) || name.includes(term);
        return matchesPhone && matchesSearch;
      });

      if (!filtered.length) {
        listEl.innerHTML = `<div class="empty-state">No orders match your filter.</div>`;
        return;
      }

      listEl.innerHTML = filtered.map((order) => {
        const status = order.status === "completed" ? "completed" : "not_completed";
        const tag = order.order_source || (order.manual ? "manual" : "whatsapp");
        const name = getName(order) || "Customer";
        const avatarLetter = name.trim().charAt(0).toUpperCase() || "C";
        const orderNo = order.dailyOrderNumber ? `#${order.dailyOrderNumber}` : "#-";
        const showProceed = !order.manual;
        const highlight = order.__isNew ? "new-order-pulse" : "";
        const items = Array.isArray(order.items) && order.items.length
          ? order.items.map((item) => `
              <div class="order-item">
                <span>${item.name || "Item"} × ${item.quantity || 1}</span>
                <span>Rs ${item.price || 0}</span>
              </div>
            `).join("")
          : `
              <div class="order-item"><span>${order.manual?.productName || "Manual Item"}</span><span>Rs ${order.manual?.amount || order.total_amount || 0}</span></div>
              <div class="order-meta">${order.manual?.remark || ""}</div>
            `;
        return `
          <div class="order-card ${highlight}" data-id="${order.id}">
            <div class="order-head">
              <div class="order-header">
                <div class="order-avatar">${avatarLetter}</div>
                <div>
                  <div class="order-title">${name}</div>
                  <div class="order-meta-row">
                    <span class="order-meta">${getPhone(order) || "Phone not set"} · Rs ${order.total_amount || 0}</span>
                    <span class="order-tag">${tag}</span>
                    <span class="order-num">${orderNo}</span>
                    ${order.__isNew ? `<span class="new-order-chip">New</span>` : ""}
                  </div>
                </div>
              </div>
              <div class="order-status">
                ${showProceed ? `
                  <button class="status-pill proceed" data-action="proceed">Proceed</button>
                ` : `
                  <button class="status-pill ${status === "completed" ? "active" : "pending"}" data-action="complete">Completed</button>
                  <button class="status-pill ${status !== "completed" ? "active" : "pending"}" data-action="pending">Not Completed</button>
                `}
              </div>
            </div>
            <div class="order-body">${items}</div>
            <div class="order-actions">
              <button class="pill" data-action="editName">Edit Name</button>
              <button class="pill" data-action="editPhone">Edit Phone</button>
              <button class="danger" data-action="delete">Delete</button>
            </div>
          </div>
        `;
      }).join("");
    }

    function renderManualTargets() {
      if (!manualTarget) return;
      const previous = manualTarget.value || "";
      const todayKey = new Date().toISOString().slice(0, 10);
      const pending = orders.filter((o) => o.status !== "completed" && o.orderDateKey === todayKey);
      manualTarget.innerHTML = `
        <option value="">Create new order</option>
        ${pending.map((o) => {
          const name = getName(o) || "Customer";
          const num = o.dailyOrderNumber || "-";
          return `<option value="${o.id}">Order #${num} - ${name}</option>`;
        }).join("")}
      `;
      manualTarget.value = pending.some((o) => o.id === previous) ? previous : "";
    }

    function renderManualPreview(order) {
      const preview = document.getElementById("manualOrderPreview");
      if (!preview) return;
      if (!order) {
        preview.innerHTML = `
          <div class="manual-preview empty">
            <div class="muted">No existing order selected.</div>
          </div>
        `;
        return;
      }
      const items = Array.isArray(order.items) && order.items.length
        ? order.items.map((item) => `
            <div class="manual-preview-item">
              <span>${item.name || "Item"} × ${item.quantity || 1}</span>
              <span>Rs ${item.price || 0}</span>
            </div>
          `).join("")
        : `<div class="manual-preview-item"><span>${order.manual?.productName || "Manual Item"}</span><span>Rs ${order.manual?.amount || 0}</span></div>`;
      preview.innerHTML = `
        <div class="manual-preview">
          <div class="manual-preview-head">
            <div>
              <strong>Order #${order.dailyOrderNumber || "-"}</strong>
              <div class="muted">${getName(order) || "Customer"} · ${getPhone(order) || "Phone not set"}</div>
            </div>
            <span class="pill">${order.status === "completed" ? "Completed" : "Not Completed"}</span>
          </div>
          <div class="manual-preview-body">${items}</div>
          <div class="manual-preview-total">Current Total: Rs ${order.total_amount || 0}</div>
        </div>
      `;
    }

    function renderCompletion() {
      const pending = orders.filter((o) => o.status !== "completed");
      const completed = orders.filter((o) => o.status === "completed");

      const renderMini = (list) => list.map((o) => `
        <div class="order-mini" data-id="${o.id}">
          <div class="mini-title"><strong>Order #${o.dailyOrderNumber || "-"}</strong></div>
          <div class="muted">${getName(o) || "Customer"}</div>
        </div>
      `).join("");

      pendingList.innerHTML = renderMini(pending);
      completedList.innerHTML = renderMini(completed);
    }

    function showCompletionDetail(order) {
      if (!order) return;
      const items = Array.isArray(order.items) && order.items.length
        ? order.items.map((item) => `<div class="order-item"><span>${item.name} × ${item.quantity || 1}</span><span>Rs ${item.price || 0}</span></div>`).join("")
        : `<div class="order-item"><span>${order.manual?.productName || "Manual Item"}</span><span>Rs ${order.manual?.amount || 0}</span></div>`;
      completionDetail.innerHTML = `
        <div class="order-title">${getName(order) || "Customer"} (${getPhone(order) || "Phone not set"})</div>
        <div class="order-meta">Order #${order.dailyOrderNumber || "-"} · Rs ${order.total_amount || 0}</div>
        <div class="order-body">${items}</div>
        ${order.status !== "completed" ? `<button class="button green" data-done="${order.id}">Done</button>` : ""}
      `;
    }

    function rerenderAll() {
      renderPhoneOptions();
      renderStats();
      renderOrders();
      renderManualTargets();
      renderCompletion();
    }

    async function refreshOrders(options = {}) {
      if (isRefreshing) return;
      isRefreshing = true;
      setSyncStatus(options.manual ? "Refreshing…" : "Live syncing…", "working");
      try {
        const previousIds = new Set(orders.map((order) => order.id));
        const nextOrders = sortOrders(await apiFetch("/api/orders"));
        const newIds = new Set(nextOrders.filter((order) => !previousIds.has(order.id)).map((order) => order.id));
        orders = nextOrders.map((order) => ({ ...order, __isNew: newIds.has(order.id) }));
        rerenderAll();
        if (newIds.size) {
          setMessage(`${newIds.size} new order${newIds.size === 1 ? "" : "s"} received.`);
          window.setTimeout(() => {
            orders = orders.map((order) => ({ ...order, __isNew: false }));
            renderOrders();
          }, 5000);
        } else if (options.manual) {
          setMessage("Orders refreshed.");
        }
        setSyncStatus(`Live • ${formatSyncTime()}`, "ok");
      } catch (err) {
        setSyncStatus("Live update paused", "error");
        if (!options.silent) setMessage(err.message);
      } finally {
        isRefreshing = false;
      }
    }

    function startAutoRefresh() {
      if (refreshTimer) window.clearInterval(refreshTimer);
      refreshTimer = window.setInterval(() => {
        if (document.hidden) return;
        refreshOrders({ silent: true });
      }, 8000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshOrders({ silent: true });
      });
      window.addEventListener("beforeunload", () => {
        if (refreshTimer) window.clearInterval(refreshTimer);
      }, { once: true });
    }

    async function applyOrderChange(mutator, request, successText) {
      const snapshot = JSON.parse(JSON.stringify(orders));
      try {
        mutator();
        rerenderAll();
        await request();
        if (successText) setMessage(successText);
        await refreshOrders({ silent: true });
      } catch (err) {
        orders = snapshot;
        rerenderAll();
        setMessage(err.message);
      }
    }

    listEl.addEventListener("click", async (event) => {
      const action = event.target?.dataset?.action;
      const card = event.target.closest(".order-card");
      if (!action || !card) return;
      const id = card.dataset.id;

      if (action === "editName") {
        const order = orders.find((o) => o.id === id);
        const current = getName(order) || "";
        const name = window.prompt("Enter customer name", current);
        if (name !== null) {
          await applyOrderChange(
            () => { orders = orders.map((o) => o.id === id ? { ...o, customerName: name.trim() } : o); },
            () => apiFetch(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify({ customerName: name.trim() }) }),
            "Customer name updated."
          );
        }
        return;
      }

      if (action === "editPhone") {
        const order = orders.find((o) => o.id === id);
        const current = getPhone(order) || "";
        const phone = window.prompt("Enter customer phone", current);
        if (phone !== null) {
          await applyOrderChange(
            () => { orders = orders.map((o) => o.id === id ? { ...o, customerPhone: phone.trim() } : o); },
            () => apiFetch(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify({ customerPhone: phone.trim() }) }),
            "Customer phone updated."
          );
        }
        return;
      }

      if (action === "delete") {
        await applyOrderChange(
          () => { orders = orders.filter((o) => o.id !== id); },
          () => apiFetch(`/api/orders/${id}`, { method: "DELETE" }),
          "Order deleted."
        );
        return;
      }

      if (action === "complete" || action === "pending") {
        const nextStatus = action === "complete" ? "completed" : "not_completed";
        await applyOrderChange(
          () => { orders = orders.map((o) => o.id === id ? { ...o, status: nextStatus } : o); },
          () => apiFetch(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) }),
          `Order marked ${nextStatus === "completed" ? "completed" : "not completed"}.`
        );
        return;
      }

      if (action === "proceed") {
        orders = orders.map((o) => o.id === id ? { ...o, status: "not_completed" } : o);
        rerenderAll();
        const order = orders.find((o) => o.id === id);
        if (order) showCompletionDetail(order);
        activateTab("completion");
        await apiFetch(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status: "not_completed" }) }).catch((err) => setMessage(err.message));
        await refreshOrders({ silent: true });
      }
    });

    phoneFilter.onchange = renderOrders;
    searchInput.oninput = renderOrders;
    if (refreshBtn) refreshBtn.onclick = () => refreshOrders({ manual: true });

    if (manualTarget) {
      manualTarget.onchange = () => {
        const target = orders.find((o) => o.id === manualTarget.value);
        const nameEl = document.getElementById("manualCustomerName");
        const phoneEl = document.getElementById("manualCustomerPhone");
        if (target) {
          if (nameEl) nameEl.value = getName(target) || "";
          if (phoneEl) phoneEl.value = getPhone(target) || "";
        } else {
          if (nameEl) nameEl.value = "";
          if (phoneEl) phoneEl.value = "";
        }
        renderManualPreview(target);
      };
    }

    const saveManual = document.getElementById("createManualOrder");
    saveManual.onclick = async () => {
      const payload = {
        customerName: document.getElementById("manualCustomerName").value.trim(),
        customerPhone: document.getElementById("manualCustomerPhone").value.trim(),
        manual: {
          customerName: document.getElementById("manualCustomerName").value.trim(),
          customerPhone: document.getElementById("manualCustomerPhone").value.trim(),
          productName: document.getElementById("manualProductName").value.trim(),
          amount: document.getElementById("manualAmount").value,
          remark: document.getElementById("manualRemark").value.trim()
        }
      };

      const targetId = manualTarget?.value || "";
      const snapshot = JSON.parse(JSON.stringify(orders));
      try {
        if (targetId) {
          const target = orders.find((o) => o.id === targetId);
          const currentTotal = Number(target?.total_amount || 0);
          const addAmount = Number(payload.manual.amount || 0);
          const nextTotal = currentTotal + addAmount;
          const items = Array.isArray(target?.items) ? [...target.items] : [];
          if (payload.manual.productName) {
            const note = payload.manual.remark ? ` (${payload.manual.remark})` : "";
            items.push({
              name: `${payload.manual.productName}${note}`,
              price: addAmount,
              quantity: 1
            });
          }
          orders = orders.map((o) => o.id === targetId ? {
            ...o,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            manual: payload.manual,
            total_amount: nextTotal,
            items,
            status: "not_completed"
          } : o);
          rerenderAll();
          const order = orders.find((o) => o.id === targetId);
          if (order) showCompletionDetail(order);
          activateTab("completion");

          await apiFetch(`/api/orders/${targetId}`, {
            method: "PATCH",
            body: JSON.stringify({
              customerName: payload.customerName,
              customerPhone: payload.customerPhone,
              manual: payload.manual,
              total_amount: nextTotal,
              items,
              status: "not_completed"
            })
          });
        } else {
          const tempId = `temp-${Date.now()}`;
          const tempOrder = {
            id: tempId,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            manual: payload.manual,
            items: payload.manual.productName ? [{
              name: payload.manual.remark ? `${payload.manual.productName} (${payload.manual.remark})` : payload.manual.productName,
              price: Number(payload.manual.amount || 0),
              quantity: 1
            }] : [],
            total_amount: Number(payload.manual.amount || 0),
            order_source: "manual",
            status: "not_completed",
            dailyOrderNumber: null,
            __isNew: true
          };
          orders = [tempOrder, ...orders];
          rerenderAll();
          showCompletionDetail(tempOrder);
          activateTab("completion");
          await apiFetch("/api/orders", { method: "POST", body: JSON.stringify(payload) });
        }

        setMessage("Manual order saved.");
        await refreshOrders({ silent: true });
      } catch (err) {
        orders = snapshot;
        rerenderAll();
        setMessage(err.message);
      }
    };

    pendingList.onclick = (e) => {
      const card = e.target.closest(".order-mini");
      if (!card) return;
      const order = orders.find((o) => o.id === card.dataset.id);
      showCompletionDetail(order);
    };

    completedList.onclick = (e) => {
      const card = e.target.closest(".order-mini");
      if (!card) return;
      const order = orders.find((o) => o.id === card.dataset.id);
      showCompletionDetail(order);
    };

    completionDetail.onclick = async (e) => {
      const doneId = e.target?.dataset?.done;
      if (!doneId) return;
      await applyOrderChange(
        () => { orders = orders.map((o) => o.id === doneId ? { ...o, status: "completed" } : o); },
        () => apiFetch(`/api/orders/${doneId}`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) }),
        "Order completed."
      );
      const order = orders.find((o) => o.id === doneId);
      if (order) showCompletionDetail(order);
    };

    rerenderAll();
    renderManualPreview(null);
    setSyncStatus(`Live • ${formatSyncTime()}`, "ok");
    startAutoRefresh();
  }

  async function initMoney() {
    const user = requireAuth();
    if (!user) return;
    renderSidebar(user);
    if (!hasPermission(user, "manage_money")) {
      setMessage("Access restricted. Please contact Super Admin.");
      return;
    }

    bindTabs(".tab-button", ".tab-section");
    bindTabs(".subtab-button", ".subtab-section", "data-subtab", "data-subsection");

    let entries = await apiFetch("/api/money");
    let employees = [];
    try { employees = await apiFetch("/api/employees"); } catch {}

    const editing = {
      received_customer: null,
      received_other: null,
      expense_salary: null,
      expense_company: null,
      cash_to_bank: null,
      bank_withdraw: null
    };

    const getEntries = (type) => entries.filter((e) => e.type === type);

    function renderList(type, containerId, showName = true) {
      const container = document.getElementById(containerId);
      const list = getEntries(type);
      container.innerHTML = list.map((e) => `
        <div class="mini-row">
          <div>
            <strong>${showName ? (e.customerName || e.employeeName || "Entry") : "Entry"}</strong>
            <div class="muted">${e.remarks || "-"}</div>
          </div>
          <div>
            <span>Rs ${e.amount}</span>
            <div class="muted">${e.paymentMethod || "-"}</div>
          </div>
          <div>
            <button class="pill" data-edit="${e.id}">Edit</button>
            <button class="pill pending" data-delete="${e.id}">Delete</button>
          </div>
        </div>
      `).join("");

      container.onclick = async (event) => {
        const editId = event.target?.dataset?.edit;
        const delId = event.target?.dataset?.delete;
        if (editId) {
          const entry = entries.find((e) => e.id === editId);
          if (!entry) return;
          editing[type] = editId;
          if (type === "received_customer") {
            mrCustName.value = entry.customerName || "";
            mrCustPhone.value = entry.customerPhone || "";
            mrCustAmount.value = entry.amount || "";
            mrCustRemark.value = entry.remarks || "";
            mrCustFeedback.value = entry.feedback || "";
            togglePayment("mrCust", entry.paymentMethod || "cash");
          }
          if (type === "received_other") {
            mrOtherName.value = entry.customerName || "";
            mrOtherAmount.value = entry.amount || "";
            mrOtherRemark.value = entry.remarks || "";
            togglePayment("mrOther", entry.paymentMethod || "cash");
          }
          if (type === "expense_company") {
            companyAmount.value = entry.amount || "";
            companyRemark.value = entry.remarks || "";
            togglePayment("company", entry.paymentMethod || "cash");
          }
          if (type === "cash_to_bank") {
            cashToBankAmount.value = entry.amount || "";
            cashToBankRemark.value = entry.remarks || "";
          }
          if (type === "bank_withdraw") {
            bankWithdrawAmount.value = entry.amount || "";
            bankWithdrawRemark.value = entry.remarks || "";
          }
        }
        if (delId) {
          await apiFetch(`/api/money/${delId}`, { method: "DELETE" });
          entries = await apiFetch("/api/money");
          renderAll();
        }
      };
    }

    function togglePayment(prefix, mode) {
      const cashBtn = document.getElementById(`${prefix}Cash`);
      const bankBtn = document.getElementById(`${prefix}Bank`);
      if (cashBtn) cashBtn.classList.toggle("active", mode === "cash");
      if (bankBtn) bankBtn.classList.toggle("active", mode === "bank");
    }

    function getPayment(prefix) {
      const cashBtn = document.getElementById(`${prefix}Cash`);
      return cashBtn && cashBtn.classList.contains("active") ? "cash" : "bank";
    }

    const mrCustName = document.getElementById("mrCustName");
    const mrCustPhone = document.getElementById("mrCustPhone");
    const mrCustAmount = document.getElementById("mrCustAmount");
    const mrCustRemark = document.getElementById("mrCustRemark");
    const mrCustFeedback = document.getElementById("mrCustFeedback");
    document.getElementById("mrCustCash").onclick = () => togglePayment("mrCust", "cash");
    document.getElementById("mrCustBank").onclick = () => togglePayment("mrCust", "bank");

    document.getElementById("saveMrCustomer").onclick = async () => {
      const payload = {
        type: "received_customer",
        customerName: mrCustName.value.trim(),
        customerPhone: mrCustPhone.value.trim(),
        amount: mrCustAmount.value,
        remarks: mrCustRemark.value.trim(),
        feedback: mrCustFeedback.value.trim(),
        paymentMethod: getPayment("mrCust")
      };
      if (editing.received_customer) {
        await apiFetch(`/api/money/${editing.received_customer}`, { method: "PATCH", body: JSON.stringify(payload) });
        editing.received_customer = null;
      } else {
        await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      }
      entries = await apiFetch("/api/money");
      renderAll();
    };

    const mrOtherName = document.getElementById("mrOtherName");
    const mrOtherAmount = document.getElementById("mrOtherAmount");
    const mrOtherRemark = document.getElementById("mrOtherRemark");
    document.getElementById("mrOtherCash").onclick = () => togglePayment("mrOther", "cash");
    document.getElementById("mrOtherBank").onclick = () => togglePayment("mrOther", "bank");

    document.getElementById("saveMrOther").onclick = async () => {
      const payload = {
        type: "received_other",
        customerName: mrOtherName.value.trim(),
        amount: mrOtherAmount.value,
        remarks: mrOtherRemark.value.trim(),
        paymentMethod: getPayment("mrOther")
      };
      if (editing.received_other) {
        await apiFetch(`/api/money/${editing.received_other}`, { method: "PATCH", body: JSON.stringify(payload) });
        editing.received_other = null;
      } else {
        await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      }
      entries = await apiFetch("/api/money");
      renderAll();
    };

    const salaryList = document.getElementById("salaryEmployeeList");
    const salaryForm = document.getElementById("salaryForm");
    const salaryAmount = document.getElementById("salaryAmount");
    const salaryRemark = document.getElementById("salaryRemark");
    let activeEmployee = null;

    function renderEmployees() {
      salaryList.innerHTML = employees.map((e) => `
        <div class="employee-mini" data-id="${e.id}">
          <div class="avatar">${e.photoUrl ? `<img src="${e.photoUrl}" alt="${e.name}" />` : e.name?.[0] || "E"}</div>
          <div>
            <div class="emp-name">${e.name}</div>
            <div class="emp-status">${e.status || "working"}</div>
          </div>
        </div>
      `).join("");
      salaryList.onclick = (event) => {
        const card = event.target.closest(".employee-mini");
        if (!card) return;
        activeEmployee = employees.find((e) => e.id === card.dataset.id);
        salaryForm.style.display = "block";
      };
    }

    document.getElementById("salaryCash").onclick = () => togglePayment("salary", "cash");
    document.getElementById("salaryBank").onclick = () => togglePayment("salary", "bank");

    document.getElementById("saveSalary").onclick = async () => {
      if (!activeEmployee) return;
      const payload = {
        type: "expense_salary",
        employeeId: activeEmployee.id,
        employeeName: activeEmployee.name,
        amount: salaryAmount.value,
        remarks: salaryRemark.value.trim(),
        paymentMethod: getPayment("salary")
      };
      await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      entries = await apiFetch("/api/money");
      renderAll();
    };

    const companyAmount = document.getElementById("companyAmount");
    const companyRemark = document.getElementById("companyRemark");
    document.getElementById("companyCash").onclick = () => togglePayment("company", "cash");
    document.getElementById("companyBank").onclick = () => togglePayment("company", "bank");
    document.getElementById("saveCompanyExpense").onclick = async () => {
      const payload = {
        type: "expense_company",
        amount: companyAmount.value,
        remarks: companyRemark.value.trim(),
        paymentMethod: getPayment("company")
      };
      if (editing.expense_company) {
        await apiFetch(`/api/money/${editing.expense_company}`, { method: "PATCH", body: JSON.stringify(payload) });
        editing.expense_company = null;
      } else {
        await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      }
      entries = await apiFetch("/api/money");
      renderAll();
    };

    const cashToBankAmount = document.getElementById("cashToBankAmount");
    const cashToBankRemark = document.getElementById("cashToBankRemark");
    document.getElementById("saveCashToBank").onclick = async () => {
      const payload = { type: "cash_to_bank", amount: cashToBankAmount.value, remarks: cashToBankRemark.value.trim(), paymentMethod: "bank" };
      if (editing.cash_to_bank) {
        await apiFetch(`/api/money/${editing.cash_to_bank}`, { method: "PATCH", body: JSON.stringify(payload) });
        editing.cash_to_bank = null;
      } else {
        await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      }
      entries = await apiFetch("/api/money");
      renderAll();
    };

    const bankWithdrawAmount = document.getElementById("bankWithdrawAmount");
    const bankWithdrawRemark = document.getElementById("bankWithdrawRemark");
    document.getElementById("saveBankWithdraw").onclick = async () => {
      const payload = { type: "bank_withdraw", amount: bankWithdrawAmount.value, remarks: bankWithdrawRemark.value.trim(), paymentMethod: "cash" };
      if (editing.bank_withdraw) {
        await apiFetch(`/api/money/${editing.bank_withdraw}`, { method: "PATCH", body: JSON.stringify(payload) });
        editing.bank_withdraw = null;
      } else {
        await apiFetch("/api/money", { method: "POST", body: JSON.stringify(payload) });
      }
      entries = await apiFetch("/api/money");
      renderAll();
    };

    function renderLedger() {
      let cash = 0;
      let bank = 0;
      entries.forEach((e) => {
        const amt = Number(e.amount || 0);
        if (e.type === "cash_to_bank") {
          cash -= amt;
          bank += amt;
          return;
        }
        if (e.type === "bank_withdraw") {
          bank -= amt;
          cash += amt;
          return;
        }
        if (e.paymentMethod === "bank") bank += (e.type.startsWith("expense") ? -amt : amt);
        if (e.paymentMethod === "cash") cash += (e.type.startsWith("expense") ? -amt : amt);
      });
      document.getElementById("ledgerCash").textContent = `Rs ${cash}`;
      document.getElementById("ledgerBank").textContent = `Rs ${bank}`;

      const ledgerList = document.getElementById("ledgerList");
      ledgerList.innerHTML = entries.map((e) => `
        <div class="mini-row">
          <div><strong>${e.type.replace("_", " ")}</strong><div class="muted">${e.remarks || "-"}</div></div>
          <div>Rs ${e.amount} · ${e.paymentMethod || "-"}</div>
          <div>
            <button class="pill" data-edit="${e.id}">Edit</button>
            <button class="pill pending" data-delete="${e.id}">Delete</button>
          </div>
        </div>
      `).join("");
      ledgerList.onclick = async (event) => {
        const delId = event.target?.dataset?.delete;
        if (delId) {
          await apiFetch(`/api/money/${delId}`, { method: "DELETE" });
          entries = await apiFetch("/api/money");
          renderAll();
        }
      };
    }

    function renderAll() {
      renderList("received_customer", "mrCustomerList");
      renderList("received_other", "mrOtherList", false);
      renderList("expense_salary", "salaryList");
      renderList("expense_company", "companyExpenseList", false);
      renderList("cash_to_bank", "cashToBankList", false);
      renderList("bank_withdraw", "bankWithdrawList", false);
      renderLedger();
      renderEmployees();
    }

    renderAll();
  }

  async function initEmployees() {
    const user = requireAuth();
    if (!user) return;
    renderSidebar(user);
    if (!hasPermission(user, "manage_employees")) {
      setMessage("Access restricted. Please contact Super Admin.");
      return;
    }

    bindTabs(".tab-button", ".tab-section");

    let employees = await apiFetch("/api/employees");

    const empPhotoInput = document.getElementById("empPhotoInput");
    const empAadharInput = document.getElementById("empAadharInput");
    let empPhotoUrl = "";
    let empAadharUrl = "";

    async function handleUpload(input, setUrl, resourceType = "image") {
      const file = input.files?.[0];
      if (!file) return;
      const base64 = await toBase64(file);
      const url = await uploadMedia(base64, resourceType);
      setUrl(url);
    }

    empPhotoInput.onchange = () => handleUpload(empPhotoInput, (url) => { empPhotoUrl = url; });
    empAadharInput.onchange = () => handleUpload(empAadharInput, (url) => { empAadharUrl = url; });

    document.getElementById("saveEmployee").onclick = async () => {
      const payload = {
        name: document.getElementById("empName").value.trim(),
        phone: document.getElementById("empPhone").value.trim(),
        address: document.getElementById("empAddress").value.trim(),
        aadharNumber: document.getElementById("empAadhar").value.trim(),
        remarks: document.getElementById("empRemarks").value.trim(),
        photoUrl: empPhotoUrl,
        aadharUrl: empAadharUrl
      };
      try {
        await apiFetch("/api/employees", { method: "POST", body: JSON.stringify(payload) });
        employees = await apiFetch("/api/employees");
        renderEmployees();
        renderAttendance();
        setMessage("Employee saved.");
      } catch (err) {
        setMessage(err.message);
      }
    };

    const employeeCards = document.getElementById("employeeCards");
    const employeeDetail = document.getElementById("employeeDetail");

    function renderEmployees() {
      employeeCards.innerHTML = employees.map((e) => `
        <div class="employee-card" data-id="${e.id}">
          <div class="avatar">${e.photoUrl ? `<img src="${e.photoUrl}" alt="${e.name}" />` : e.name?.[0] || "E"}</div>
          <div class="emp-name">${e.name}</div>
          <div class="emp-status">${e.status || "working"}</div>
          <div class="order-actions">
            <button class="pill" data-action="start">Start</button>
            <button class="pill pending" data-action="end">End</button>
          </div>
        </div>
      `).join("");
    }

    employeeCards.onclick = async (event) => {
      const card = event.target.closest(".employee-card");
      if (!card) return;
      const id = card.dataset.id;
      const employee = employees.find((e) => e.id === id);
      if (!employee) return;

      if (event.target.dataset.action === "start") {
        await apiFetch(`/api/employees/${id}/start`, { method: "POST" });
        employees = await apiFetch("/api/employees");
        renderEmployees();
        renderAttendance();
        return;
      }
      if (event.target.dataset.action === "end") {
        await apiFetch(`/api/employees/${id}/end`, { method: "POST" });
        employees = await apiFetch("/api/employees");
        renderEmployees();
        renderAttendance();
        return;
      }

      employeeDetail.style.display = "block";
      employeeDetail.innerHTML = `
        <h3>${employee.name}</h3>
        <div class="muted">${employee.phone || ""}</div>
        <div class="form-row"><strong>Status:</strong> ${employee.status || "working"}</div>
        <div class="form-row"><strong>Address:</strong> ${employee.address || "-"}</div>
        <div class="form-row"><strong>Aadhar:</strong> ${employee.aadharNumber || "-"}</div>
        <div class="order-actions">
          <button class="pill" data-status="working">Working</button>
          <button class="pill pending" data-status="resigned">Resigned</button>
          <button class="pill" data-delete="${employee.id}">Delete</button>
        </div>
      `;
      employeeDetail.onclick = async (e) => {
        const status = e.target?.dataset?.status;
        const del = e.target?.dataset?.delete;
        if (status) {
          await apiFetch(`/api/employees/${employee.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
          employees = await apiFetch("/api/employees");
          renderEmployees();
          renderAttendance();
        }
        if (del) {
          await apiFetch(`/api/employees/${del}`, { method: "DELETE" });
          employees = await apiFetch("/api/employees");
          renderEmployees();
          renderAttendance();
          employeeDetail.style.display = "none";
        }
      };
    };

    function renderAttendance() {
      const list = document.getElementById("attendanceList");
      list.innerHTML = employees.map((e) => `
        <div class="mini-row">
          <div><strong>${e.name}</strong><div class="muted">${e.status || "working"}</div></div>
          <div>Start: ${e.lastStartAt?._seconds ? new Date(e.lastStartAt._seconds * 1000).toLocaleString() : "-"}</div>
          <div>End: ${e.lastEndAt?._seconds ? new Date(e.lastEndAt._seconds * 1000).toLocaleString() : "-"}</div>
        </div>
      `).join("");
    }

    renderEmployees();
    renderAttendance();
  }

  async function initTemplates() {
    const user = requireAuth();
    if (!user) return;
    renderSidebar(user);

    bindTabs(".tab-button", ".tab-section");

    const canManage = user.role === "admin" || user.role === "super_admin";
    const createTab = document.querySelector('.tab-button[data-tab="templateCreate"]');
    const listTab = document.querySelector('.tab-button[data-tab="templateList"]');
    const createSection = document.querySelector('.tab-section[data-section="templateCreate"]');
    const listSection = document.querySelector('.tab-section[data-section="templateList"]');

    if (!canManage) {
      if (createTab) createTab.style.display = "none";
      if (listTab) listTab.classList.add("active");
      if (createSection) createSection.classList.remove("active");
      if (listSection) listSection.classList.add("active");
    }

    const templateType = document.getElementById("templateType");
    const templateMessage = document.getElementById("templateMessage");
    const templateRows = document.getElementById("templateRows");
    const templateSearch = document.getElementById("templateSearch");
    const saveTemplate = document.getElementById("saveTemplate");
    const cancelTemplateEdit = document.getElementById("cancelTemplateEdit");
    const formTitle = document.getElementById("templateFormTitle");
    const templateCharCount = document.getElementById("templateCharCount");

    let templates = [];
    let editingId = null;

    function escapeHtml(value) {
      return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }

    function resetForm() {
      editingId = null;
      if (templateType) templateType.value = "";
      if (templateMessage) templateMessage.value = "";
      if (templateCharCount) templateCharCount.textContent = "0 characters";
      if (cancelTemplateEdit) cancelTemplateEdit.style.display = "none";
      if (formTitle) formTitle.textContent = "Add New Template";
      if (saveTemplate) saveTemplate.textContent = "Save Template";
    }

    function updateCharCount() {
      if (!templateCharCount || !templateMessage) return;
      templateCharCount.textContent = `${(templateMessage.value || "").length} characters`;
    }

    function renderRows() {
      if (!templateRows) return;
      const term = (templateSearch?.value || "").trim().toLowerCase();
      const filtered = term
        ? templates.filter((t) =>
            `${t.messageType} ${t.message}`.toLowerCase().includes(term)
          )
        : templates;

      if (!filtered.length) {
        templateRows.innerHTML = `<tr><td colspan="4"><div class="empty-state">No templates found.</div></td></tr>`;
        return;
      }

      templateRows.innerHTML = filtered
        .map(
          (t) => `
            <tr>
              <td><strong>${escapeHtml(t.messageType)}</strong></td>
              <td><div class="template-message-cell">${escapeHtml(t.message).replace(/\n/g, "<br/>")}</div></td>
              <td>
                <button class="icon-button template-copy-btn" data-copy="${t.id}" title="Copy template" type="button">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                </button>
              </td>
              <td>
                ${
                  canManage
                    ? `<div class="action-row">
                         <button class="ghost" data-edit="${t.id}" type="button">Edit</button>
                         <button class="button red" data-delete="${t.id}" type="button">Delete</button>
                       </div>`
                    : `<span class="muted small">View + Copy</span>`
                }
              </td>
            </tr>
          `
        )
        .join("");
    }

    async function refreshTemplates() {
      templates = await apiFetch("/api/templates");
      renderRows();
    }

    templateRows?.addEventListener("click", async (event) => {
      const copyId = event.target.closest("[data-copy]")?.dataset.copy;
      const editId = event.target.closest("[data-edit]")?.dataset.edit;
      const deleteId = event.target.closest("[data-delete]")?.dataset.delete;

      if (copyId) {
        const template = templates.find((t) => t.id === copyId);
        if (!template) return;
        try {
          await navigator.clipboard.writeText(template.message || "");
          setMessage("Template copied.");
        } catch {
          window.prompt("Copy template:", template.message || "");
        }
        return;
      }

      if (!canManage) return;

        if (editId) {
          const template = templates.find((t) => t.id === editId);
          if (!template) return;
          editingId = template.id;
          if (templateType) templateType.value = template.messageType || "";
          if (templateMessage) templateMessage.value = template.message || "";
          updateCharCount();
          if (cancelTemplateEdit) cancelTemplateEdit.style.display = "";
          if (formTitle) formTitle.textContent = "Edit Template";
          if (saveTemplate) saveTemplate.textContent = "Update Template";
          createTab?.click();
          return;
      }

      if (deleteId) {
        try {
          await apiFetch(`/api/templates/${deleteId}`, { method: "DELETE" });
          templates = templates.filter((t) => t.id !== deleteId);
          renderRows();
          setMessage("Template deleted.");
        } catch (err) {
          setMessage(err.message);
        }
      }
    });

    templateSearch?.addEventListener("input", renderRows);
    templateMessage?.addEventListener("input", updateCharCount);
    document.querySelectorAll(".template-token").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!templateMessage) return;
        const token = btn.dataset.token || "";
        const start = templateMessage.selectionStart ?? templateMessage.value.length;
        const end = templateMessage.selectionEnd ?? templateMessage.value.length;
        const value = templateMessage.value || "";
        templateMessage.value = `${value.slice(0, start)}${token}${value.slice(end)}`;
        const cursorPos = start + token.length;
        templateMessage.focus();
        templateMessage.setSelectionRange(cursorPos, cursorPos);
        updateCharCount();
      });
    });

    cancelTemplateEdit?.addEventListener("click", () => {
      resetForm();
    });

    saveTemplate?.addEventListener("click", async () => {
      if (!canManage) return;
      const payload = {
        messageType: templateType?.value?.trim() || "",
        message: templateMessage?.value?.trim() || ""
      };
      if (!payload.messageType || !payload.message) {
        setMessage("Message type and message are required.");
        return;
      }

      try {
        if (editingId) {
          const updated = await apiFetch(`/api/templates/${editingId}`, {
            method: "PUT",
            body: JSON.stringify(payload)
          });
          templates = templates.map((t) => (t.id === updated.id ? updated : t));
          setMessage("Template updated.");
        } else {
          const created = await apiFetch("/api/templates", {
            method: "POST",
            body: JSON.stringify(payload)
          });
          templates = [created, ...templates];
          setMessage("Template saved.");
        }
        resetForm();
        renderRows();
        listTab?.click();
      } catch (err) {
        setMessage(err.message);
      }
    });

    await refreshTemplates();
    updateCharCount();
  }

  window.AdminApp = {
    initLogin,
    initDashboard,
    initLinks,
    initWhatsApp,
    initCategories,
    initProducts,
    initUsers,
    initAnalytics,
    initOrders,
    initMoney,
    initEmployees,
    initTemplates
  };

