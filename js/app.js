(() => {
  "use strict";

  const STORAGE_KEY = "monjour.events.v1";
  const THEME_KEY = "monjour.theme";
  const HOUR_HEIGHT = 64;

  const PRESETS = [
    { emoji: "⏰", label: "Lever", color: "#ffb15e" },
    { emoji: "🥐", label: "Petit-déj", color: "#ff9a5a" },
    { emoji: "🍽️", label: "Déjeuner", color: "#ff6b6b" },
    { emoji: "🎬", label: "Cinéma", color: "#845ef7" },
    { emoji: "🍝", label: "Dîner", color: "#ff6b9d" },
    { emoji: "🚆", label: "Train", color: "#22b8cf" },
    { emoji: "🏠", label: "Rentrer", color: "#51cf66" },
    { emoji: "🚶", label: "Sortir", color: "#20c997" },
    { emoji: "💼", label: "Travail", color: "#4c6ef5" },
    { emoji: "🏋️", label: "Sport", color: "#f76707" },
    { emoji: "🛒", label: "Courses", color: "#94d82d" },
    { emoji: "🛌", label: "Coucher", color: "#7048e8" },
    { emoji: "✨", label: "Autre", color: "#adb5bd" },
  ];

  const COLORS = ["#7c5cff", "#ff6b9d", "#ff9a5a", "#22c9a8", "#4c6ef5", "#f76707", "#20c997", "#adb5bd"];

  const $ = (sel) => document.querySelector(sel);
  const pad2 = (n) => String(n).padStart(2, "0");
  const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const timeToMinutes = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  // ---------- State ----------
  let store = loadStore();
  let currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  let editingId = null;
  let selectedPreset = PRESETS[PRESETS.length - 1];
  let selectedColor = COLORS[0];

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }
  function saveStore() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }
  function eventsForDate(key) {
    return (store[key] || []).slice().sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
  }
  $("#themeToggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const effectiveIsDark = cur ? cur === "dark" : prefersDark;
    const next = effectiveIsDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  });

  // ---------- Day navigation ----------
  const DAY_NAMES = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

  function renderDayLabel() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isToday = currentDate.getTime() === today.getTime();
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

    let name;
    if (isToday) name = "Aujourd'hui";
    else if (currentDate.getTime() === tomorrow.getTime()) name = "Demain";
    else if (currentDate.getTime() === yesterday.getTime()) name = "Hier";
    else name = DAY_NAMES[currentDate.getDay()];

    $(".day-name").textContent = name;
    $(".day-date").textContent = `${currentDate.getDate()} ${MONTH_NAMES[currentDate.getMonth()]}${currentDate.getFullYear() !== today.getFullYear() ? " " + currentDate.getFullYear() : ""}`;
    $("#datePicker").value = dateKey(currentDate);
  }

  $("#prevDay").addEventListener("click", () => changeDay(-1));
  $("#nextDay").addEventListener("click", () => changeDay(1));
  function changeDay(delta) {
    currentDate.setDate(currentDate.getDate() + delta);
    renderAll();
  }
  $("#dayLabel").addEventListener("click", () => $("#datePicker").showPicker ? $("#datePicker").showPicker() : $("#datePicker").click());
  $("#datePicker").addEventListener("change", (e) => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split("-").map(Number);
    currentDate = new Date(y, m - 1, d);
    renderAll();
  });

  // ---------- Timeline rendering ----------
  const timelineEl = $("#timeline");
  const wrapEl = $("#timelineWrap");
  let nowLineInterval = null;

  function renderTimeline() {
    timelineEl.innerHTML = "";
    for (let h = 0; h < 24; h++) {
      const row = document.createElement("div");
      row.className = "hour-row";
      row.style.height = HOUR_HEIGHT + "px";
      row.innerHTML = `<div class="hour-label">${pad2(h)}:00</div><div class="hour-track" data-hour="${h}"></div>`;
      timelineEl.appendChild(row);
    }

    const key = dateKey(currentDate);
    const events = eventsForDate(key);
    wrapEl.classList.toggle("is-empty", events.length === 0);

    events.forEach((ev) => {
      const card = buildEventCard(ev);
      timelineEl.appendChild(card);
    });

    updateNowLine();
  }

  function buildEventCard(ev) {
    const startMin = timeToMinutes(ev.start);
    const endMin = ev.end ? timeToMinutes(ev.end) : startMin + 45;
    const durationMin = Math.max(endMin - startMin, 30);
    const top = (startMin / 60) * HOUR_HEIGHT + 8;
    const height = (durationMin / 60) * HOUR_HEIGHT - 4;

    const card = document.createElement("div");
    card.className = "event-card" + (ev.done ? " done" : "");
    card.style.top = top + "px";
    card.style.height = Math.max(height, 40) + "px";
    card.style.background = `linear-gradient(135deg, ${ev.color}, ${shade(ev.color, -18)})`;
    card.dataset.id = ev.id;

    const timeStr = ev.end ? `${ev.start} – ${ev.end}` : ev.start;
    card.innerHTML = `
      <div class="ev-top">
        <span class="ev-emoji">${ev.emoji}</span>
        <span class="ev-title">${escapeHtml(ev.title)}</span>
      </div>
      <span class="ev-time">${timeStr}</span>
      ${ev.note ? `<span class="ev-note">📍 ${escapeHtml(ev.note)}</span>` : ""}
      <div class="ev-check" data-check="${ev.id}">
        <svg viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-check]")) return;
      openModal(ev);
    });
    card.querySelector("[data-check]").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleDone(ev.id);
    });

    return card;
  }

  function toggleDone(id) {
    const key = dateKey(currentDate);
    const list = store[key] || [];
    const ev = list.find((x) => x.id === id);
    if (!ev) return;
    ev.done = !ev.done;
    saveStore();
    renderTimeline();
    if (ev.done) showToast("Terminé " + ev.emoji);
  }

  function updateNowLine() {
    const existing = timelineEl.querySelector(".now-line");
    if (existing) existing.remove();
    const today = new Date();
    const key = dateKey(currentDate);
    if (key !== dateKey(today)) return;
    const minutes = today.getHours() * 60 + today.getMinutes();
    const line = document.createElement("div");
    line.className = "now-line";
    line.style.top = (minutes / 60) * HOUR_HEIGHT + "px";
    timelineEl.appendChild(line);
  }

  function scrollToNow() {
    const today = new Date();
    if (dateKey(currentDate) !== dateKey(today)) {
      wrapEl.scrollTop = Math.max(0, (8 / 24) * timelineEl.scrollHeight - 40);
      return;
    }
    const minutes = today.getHours() * 60 + today.getMinutes();
    const target = (minutes / 60) * HOUR_HEIGHT - 140;
    wrapEl.scrollTop = Math.max(0, target);
  }

  function shade(hex, percent) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, (n >> 16) + Math.round(2.55 * percent)));
    const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + Math.round(2.55 * percent)));
    const b = Math.min(255, Math.max(0, (n & 0xff) + Math.round(2.55 * percent)));
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------- Modal ----------
  const overlay = $("#modalOverlay");
  const form = $("#eventForm");
  const presetRow = $("#presetRow");
  const colorRow = $("#colorRow");

  PRESETS.forEach((p) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "preset-chip";
    chip.innerHTML = `<span>${p.emoji}</span><span>${p.label}</span>`;
    chip.addEventListener("click", () => {
      selectedPreset = p;
      selectedColor = p.color;
      [...presetRow.children].forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      if (!$("#eventTitle").value || PRESETS.some((pp) => pp.label === $("#eventTitle").value)) {
        $("#eventTitle").value = p.label;
      }
      syncColorDots();
    });
    presetRow.appendChild(chip);
  });

  COLORS.forEach((c) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "color-dot";
    dot.style.background = c;
    dot.dataset.color = c;
    dot.addEventListener("click", () => {
      selectedColor = c;
      syncColorDots();
    });
    colorRow.appendChild(dot);
  });

  function syncColorDots() {
    [...colorRow.children].forEach((d) => d.classList.toggle("active", d.dataset.color === selectedColor));
  }

  function openModal(ev) {
    editingId = ev ? ev.id : null;
    $("#modalTitle").textContent = ev ? "Modifier l'événement" : "Nouvel événement";
    $("#deleteBtn").classList.toggle("hidden", !ev);

    if (ev) {
      $("#eventTitle").value = ev.title;
      $("#eventStart").value = ev.start;
      $("#eventEnd").value = ev.end || "";
      $("#eventNote").value = ev.note || "";
      selectedColor = ev.color;
      const matchPreset = PRESETS.find((p) => p.emoji === ev.emoji);
      selectedPreset = matchPreset || { emoji: ev.emoji, label: ev.title, color: ev.color };
    } else {
      form.reset();
      const now = new Date();
      const rounded = new Date(now.getTime() + (15 - (now.getMinutes() % 15)) * 60000);
      $("#eventStart").value = `${pad2(rounded.getHours())}:${pad2(rounded.getMinutes())}`;
      selectedPreset = PRESETS[0];
      selectedColor = PRESETS[0].color;
    }

    [...presetRow.children].forEach((c, i) => c.classList.toggle("active", PRESETS[i] === selectedPreset));
    syncColorDots();
    overlay.classList.add("open");
    setTimeout(() => $("#eventTitle").focus({ preventScroll: true }), 200);
  }

  function closeModal() {
    overlay.classList.remove("open");
    editingId = null;
  }

  $("#fab").addEventListener("click", () => openModal(null));
  $("#closeModal").addEventListener("click", closeModal);
  $("#cancelBtn").addEventListener("click", closeModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });

  $("#deleteBtn").addEventListener("click", () => {
    if (!editingId) return;
    const key = dateKey(currentDate);
    store[key] = (store[key] || []).filter((x) => x.id !== editingId);
    saveStore();
    closeModal();
    renderTimeline();
    showToast("Événement supprimé");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = $("#eventTitle").value.trim();
    const start = $("#eventStart").value;
    const end = $("#eventEnd").value;
    const note = $("#eventNote").value.trim();
    if (!title || !start) return;
    if (end && timeToMinutes(end) <= timeToMinutes(start)) {
      showToast("L'heure de fin doit être après le début");
      return;
    }

    const key = dateKey(currentDate);
    if (!store[key]) store[key] = [];

    if (editingId) {
      const ev = store[key].find((x) => x.id === editingId);
      Object.assign(ev, { title, start, end, note, color: selectedColor, emoji: selectedPreset.emoji });
    } else {
      store[key].push({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
        title, start, end, note,
        color: selectedColor,
        emoji: selectedPreset.emoji,
        done: false,
      });
    }
    saveStore();
    closeModal();
    renderTimeline();
    showToast(editingId ? "Événement modifié" : "Événement ajouté ✓");
  });

  // ---------- Quick import ----------
  const EMOJI_RULES = [
    { re: /reveil|lever/, emoji: "⏰", color: "#ffb15e" },
    { re: /petit.?dej/, emoji: "🥐", color: "#ff9a5a" },
    { re: /dejeun|repas du midi/, emoji: "🍽️", color: "#ff6b6b" },
    { re: /d[iî]ner|diner|repas du soir/, emoji: "🍝", color: "#ff6b9d" },
    { re: /film|cin[ée]/, emoji: "🎬", color: "#845ef7" },
    { re: /train|gare|sncf|avion|bus/, emoji: "🚆", color: "#22b8cf" },
    { re: /rentr/, emoji: "🏠", color: "#51cf66" },
    { re: /sorti/, emoji: "🚶", color: "#20c997" },
    { re: /travail|boulot|bureau|reunion/, emoji: "💼", color: "#4c6ef5" },
    { re: /sport|muscu|footing|course a pied/, emoji: "🏋️", color: "#f76707" },
    { re: /course|magasin|shopping/, emoji: "🛒", color: "#94d82d" },
    { re: /dormir|coucher|sommeil/, emoji: "🛌", color: "#7048e8" },
    { re: /pause|grignot|toilette|snack/, emoji: "☕", color: "#adb5bd" },
  ];

  function stripAccents(s) {
    return s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  }

  function guessStyle(label) {
    const norm = stripAccents(label.toLowerCase());
    const hit = EMOJI_RULES.find((r) => r.re.test(norm));
    return hit ? { emoji: hit.emoji, color: hit.color } : { emoji: "✨", color: "#adb5bd" };
  }

  function isFinLine(label) {
    return /^fin\b/i.test(stripAccents(label.trim()));
  }

  function parseQuickText(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const events = [];
    const unresolved = [];

    lines.forEach((raw) => {
      const line = raw.replace(/^[-*•]\s*/, "");
      const sep = line.match(/^(.*?)\s*:\s*(.+)$/);
      if (!sep) return;

      let label = sep[1].replace(/(\*\*|__|\*|_)/g, "").trim();
      const rest = sep[2].trim();
      if (!label) return;

      const approx = /~/.test(rest) || /~/.test(label);
      const timeMatch = rest.match(/(\d{1,2})\s*[:h]\s*(\d{2})/);
      const time = timeMatch ? `${pad2(timeMatch[1])}:${timeMatch[2]}` : null;

      if (isFinLine(label) && time) {
        const open = [...events].reverse().find((e) => !e.end);
        if (open) {
          open.end = time;
          return;
        }
      }

      if (!time) {
        unresolved.push({ title: label });
        return;
      }

      const style = guessStyle(label);
      events.push({
        title: label,
        start: time,
        end: null,
        approx,
        emoji: style.emoji,
        color: style.color,
      });
    });

    return { events, unresolved };
  }

  const quickOverlay = $("#quickOverlay");
  const quickText = $("#quickText");
  const quickPreview = $("#quickPreview");
  const quickConfirm = $("#quickConfirm");
  let lastParsed = { events: [], unresolved: [] };

  function openQuick() {
    quickText.value = "";
    renderQuickPreview();
    quickOverlay.classList.add("open");
    setTimeout(() => quickText.focus({ preventScroll: true }), 200);
  }
  function closeQuick() {
    quickOverlay.classList.remove("open");
  }

  function renderQuickPreview() {
    lastParsed = parseQuickText(quickText.value);
    const { events, unresolved } = lastParsed;
    quickPreview.innerHTML = "";

    events.forEach((ev) => {
      const row = document.createElement("div");
      row.className = "quick-row";
      const timeStr = (ev.approx ? "~" : "") + ev.start + (ev.end ? " – " + ev.end : "");
      row.innerHTML = `<span class="qr-emoji">${ev.emoji}</span><span class="qr-title">${escapeHtml(ev.title)}</span><span class="qr-time">${timeStr}</span>`;
      quickPreview.appendChild(row);
    });

    unresolved.forEach((u) => {
      const row = document.createElement("div");
      row.className = "quick-row qr-warn";
      row.innerHTML = `<span class="qr-emoji">⚠️</span><span class="qr-title">${escapeHtml(u.title)}</span><span class="qr-time">pas d'heure</span>`;
      quickPreview.appendChild(row);
    });

    if (events.length || unresolved.length) {
      const summary = document.createElement("div");
      summary.className = "quick-summary";
      summary.textContent = unresolved.length
        ? `${events.length} événement(s) seront ajoutés, ${unresolved.length} ignoré(s) (pas d'heure)`
        : `${events.length} événement(s) seront ajoutés`;
      quickPreview.appendChild(summary);
    }

    quickConfirm.disabled = events.length === 0;
  }

  quickText.addEventListener("input", renderQuickPreview);
  $("#quickAddBtn").addEventListener("click", openQuick);
  $("#closeQuick").addEventListener("click", closeQuick);
  $("#quickCancel").addEventListener("click", closeQuick);
  quickOverlay.addEventListener("click", (e) => {
    if (e.target === quickOverlay) closeQuick();
  });

  quickConfirm.addEventListener("click", () => {
    const { events } = lastParsed;
    if (!events.length) return;
    const key = dateKey(currentDate);
    if (!store[key]) store[key] = [];
    events.forEach((ev) => {
      store[key].push({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
        title: ev.title,
        start: ev.start,
        end: ev.end,
        note: ev.approx ? "heure approximative" : "",
        color: ev.color,
        emoji: ev.emoji,
        done: false,
      });
    });
    saveStore();
    closeQuick();
    renderTimeline();
    showToast(`${events.length} événement(s) ajoutés ⚡`);
  });

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // ---------- Init ----------
  function renderAll() {
    renderDayLabel();
    renderTimeline();
  }

  function init() {
    initTheme();
    renderAll();
    setTimeout(scrollToNow, 50);
    if (nowLineInterval) clearInterval(nowLineInterval);
    nowLineInterval = setInterval(updateNowLine, 60000);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  init();
})();
