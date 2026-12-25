(() => {
  const RANGE_START = "2026-04-06";
  const RANGE_END = "2026-12-26";
  const RB = "https://rocket-boys.co.jp/security-measures-lab/";
  const DOW = ["月", "", "水", "", "金", "", ""];

  const rows = LEAKS
    .filter((r) => r.d >= RANGE_START && r.d <= RANGE_END)
    .map((r) => ({ ...r, sector: sectorOf(r), src: r.src.map((s) => (s.startsWith("rb:") ? RB + s.slice(3) : s)) }));
  const SECTOR_LABEL = Object.fromEntries(SECTORS);

  const state = { q: "", month: "", cause: "", sector: "", via: "", size: "", day: "", sortKey: "d", sortDir: -1 };

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => n.toLocaleString("ja-JP");
  const compact = (n) => new Intl.NumberFormat("ja-JP", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  const fmtDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${y}年${m}月${d}日`; };
  const hostLabel = (url) => {
    const h = new URL(url).hostname.replace(/^www\d?\./, "");
    return h === "rocket-boys.co.jp" ? "セキュリティ対策Lab" : h;
  };
  // Dates are handled as UTC midnights so day arithmetic never drifts with DST.
  const toUTC = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const toISO = (dt) => dt.toISOString().slice(0, 10);

  // ── Per-day index ────────────────────────────────────────
  const byDay = new Map();
  rows.forEach((r) => { if (!byDay.has(r.d)) byDay.set(r.d, []); byDay.get(r.d).push(r); });

  // ── Calendar heatmap ─────────────────────────────────────────
  const level = (n) => (n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4);
  const cal = $("#calendar");
  const tip = $("#tooltip");

  function buildCalendar() {
    const start = toUTC(RANGE_START);
    const end = toUTC(RANGE_END);
    // Grid starts on the Monday on/before RANGE_START.
    const gridStart = new Date(start);
    gridStart.setUTCDate(gridStart.getUTCDate() - ((gridStart.getUTCDay() + 6) % 7));
    const frag = document.createDocumentFragment();

    // Day-of-week labels column.
    frag.appendChild(Object.assign(document.createElement("span"), { className: "month-label" }));
    DOW.forEach((t) => frag.appendChild(Object.assign(document.createElement("span"), { className: "dow", textContent: t })));

    let lastMonth = -1;
    for (let wk = new Date(gridStart); wk <= end; wk.setUTCDate(wk.getUTCDate() + 7)) {
      // Month label sits above the first week containing the 1st (or the range start).
      const label = document.createElement("span");
      label.className = "month-label";
      for (let i = 0; i < 7; i++) {
        const dt = new Date(wk); dt.setUTCDate(dt.getUTCDate() + i);
        if (dt >= start && dt <= end && dt.getUTCMonth() !== lastMonth) {
          lastMonth = dt.getUTCMonth();
          label.textContent = `${lastMonth + 1}月`;
          break;
        }
      }
      frag.appendChild(label);

      for (let i = 0; i < 7; i++) {
        const dt = new Date(wk); dt.setUTCDate(dt.getUTCDate() + i);
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "day";
        if (dt < start || dt > end) {
          cell.classList.add("empty");
          cell.tabIndex = -1;
          cell.setAttribute("aria-hidden", "true");
        } else {
          const iso = toISO(dt);
          const n = (byDay.get(iso) || []).length;
          cell.dataset.date = iso;
          cell.classList.add(`lv${level(n)}`);
          cell.setAttribute("aria-label", `${fmtDate(iso)}：${n}件`);
        }
        frag.appendChild(cell);
      }
    }
    cal.appendChild(frag);
  }

  function showTip(cell) {
    const iso = cell.dataset.date;
    const list = byDay.get(iso) || [];
    const names = list.slice(0, 8).map((r) => `<li>${esc(r.ja)}${r.n != null ? `（${compact(r.n)}）` : ""}</li>`).join("");
    const more = list.length > 8 ? `<li>ほか${list.length - 8}件</li>` : "";
    tip.innerHTML = `<strong>${fmtDate(iso)}：${list.length}件</strong>${list.length ? `<ul>${names}${more}</ul>` : ""}`;
    placeTip(cell);
  }

  function placeTip(anchor) {
    tip.hidden = false;
    const r = anchor.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(x, innerWidth - tw - 8));
    let y = r.top - th - 8;
    if (y < 8) y = r.bottom + 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  }

  cal.addEventListener("mouseover", (e) => { const c = e.target.closest(".day[data-date]"); if (c) showTip(c); });
  cal.addEventListener("mouseleave", () => { tip.hidden = true; });
  cal.addEventListener("focusin", (e) => { const c = e.target.closest(".day[data-date]"); if (c) showTip(c); });
  cal.addEventListener("focusout", () => { tip.hidden = true; });
  // ── Leaked-info tooltip on the (i) button ───────────────────
  const tbody = $("#leaks tbody");
  const showInfo = (btn) => { tip.textContent = btn.dataset.info; placeTip(btn); };
  tbody.addEventListener("mouseover", (e) => { const b = e.target.closest(".info-btn"); if (b) showInfo(b); });
  tbody.addEventListener("mouseout", (e) => { if (e.target.closest(".info-btn")) tip.hidden = true; });
  tbody.addEventListener("focusin", (e) => { const b = e.target.closest(".info-btn"); if (b) showInfo(b); });
  tbody.addEventListener("focusout", () => { tip.hidden = true; });
  // Touch has no hover: tapping shows it, tapping anywhere else hides it.
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".info-btn");
    if (b) showInfo(b); else if (!e.target.closest(".day[data-date], #total-chart")) tip.hidden = true;
  });
  addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });

  function toggleDay(iso) {
    state.day = state.day === iso ? "" : iso;
    if (state.day) state.month = "";
    $("#f-month").value = state.month;
    render();
  }
  cal.addEventListener("click", (e) => {
    const c = e.target.closest(".day[data-date]");
    if (c) toggleDay(c.dataset.date);
  });

  // ── Cumulative line chart ────────────────────────────────────
  const SVG = "http://www.w3.org/2000/svg";
  const totalBox = $("#total-chart");
  const series = [];
  {
    let cum = 0;
    for (let dt = toUTC(RANGE_START); dt <= toUTC(RANGE_END); dt.setUTCDate(dt.getUTCDate() + 1)) {
      const iso = toISO(dt);
      const list = byDay.get(iso) || [];
      const add = list.reduce((s, r) => s + (r.n || 0), 0);
      cum += add;
      series.push({ iso, list, add, cum });
    }
  }
  const chart = { w: 0, x: null, y: null, guide: null, dot: null, sel: null };
  const PAD = { l: 52, r: 8, t: 8, b: 22 };
  const H = 180;

  function niceStep(max, count) {
    const raw = max / count, p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
  }
  const el = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

  function buildTotal() {
    const w = totalBox.clientWidth;
    if (!w || w === chart.w) return;
    chart.w = w;
    const max = series[series.length - 1].cum || 1;
    const step = niceStep(max, 4);
    const top = Math.ceil(max / step) * step;
    const x = (i) => PAD.l + (i / (series.length - 1)) * (w - PAD.l - PAD.r);
    const y = (v) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
    Object.assign(chart, { x, y });

    const svg = el("svg", { viewBox: `0 0 ${w} ${H}`, "aria-hidden": "true" });
    for (let v = 0; v <= top + step / 2; v += step) {
      svg.append(el("line", { class: "grid", x1: PAD.l, x2: w - PAD.r, y1: y(v), y2: y(v) }));
      const t = el("text", { class: "axis", x: PAD.l - 8, y: y(v) + 4, "text-anchor": "end" });
      t.textContent = v ? compact(v) : "0";
      svg.append(t);
    }
    series.forEach((p, i) => {
      if (!p.iso.endsWith("-01") && i !== 0) return;
      if (i === 0 && Number(p.iso.slice(8)) > 20) return;
      const t = el("text", { class: "axis", x: x(i), y: H - 6, "text-anchor": i === 0 ? "start" : "middle" });
      t.textContent = `${Number(p.iso.slice(5, 7))}月`;
      svg.append(t);
    });
    const pts = series.map((p, i) => `${x(i).toFixed(1)},${y(p.cum).toFixed(1)}`);
    svg.append(el("path", { class: "area", d: `M${x(0)},${y(0)}L${pts.join("L")}L${x(series.length - 1)},${y(0)}Z` }));
    svg.append(el("path", { class: "line", d: `M${pts.join("L")}` }));
    chart.sel = el("line", { class: "sel", y1: PAD.t, y2: H - PAD.b, visibility: "hidden" });
    chart.guide = el("line", { class: "guide", y1: PAD.t, y2: H - PAD.b, visibility: "hidden" });
    chart.dot = el("circle", { class: "dot", r: 4, visibility: "hidden" });
    svg.append(chart.sel, chart.guide, chart.dot);
    totalBox.replaceChildren(svg);
    markTotalDay();
  }

  function markTotalDay() {
    if (!chart.sel) return;
    const i = series.findIndex((p) => p.iso === state.day);
    chart.sel.setAttribute("visibility", i < 0 ? "hidden" : "visible");
    if (i >= 0) { chart.sel.setAttribute("x1", chart.x(i)); chart.sel.setAttribute("x2", chart.x(i)); }
  }

  const indexAt = (clientX) => {
    const r = totalBox.getBoundingClientRect();
    const f = (clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r);
    return Math.max(0, Math.min(series.length - 1, Math.round(f * (series.length - 1))));
  };
  function hoverTotal(i) {
    const p = series[i];
    const cx = chart.x(i), cy = chart.y(p.cum);
    chart.guide.setAttribute("x1", cx); chart.guide.setAttribute("x2", cx);
    chart.dot.setAttribute("cx", cx); chart.dot.setAttribute("cy", cy);
    chart.guide.setAttribute("visibility", "visible");
    chart.dot.setAttribute("visibility", "visible");
    tip.innerHTML = `<strong>${fmtDate(p.iso)}：累計 ${fmt(p.cum)}</strong>この日の公表 ${p.list.length}件${p.add ? `（＋${fmt(p.add)}）` : ""}`;
    placeTip(chart.dot);
  }
  function leaveTotal() {
    tip.hidden = true;
    chart.guide?.setAttribute("visibility", "hidden");
    chart.dot?.setAttribute("visibility", "hidden");
  }
  totalBox.addEventListener("pointermove", (e) => { if (chart.x) hoverTotal(indexAt(e.clientX)); });
  totalBox.addEventListener("pointerleave", leaveTotal);
  totalBox.addEventListener("click", (e) => { if (chart.x) toggleDay(series[indexAt(e.clientX)].iso); });
  new ResizeObserver(() => buildTotal()).observe(totalBox);

  // ── Sector breakdown ─────────────────────────────────────────
  const sectorBox = $("#sector-chart");
  const sig3 = new Intl.NumberFormat("ja-JP", { notation: "compact", maximumSignificantDigits: 3 });
  function buildSectors() {
    if (sectorBox.childElementCount) return;
    const stats = SECTORS.map(([key, label]) => {
      const list = rows.filter((r) => r.sector === key);
      return { key, label, count: list.length, total: list.reduce((s, r) => s + (r.n || 0), 0) };
    }).filter((s) => s.count);
    const ranked = stats.filter((s) => s.key !== "other").sort((a, b) => b.count - a.count);
    const other = stats.find((s) => s.key === "other");
    if (other) ranked.push(other);
    const max = Math.max(...ranked.map((s) => s.count));
    sectorBox.innerHTML = ranked.map((s) => `<button type="button" class="sector-row" data-sector="${s.key}" aria-pressed="false">
        <span class="sector-name">${esc(s.label)}</span>
        <span class="sector-bar"><i style="width: ${(s.count / max * 100).toFixed(1)}%"></i></span>
        <span class="sector-count">${fmt(s.count)}件</span>
        <span class="sector-total">${s.total ? `計 ${sig3.format(s.total)}` : ""}</span>
      </button>`).join("");
    markSector();
  }
  function markSector() {
    sectorBox.querySelectorAll(".sector-row").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sector === state.sector)));
  }
  sectorBox.addEventListener("click", (e) => {
    const b = e.target.closest(".sector-row");
    if (!b) return;
    state.sector = state.sector === b.dataset.sector ? "" : b.dataset.sector;
    sectorSel.value = state.sector;
    render();
  });

  // ── Vendor cascades ──────────────────────────────────────────
  const vendorBox = $("#vendor-chart");
  const SPAN = 60, VENDOR_TOP = 20;
  const xPos = (days) => (Math.sqrt(Math.min(days, SPAN) / SPAN) * 100).toFixed(2);
  function buildVendors() {
    if (vendorBox.childElementCount) return;
    const groups = new Map();
    rows.forEach((r) => { if (r.via) { if (!groups.has(r.via)) groups.set(r.via, []); groups.get(r.via).push(r); } });
    const list = [...groups].filter(([, c]) => c.length >= 3).map(([via, clients]) => {
      const self = rows.find((r) => r.ja === via);
      const t0 = Math.min(...clients.map((r) => toUTC(r.d)), self ? toUTC(self.d) : Infinity);
      const off = (iso) => Math.round((toUTC(iso) - t0) / 864e5);
      const last = Math.max(...clients.map((r) => off(r.d)), self ? off(self.d) : 0);
      return { via, clients, self, off, last };
    }).sort((x, y) => y.clients.length - x.clients.length);
    const shortCount = {};
    list.forEach((v) => { shortCount[orgName(v.via)] = (shortCount[orgName(v.via)] || 0) + 1; });
    const label = (via) => (shortCount[orgName(via)] > 1 ? via : orgName(via));
    const ticks = [0, 1, 7, 14, 30, 60];
    vendorBox.innerHTML = `<div class="vendor-axis" aria-hidden="true"><span></span><span></span><span class="vendor-ticks">${ticks.map((t) => `<b class="t${t}" style="left: ${xPos(t)}%">${t === SPAN ? t + "日〜" : t ? t + "日" : "初報"}</b>`).join("")}</span><span></span></div>` +
      list.map((v, i) => `<button type="button" class="vendor-row"${i >= VENDOR_TOP ? " hidden" : ""} data-via="${esc(v.via)}" aria-pressed="false" aria-label="${esc(label(v.via))}：${v.clients.length}組織、${v.last}日間">
        <span class="vendor-name">${esc(label(v.via))}</span>
        <span class="vendor-count">${fmt(v.clients.length)}組織</span>
        <span class="vendor-strip">${v.self ? `<i class="vendor-self" style="left: ${xPos(v.off(v.self.d))}%" title="${esc(fmtDate(v.self.d))}　委託先の公表"></i>` : ""}${v.clients.map((r) => `<i style="left: ${xPos(v.off(r.d))}%" title="${esc(fmtDate(r.d))}　${esc(orgName(r.ja))}"></i>`).join("")}</span>
        <span class="vendor-span">${v.last ? `${fmt(v.last)}日間` : "同日"}</span>
      </button>`).join("") +
      (list.length > VENDOR_TOP ? `<button type="button" class="ghost vendor-more">すべて表示（${list.length}社）</button>` : "");
    markVendor();
  }
  function markVendor() {
    vendorBox.querySelectorAll(".vendor-row").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.via === state.via)));
  }
  vendorBox.addEventListener("click", (e) => {
    if (e.target.closest(".vendor-more")) {
      vendorBox.querySelectorAll(".vendor-row[hidden]").forEach((r) => { r.hidden = false; });
      e.target.closest(".vendor-more").remove();
      return;
    }
    const b = e.target.closest(".vendor-row");
    if (!b) return;
    state.via = state.via === b.dataset.via ? "" : b.dataset.via;
    render();
  });

  // ── Calendar / cumulative switch ─────────────────────────────
  const VIEWS = {
    calendar: { title: "日別の公表件数", hint: "日付をクリックすると表を絞り込みます。もう一度クリックすると解除します。" },
    total: { title: "漏えい件数の累計", hint: "グラフをクリックすると、その日の事案で表を絞り込みます。もう一度クリックすると解除します。" },
    vendor: { title: "委託先ごとの被害の広がり", hint: "点は委託元の組織が公表した日で、委託先の初報からの日数で並べています。委託先をクリックすると表を絞り込みます。" },
    sector: { title: "業種別の事案数", hint: "業種をクリックすると表を絞り込みます。もう一度クリックすると解除します。" },
  };
  function setView(view) {
    if (!VIEWS[view]) view = "calendar";
    document.querySelectorAll(".switcher button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    $("#view-calendar").hidden = view !== "calendar";
    $("#view-total").hidden = view !== "total";
    $("#view-sector").hidden = view !== "sector";
    $("#view-vendor").hidden = view !== "vendor";
    $("#cal-legend").hidden = view !== "calendar";
    $("#cal-title").textContent = VIEWS[view].title;
    $("#view-hint").textContent = VIEWS[view].hint;
    tip.hidden = true;
    if (view === "total") buildTotal();
    if (view === "sector") buildSectors();
    if (view === "vendor") buildVendors();
    try { localStorage.setItem("view", view); } catch {}
  }
  document.querySelectorAll(".switcher button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  let savedView = "calendar";
  try { savedView = localStorage.getItem("view") || "calendar"; } catch {}

  // ── Filters ──────────────────────────────────────────────────
  const monthSel = $("#f-month");
  [...new Set(rows.map((r) => r.d.slice(0, 7)))].sort().reverse().forEach((ym) => {
    const [y, m] = ym.split("-").map(Number);
    monthSel.add(new Option(`${y}年${m}月`, ym));
  });
  const causeSel = $("#f-cause");
  [...new Set(rows.map((r) => r.cause))].sort((a, b) => a.localeCompare(b, "ja")).forEach((c) => causeSel.add(new Option(c, c)));

  const sectorSel = $("#f-sector");
  SECTORS.forEach(([key, label]) => { if (rows.some((r) => r.sector === key)) sectorSel.add(new Option(label, key)); });
  sectorSel.addEventListener("change", (e) => { state.sector = e.target.value; render(); });

  $("#q").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
  monthSel.addEventListener("change", (e) => { state.month = e.target.value; state.day = ""; render(); });
  causeSel.addEventListener("change", (e) => { state.cause = e.target.value; render(); });
  $("#f-size").addEventListener("change", (e) => { state.size = e.target.value; render(); });
  $("#clear").addEventListener("click", () => {
    Object.assign(state, { q: "", month: "", cause: "", sector: "", via: "", size: "", day: "" });
    $("#q").value = ""; monthSel.value = ""; causeSel.value = ""; sectorSel.value = ""; $("#f-size").value = "";
    render();
  });

  document.querySelectorAll("thead button[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) state.sortDir *= -1;
      else { state.sortKey = key; state.sortDir = key === "ja" || key === "cause" ? 1 : -1; }
      render();
    });
  });

  function matches(r) {
    if (state.day && r.d !== state.day) return false;
    if (state.month && !r.d.startsWith(state.month)) return false;
    if (state.cause && r.cause !== state.cause) return false;
    if (state.sector && r.sector !== state.sector) return false;
    if (state.via && r.via !== state.via && r.ja !== state.via) return false;
    if (state.size === "known" && r.n == null) return false;
    if (state.size === "unknown" && r.n != null) return false;
    if (/^\d+$/.test(state.size) && !(r.n >= Number(state.size))) return false;
    if (state.q) {
      const hay = `${r.en} ${r.ja} ${r.info} ${r.cause} ${r.nl} ${SECTOR_LABEL[r.sector]}`.toLowerCase();
      if (!hay.includes(state.q)) return false;
    }
    return true;
  }

  function compare(a, b) {
    const k = state.sortKey, dir = state.sortDir;
    if (k === "n") {
      // Undisclosed counts always sink to the bottom.
      if (a.n == null && b.n == null) return b.d.localeCompare(a.d);
      if (a.n == null) return 1;
      if (b.n == null) return -1;
      return (a.n - b.n) * dir;
    }
    const cmp = String(a[k]).localeCompare(String(b[k]), "ja");
    return (cmp || b.d.localeCompare(a.d)) * (cmp ? dir : 1);
  }

  // ── Record type (Carbon icon) ───────────────────────────────
  const TYPES = {
    person: ["user", "人"],
    account: ["user--avatar", "アカウント"],
    member: ["identification", "会員"],
    email: ["email", "メールアドレス"],
    file: ["document", "ファイル"],
    image: ["image", "画像"],
    card: ["purchase", "カード"],
    bank: ["finance", "口座情報"],
    password: ["password", "パスワード"],
    id: ["identification", "本人確認書類"],
    address: ["location", "住所"],
    org: ["enterprise", "組織"],
    record: ["data--base", "件"],
    unknown: ["help", "非公表"],
  };
  // The first number's unit decides the type; "件" is refined by what is being counted.
  function recordType(r) {
    if (r.n == null) return "unknown";
    const unit = (r.nl.match(/[\d.,]+[万千億]*(人|名|アカウント|ユーザー|通|ファイル|TB|GB|社|先|事業者|件)/) || [])[1];
    if (unit === "人" || unit === "名") return "person";
    if (unit === "アカウント" || unit === "ユーザー") return "account";
    if (unit === "通") return "email";
    if (unit === "ファイル" || unit === "TB" || unit === "GB") return "file";
    if (unit === "社" || unit === "先" || unit === "事業者") return "org";
    if (/会員/.test(r.nl)) return "member";
    if (/カード/.test(r.nl)) return "card";
    if (/口座/.test(r.nl)) return "bank";
    if (/メール/.test(r.nl)) return "email";
    if (/文書|資料/.test(r.nl)) return "file";
    return "record";
  }

  function tile(type, n, label, detail) {
    const [icon, typeLabel] = TYPES[type];
    return `<div class="tile">
        <span class="icon" style="--icon: url(img/${icon}.svg)" aria-hidden="true"></span>
        ${n != null ? `<span class="value">${fmt(n)}</span>` : ""}
        <span class="type">${esc(label || typeLabel)}${detail ? infoButton(detail, "内訳", "small") : ""}</span>
      </div>`;
  }

  function infoButton(text, name = "漏えいした情報", cls = "") {
    return `<button class="info-btn ${cls}" type="button" data-info="${esc(text)}" aria-label="${name}：${esc(text)}"><span class="icon" style="--icon: url(img/information.svg)"></span></button>`;
  }

  // Counts with a breakdown or caveat move into a popover beside the first tile's subtitle.
  const hasDetail = (nl) => /[（(＋+・、]/.test(nl);

  function recordTiles(r) {
    const detail = hasDetail(r.nl) ? r.nl : "";
    if (!r.k && r.n == null) {
      return `<div class="tiles">${tile("unknown", null, r.nl.split("（")[0], detail)}</div>${infoButton(r.info)}`;
    }
    const parts = r.k || [[recordType(r), r.n]];
    const tiles = parts.map(([type, n, label], i) => tile(type, n, label, i === 0 ? detail : "")).join("");
    const caption = detail ? "" : `<span class="label">${esc(r.nl)}</span>`;
    return `<div class="tiles${parts.length > 1 ? " multi" : ""}">${tiles}</div>${caption}${infoButton(r.info)}`;
  }

  // "Name（detail）" puts the detail on its own line.
  function orgHTML(ja) {
    const m = ja.match(/^(.+?)（(.+)）$/);
    return m ? `${esc(m[1])}<span class="sub">（${esc(m[2])}）</span>` : esc(ja);
  }

  function rowHTML(r) {
    const records = recordTiles(r);
    const sources = r.src.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(hostLabel(u))} ↗</a>`).join("");
    return `<tr>
      <td class="date">${fmtDate(r.d)}</td>
      <td class="org">${orgHTML(r.ja)}</td>
      <td class="num">${records}</td>
      <td class="cause"><span class="tag">${esc(r.cause)}</span><span class="sector-label">${esc(SECTOR_LABEL[r.sector])}</span></td>
      <td class="src">${sources}</td>
    </tr>`;
  }

  // Rows are added in pages as the end of the table nears the viewport.
  const PAGE = 60;
  const more = $("#more");
  let current = [], shown = 0;
  function appendPage() {
    const next = current.slice(shown, shown + PAGE);
    tbody.insertAdjacentHTML("beforeend", next.map(rowHTML).join(""));
    shown += next.length;
    more.hidden = shown >= current.length;
    // Re-observing re-checks the sentinel, so a tall viewport keeps filling.
    io.unobserve(more);
    if (!more.hidden) io.observe(more);
    $("#count").textContent = current.length ? `${fmt(current.length)}件${shown < current.length ? `中 ${fmt(shown)}件を表示` : ""}` : "";
  }
  const io = new IntersectionObserver((entries) => { if (entries[0].isIntersecting && shown < current.length) appendPage(); }, { rootMargin: "800px 0px" });
  more.addEventListener("click", appendPage);

  function render() {
    current = rows.filter(matches).sort(compare);
    shown = 0;
    tbody.innerHTML = current.length ? "" : `<tr class="empty-row"><td colspan="5">条件に一致する事案はありません。</td></tr>`;
    appendPage();

    document.querySelectorAll("thead button[data-sort]").forEach((btn) => {
      const active = btn.dataset.sort === state.sortKey;
      btn.querySelector(".arrow").textContent = active ? (state.sortDir === 1 ? "▲" : "▼") : "";
      btn.closest("th").setAttribute("aria-sort", active ? (state.sortDir === 1 ? "ascending" : "descending") : "none");
    });
    cal.querySelectorAll(".day.selected").forEach((c) => c.classList.remove("selected"));
    if (state.day) cal.querySelector(`.day[data-date="${state.day}"]`)?.classList.add("selected");
    markTotalDay();
    markSector();
    markVendor();
  }

  buildCalendar();
  setView(savedView);
  render();
})();
