/* Reservations layer: website bookings -> Supabase table "reservations" -> this dashboard.
   Needs supabase-reservations.sql to be run once. Uses the same key as sync-config.js. */
(function () {
  "use strict";
  var C = window.BB_SYNC || {}, BASE = String(C.url || "").replace(/\/+$/, ""), KEY = String(C.key || "");
  if (!BASE || !KEY) return;
  var H = { apikey: KEY, "Content-Type": "application/json" };
  var SOON = 3 * 3600e3, GAP = 90 * 60e3, sel = {}, tsel = {}, pickCtx = null, pickModal = null, ov = {};
  function LEAD() { return (+localStorage.rsv_lead || 60) * 60e3; }   // table is held this long BEFORE the reservation time
  function LATE() { return (+localStorage.rsv_late || 30) * 60e3; }   // ...and this long after, unless staff mark arrived / no-show
  var R = [], tab = "pending", modal = null, alerted = {}, firstLoad = true, ok = true, clearAlerted = {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tm = function (d) { return new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };
  var dt = function (d) { return new Date(d).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + " · " + tm(d); };
  var loc = function (d) { var x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  var say = function (t) { try { toast(t); } catch (e) {} };

  /* ---------- styles ---------- */
  var st = document.createElement("style");
  st.textContent = ".rsvb{display:flex;align-items:center;gap:12px;justify-content:space-between;margin:0 0 12px;padding:12px 16px;border-radius:14px;background:#f1f5ef;border:1px solid #cfe0cc;font-weight:600}" +
    ".rsvb.hot{background:#fff1f0;border-color:#e5242b;animation:rsvp 1.4s ease-in-out infinite}.rsvb button{white-space:nowrap}" +
    "@keyframes rsvp{50%{box-shadow:0 0 0 6px #e5242b33}}" +
    "#rsvfab{position:fixed;left:12px;bottom:12px;z-index:60;border:0;border-radius:999px;padding:9px 16px;font:600 13px system-ui,sans-serif;background:#14532d;color:#fff;box-shadow:0 2px 12px #0005;cursor:pointer}" +
    "#rsvfab.hot{background:#e5242b;animation:rsvp 1.4s infinite}" +
    ".rsvc{border:1px solid #ddd;border-radius:14px;padding:12px;margin:10px 0;background:#fff;color:#1d1a18}.rsvc *{color:inherit}.rsvc .tag{color:#7a1d1d}.rsvc select,.rsvc input{color:#1d1a18;background:#fff}.rsvb{color:#1d1a18}.rsvc.p{border-left:6px solid #e5242b}.rsvc.c{border-left:6px solid #22a34a}" +
    ".rsvc h4{margin:0 0 4px;font-size:16px}.rsvc .m{font-size:13px;opacity:.8;line-height:1.5}.rsvc .ctl{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center}" +
    ".rsvc select,.rsvc input{padding:8px;border-radius:8px;border:1px solid #bbb;font:inherit}" +
    ".rsvtabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.rsvtabs button.on{background:#14532d;color:#fff}" +
    ".rsvtag{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);white-space:nowrap;background:#14532d;color:#fff;border-radius:99px;padding:2px 9px;font:700 11px system-ui;z-index:5;pointer-events:none}" +
    ".rmt.rsvhold{cursor:not-allowed;filter:saturate(.5)}.rmt.rsvhold .rsvtag{background:#e5242b;animation:rsvp 1.2s infinite}" +
    "#nv a.rsvhot{background:#e5242b33}#nv a.rsvhot .nb{background:#e5242b;color:#fff;animation:rsvp 1.4s infinite}.rmt{position:absolute}body.rsvpick #rmtip{display:none!important}";
  document.head.appendChild(st);

  /* ---------- data ---------- */
  function load() {
    return fetch(BASE + "/rest/v1/reservations?select=*&order=requested_at.asc&limit=400", { headers: H, cache: "no-store" }).then(function (r) {
      if (!r.ok) { ok = false; fab(); return; }
      ok = true; return r.json().then(function (a) { R = a; news(); refresh(); });
    }).catch(function () { ok = false; fab(); });
  }
  function patch(id, body) {
    body.updated_at = new Date().toISOString(); body.handled_by = (typeof U !== "undefined" && U) ? U.name : "";
    return fetch(BASE + "/rest/v1/reservations?id=eq." + id, { method: "PATCH", headers: Object.assign({ Prefer: "return=representation" }, H), body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (a) { if (a[0]) R = R.map(function (x) { return x.id == id ? a[0] : x; }); refresh(); });
  }
  var pend = function () { return R.filter(function (x) { return x.status === "pending"; }); };
  function news() {
    var p = pend(), fresh = p.filter(function (x) { return !alerted[x.id]; });
    p.forEach(function (x) { alerted[x.id] = 1; });
    if (fresh.length && !firstLoad) {
      say("🔔 New reservation: " + fresh[0].name + " · " + fresh[0].party + " guests · " + dt(fresh[0].requested_at) + "  (tap to open)");
      var tt = document.getElementById("toast"); if (tt) { tt.style.cursor = "pointer"; tt.onclick = function () { RSV.open(); tt.onclick = null; }; setTimeout(function () { tt.onclick = null; }, 8000); }
      beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
      var t0 = document.title, n = 0, iv = setInterval(function () { document.title = n++ % 2 ? t0 : "🔔 New reservation!"; if (n > 10) { clearInterval(iv); document.title = t0; } }, 800);
    }
    firstLoad = false;
  }
  function beep() {
    try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.type = "sine"; o.frequency.value = 880; g.gain.setValueAtTime(.2, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .7); o.start(); o.stop(a.currentTime + .7);
      setTimeout(function () { var b = a.createOscillator(), h = a.createGain(); b.connect(h); h.connect(a.destination); b.frequency.value = 1175; h.gain.setValueAtTime(.2, a.currentTime); h.gain.exponentialRampToValueAtTime(.001, a.currentTime + .9); b.start(); b.stop(a.currentTime + .9); }, 250); } catch (e) {}
  }

  /* ---------- table rules ---------- */
  function conf() { return R.filter(function (x) { return x.status === "confirmed" && x.table_name && x.confirmed_at; }); }
  function hold(name, now) {
    now = now || Date.now();
    if (ov[name] && ov[name] > now) return undefined;
    return conf().find(function (x) { var t = +new Date(x.confirmed_at); return String(x.table_name) === String(name) && now >= t - LEAD() && now <= t + LATE(); });
  }
  function nextRes(name) {
    var now = Date.now();
    return conf().filter(function (x) { var t = +new Date(x.confirmed_at); return String(x.table_name) === String(name) && t + LATE() >= now && t - now <= SOON; }).sort(function (a, b) { return new Date(a.confirmed_at) - new Date(b.confirmed_at); })[0];
  }
  function clash(r, tbl, when) {
    return conf().find(function (x) { return x.id !== r.id && String(x.table_name) === String(tbl) && Math.abs(+new Date(x.confirmed_at) - +new Date(when)) < GAP; });
  }
  function blockMsg(name) {
    var h = hold(name); if (!h) return false;
    rmModal("<h3>Table " + esc(name) + " is reserved</h3><p>Booked for <b>" + esc(h.name) + "</b> (" + h.party + " guests) at <b>" + tm(h.confirmed_at) + "</b>. Dine-in guests can't take this table right now.</p><div class=\"col\"><button class=\"p\" onclick=\"rmX();RSV.open()\">Open reservations</button>" + ((typeof U !== "undefined" && U && U.role === "owner") ? "<button onclick=\"RSV.override('" + esc(name) + "')\">Owner: seat anyway</button>" : "") + "<button onclick=\"rmX()\">OK, pick another table</button></div>");
    return true;
  }
  function wrap(fn, tableOf) {
    var o = window[fn]; if (typeof o !== "function") return;
    window[fn] = function () {
      var t = tableOf.apply(null, arguments);
      if (t && t.st === "free" && blockMsg(t.name)) return;
      return o.apply(this, arguments);
    };
  }
  wrap("rmSeat", function (n) { return S.tables.find(function (x) { return x.name == n; }); });
  wrap("rmGo", function (id) { return S.tables.find(function (x) { return x.id == id; }); });
  wrap("rmTap", function (id) { return S.tables.find(function (x) { return x.id == id; }); });
  var lastPick = null;
  function ghost(keep) {   // a table seated from New order that never got an order is released again
    if (!lastPick || typeof S === "undefined") return;
    var t = S.tables.find(function (x) { return x.id == lastPick; });
    if (!t) { lastPick = null; return; }
    if (typeof rmSO === "function" && rmSO(t).length) { lastPick = null; return; }
    if (keep != null && String(t.name) === String(keep)) return;
    if (t.st === "busy") { t.st = "free"; delete t.since; try { save(); } catch (e) {} }
    lastPick = null;
  }
  (function () { var o = window.rmSeat; if (typeof o !== "function") return; window.rmSeat = function (n) {
    if (pickCtx) return pickPick(n);
    ghost(n); var r = o.apply(this, arguments);
    var t = S.tables.find(function (x) { return String(x.name) === String(n); });
    if (t && t.st === "busy" && !(typeof rmSO === "function" && rmSO(t).length)) lastPick = t.id;
    return r; }; })();
  (function () { var o = window.rmMvTo; if (typeof o !== "function") return; window.rmMvTo = function (a, b) { var t = S.tables.find(function (x) { return x.id == b; }); if (t && blockMsg(t.name)) return; return o.apply(this, arguments); }; })();

  function decorate() {
    if (typeof S === "undefined" || !S || !S.tables) return;
    document.querySelectorAll(".rmt").forEach(function (el) {
      var b = el.querySelector("b"); if (!b) return;
      var name = b.textContent.replace(/^Table\s*/, ""), n = nextRes(name), old = el.querySelector(".rsvtag"); if (old) old.remove();
      el.classList.remove("rsvhold"); if (!n) return;
      var held = !!hold(name), t = S.tables.find(function (x) { return x.name == name; }), occupied = t && t.st !== "free";
      var s = document.createElement("span"); s.className = "rsvtag";
      s.textContent = (held ? "🔒 " : "🔔 ") + tm(n.confirmed_at) + " " + n.name.split(" ")[0] + (held && occupied ? " · CLEAR!" : "");
      el.appendChild(s); if (held) el.classList.add("rsvhold");
    });
  }
  function clearWatch() {
    if (typeof S === "undefined" || !S || !S.tables) return;
    conf().forEach(function (x) {
      var t = S.tables.find(function (y) { return y.name == x.table_name; });
      if (t && t.st !== "free" && hold(x.table_name) && !clearAlerted[x.id]) {
        clearAlerted[x.id] = 1; beep();
        rmModal("<h3>⚠ Clear Table " + esc(x.table_name) + "</h3><p>It is reserved for <b>" + esc(x.name) + "</b> at <b>" + tm(x.confirmed_at) + "</b> and still shows as " + (t.st === "paid" ? "paid" : "occupied") + ". Please get the guests settled and clean the table.</p><div class=\"col\"><button class=\"p\" onclick=\"rmX();rmTap('" + t.id + "')\">Open the table</button><button onclick=\"rmX()\">Got it</button></div>");
      }
    });
  }

  /* ---------- UI ---------- */
  function banner() {
    var n = pend().length;
    return "<div class=\"rsvb " + (n ? "hot" : "") + "\"><span>" + (n ? "🔔 " + n + " new reservation request" + (n > 1 ? "s" : "") + " waiting for a call" : "🪑 No reservation requests waiting") + "</span><button class=\"p\" onclick=\"RSV.open()\">Reservations" + (n ? " (" + n + ")" : "") + "</button></div>";
  }
  function fab() {
    var n = pend().length, nv = $("#nv"), b = $("#rsvfab"), logged = typeof U !== "undefined" && U;
    if (nv && logged) {
      var a = $("#rsvnav");
      if (!a || !nv.contains(a)) {
        a = document.createElement("a"); a.id = "rsvnav"; a.setAttribute("data-pg", "rsv"); a.title = "Reservations"; a.onclick = function () { RSV.open(); };
        a.innerHTML = '<span class="ni">📅</span><span class="nl">Reservations</span><span class="nb"></span>';
        var t = nv.querySelector('a[data-pg="tbl"]') || nv.querySelector('a[data-pg="pos"]'); if (t) t.after(a); else nv.appendChild(a);
      }
      var nb = a.querySelector(".nb"); nb.textContent = n || ""; nb.style.display = n ? "" : "none"; a.classList.toggle("rsvhot", n > 0);
    }
    if (!logged || ok) { if (b) b.remove(); return; }   // floating pill only shows when the reservations table is missing
    if (!b) { b = document.createElement("button"); b.id = "rsvfab"; b.onclick = function () { RSV.open(); }; document.body.appendChild(b); }
    b.className = ""; b.textContent = "⚠ Reservations: setup needed";
  }
  function tablesFree(r) {
    return (S.tables || []).map(function (t) {
      var c = r.confirmed_at || r.requested_at, k = clash(r, t.name, c);
      return "<option value=\"" + esc(t.name) + "\"" + (String(r.table_name) === String(t.name) ? " selected" : "") + ">Table " + esc(t.name) + " (" + t.seats + " seats)" + (k ? " – booked " + tm(k.confirmed_at) : "") + "</option>";
    }).join("");
  }
  function card(r) {
    var cls = r.status === "pending" ? "p" : r.status === "confirmed" ? "c" : "", live = r.status === "pending" || r.status === "confirmed";
    var h = "<div class=\"rsvc " + cls + "\" data-id=\"" + r.id + "\"><h4>" + esc(r.name) + " · " + r.party + " guest" + (r.party > 1 ? "s" : "") + " <span class=\"tag " + (r.status === "pending" ? "low" : r.status === "confirmed" ? "ok" : "") + "\">" + r.status.toUpperCase() + "</span></h4>" +
      "<div class=\"m\">📅 Wants " + dt(r.requested_at) + " · " + esc(r.branch || "") + " · " + esc(r.kind || "Dine in") + (r.occasion ? " · " + esc(r.occasion) : "") + "<br>📞 " + esc(r.phone) + (r.note ? "<br>📝 " + esc(r.note) : "") +
      (r.status === "confirmed" && r.confirmed_at && +new Date(r.confirmed_at) + LATE() < Date.now() ? "<br><b style=\"color:#e5242b\">⏰ Overdue: mark arrived or no-show</b>" : "") + (r.table_name ? "<br>🪑 Table " + esc(r.table_name) + (r.confirmed_at ? " at <b>" + dt(r.confirmed_at) + "</b>" : "") : "") + "</div>";
    if (live) {
      h += "<div class=\"ctl\"><a class=\"btn p\" style=\"text-decoration:none;padding:8px 14px;border-radius:10px\" href=\"tel:" + esc(r.phone) + "\">📞 Call</a>" +
        "<input type=\"hidden\" class=\"rt\" value=\"" + esc(sel[r.id] || r.table_name || "") + "\">" +
        "<button class=\"p\" onclick=\"RSV.pick('" + r.id + "')\">🪑 " + ((sel[r.id] || r.table_name) ? "Table " + esc(sel[r.id] || r.table_name) + " · change" : "Choose table") + "</button>" +
        "<input type=\"datetime-local\" class=\"rd\" onchange=\"RSV.t('" + r.id + "',this.value)\" value=\"" + (tsel[r.id] || loc(r.confirmed_at || r.requested_at)) + "\">";
      if (r.status === "pending") h += "<button class=\"p\" onclick=\"RSV.act('" + r.id + "','confirm')\">✅ Confirm + WhatsApp</button><button onclick=\"RSV.act('" + r.id + "','decline')\">✖ Decline</button>";
      else h += "<button onclick=\"RSV.act('" + r.id + "','confirm')\">💾 Save table/time</button><button onclick=\"RSV.wa('" + r.id + "')\">💬 WhatsApp</button><button class=\"p\" onclick=\"RSV.act('" + r.id + "','seat')\">🪑 Guests arrived</button><button onclick=\"RSV.act('" + r.id + "','noshow')\">No-show</button><button onclick=\"RSV.act('" + r.id + "','cancel')\">Cancel</button>";
      h += "</div>";
    }
    return h + "</div>";
  }
  function listFor() {
    var now = Date.now(), br = localStorage.rsv_br || "";
    var L = R.filter(function (x) { return !br || x.branch === br; });
    if (tab === "pending") L = L.filter(function (x) { return x.status === "pending"; });
    else if (tab === "confirmed") L = L.filter(function (x) { return x.status === "confirmed"; });
    else if (tab === "today") L = L.filter(function (x) { return new Date(x.confirmed_at || x.requested_at).toDateString() === new Date().toDateString(); });
    else L = L.slice().reverse();
    return L;
  }
  function paintModal() {
    if (!modal || !document.body.contains(modal)) { modal = null; return; }
    var box = $(".box", modal), keep = box.scrollTop, act = document.activeElement;
    if (act && modal.contains(act) && /INPUT|SELECT/.test(act.tagName)) return; // don't disturb typing
    var branches = Array.from(new Set(R.map(function (x) { return x.branch; }).filter(Boolean))), br = localStorage.rsv_br || "";
    var counts = { pending: pend().length, confirmed: R.filter(function (x) { return x.status === "confirmed"; }).length };
    var L = listFor();
    box.innerHTML = "<h3>🔔 Reservations</h3>" + (!ok ? "<p class=\"hint\" style=\"color:#b3261e\">Can't reach the reservations table. Run <b>supabase-reservations.sql</b> in Supabase once.</p>" : "") +
      "<div class=\"m\" style=\"margin-bottom:6px\">Hold table <select onchange=\"localStorage.rsv_lead=this.value;RSV.tab('" + tab + "')\">" + [30, 45, 60, 90].map(function (m) { return "<option" + (m === (+localStorage.rsv_lead || 60) ? " selected" : "") + " value=\"" + m + "\">" + m + " min</option>"; }).join("") + "</select> before the booking time, and <select onchange=\"localStorage.rsv_late=this.value;RSV.tab('" + tab + "')\">" + [15, 30, 45].map(function (m) { return "<option" + (m === (+localStorage.rsv_late || 30) ? " selected" : "") + " value=\"" + m + "\">" + m + " min</option>"; }).join("") + "</select> after</div><div class=\"rsvtabs\">" + [["pending", "New (" + counts.pending + ")"], ["confirmed", "Confirmed (" + counts.confirmed + ")"], ["today", "Today"], ["all", "History"]].map(function (t) { return "<button class=\"" + (tab === t[0] ? "on" : "") + "\" onclick=\"RSV.tab('" + t[0] + "')\">" + t[1] + "</button>"; }).join("") +
      (branches.length > 1 ? "<select onchange=\"RSV.br(this.value)\"><option value=\"\">All branches</option>" + branches.map(function (b) { return "<option" + (b === br ? " selected" : "") + ">" + esc(b) + "</option>"; }).join("") + "</select>" : "") + "</div>" +
      (L.map(card).join("") || "<p class=\"hint\">Nothing here yet.</p>") + "<div class=\"col\"><button onclick=\"rmX()\">Close</button></div>";
    box.scrollTop = keep;
  }
  function refresh() { fab(); paintModal(); decorate(); try { if (typeof pg !== "undefined" && pg === "pos") { var m = $("#main .rsvb"); if (m) m.outerHTML = banner(); } } catch (e) {} }

  /* ---------- WhatsApp confirmation ---------- */
  function waNum(p) { var d = String(p || "").replace(/\D/g, ""); if (d.indexOf("00") === 0) d = d.slice(2); if (d.charAt(0) === "0") d = "94" + d.slice(1); else if (d.length === 9) d = "94" + d; return d; }
  function waUrl(r) {
    var t = new Date(r.confirmed_at || r.requested_at), day = t.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
    var m = "Hello " + r.name + ", this is Lunu Mirisa" + (r.branch ? " (" + r.branch + ")" : "") + ". ✅ Your reservation is confirmed.\n\n" +
      "👤 Name: " + r.name + "\n📅 Date: " + day + "\n🕒 Time: " + tm(t) + "\n👥 Party size: " + r.party + "\n🪑 Table: " + (r.table_name || "to be assigned") + "\n📍 " + (r.branch || "Lunu Mirisa") + " · " + (r.kind || "Dine in") +
      (r.occasion ? "\n🎉 " + r.occasion : "") + (r.note ? "\n📝 " + r.note : "") + "\n\nWe will keep your table ready. If your plans change, please call us. Thank you! ගමේ රසට ගමේ කෑම 🌶️";
    return "https://wa.me/" + waNum(r.phone) + "?text=" + encodeURIComponent(m);
  }
  function waOpen(r, tab) {
    if (!r) return; var u = waUrl(r);
    if (tab && !tab.closed) { try { tab.location.href = u; return; } catch (e) {} }
    rmModal("<h3>✅ Reservation saved</h3><p>Send the confirmation to <b>" + esc(r.name) + "</b> (" + esc(r.phone) + ") on WhatsApp. The message is typed for you.</p><div class=\"col\"><a class=\"btn p\" style=\"text-align:center;text-decoration:none;padding:12px;border-radius:12px\" target=\"_blank\" rel=\"noopener\" href=\"" + u + "\" onclick=\"setTimeout(rmX,300)\">💬 Open WhatsApp</a><button onclick=\"rmX()\">Skip</button></div>");
  }
  /* ---------- table layout popup ---------- */
  function pickHtml(r) {
    if (!S.floors.some(function (x) { return x.id == rmFl; })) rmFl = S.floors[0].id;
    var T = S.tables.filter(function (t) { return t.f == rmFl; });
    return "<h3>🪑 Choose a table for " + esc(r.name) + "</h3><p class=\"hint\">" + r.party + " guests · " + dt(pickCtx.when) + ". Tap a table. 🔒 tags show tables already booked around that time.</p>" +
      "<div class=\"chips\" style=\"margin-bottom:8px\">" + S.floors.map(function (x) { return "<button class=\"chip " + (x.id == rmFl ? "on" : "") + "\" onclick=\"RSV.floor('" + x.id + "')\">" + esc(x.name) + "</button>"; }).join("") + "</div>" + rmPlan(T, "pick") + "<div class=\"col\"><button onclick=\"RSV.closePick()\">Cancel</button></div>";
  }
  function markPick() {
    if (!pickCtx || !pickModal) return; var r = R.find(function (x) { return x.id == pickCtx.id; }); if (!r) return;
    pickModal.querySelectorAll(".rmt").forEach(function (el) {
      var b = el.querySelector("b"); if (!b) return; var name = b.textContent.replace(/^Table\s*/, ""), k = clash(r, name, pickCtx.when);
      var old = el.querySelector(".rsvtag"); if (old) old.remove(); el.classList.remove("rsvhold");
      if (k) { var s2 = document.createElement("span"); s2.className = "rsvtag"; s2.textContent = "🔒 " + tm(k.confirmed_at) + " " + k.name.split(" ")[0]; el.appendChild(s2); el.classList.add("rsvhold"); }
    });
  }
  function pickRender() { var r = R.find(function (x) { return x.id == pickCtx.id; }); pickModal.querySelector(".box").innerHTML = pickHtml(r); try { rmFitAll(); } catch (e) {} markPick(); }
  function pickPick(n) {
    var r = R.find(function (x) { return x.id == pickCtx.id; }), k = r && clash(r, n, pickCtx.when);
    if (k) return say("Table " + n + " is already booked at " + tm(k.confirmed_at) + " for " + k.name);
    sel[pickCtx.id] = String(n); RSV.closePick(true); paintModal(); say("Table " + n + " selected. Press Confirm.");
  }
  window.RSV = {
    checklist: checklist,
    pick: function (id) {
      var c = $(".rsvc[data-id=\"" + id + "\"]"), d = c && $(".rd", c), r = R.find(function (x) { return x.id == id; });
      var w = d && d.value ? new Date(d.value) : new Date(r.confirmed_at || r.requested_at); tsel[id] = d && d.value ? d.value : loc(w);
      pickCtx = { id: id, when: w.toISOString() }; pickModal = rmModal("", "wide"); var bx = pickModal.querySelector(".box"); bx.style.width = "min(1040px,96vw)"; bx.style.maxWidth = "96vw"; document.body.classList.add("rsvpick"); pickRender();
    },
    floor: function (f) { rmFl = f; pickRender(); },
    closePick: function (keep) { document.body.classList.remove("rsvpick"); if (pickModal) pickModal.remove(); pickModal = null; pickCtx = null; if (!keep) paintModal(); },
    t: function (id, v) { tsel[id] = v; },
    wa: function (id) { var r = R.find(function (x) { return x.id == id; }); if (!r) return; var c = $(".rsvc[data-id=\"" + id + "\"]"), t = c && $(".rt", c), d = c && $(".rd", c); var x = Object.assign({}, r); if (t && t.value) x.table_name = t.value; if (d && d.value) x.confirmed_at = new Date(d.value).toISOString(); window.open(waUrl(x), "_blank"); },
    override: function (n) { ov[n] = Date.now() + 15 * 60e3; try { rmX(); } catch (e) {} say("Table " + n + " released for 15 minutes (owner override)"); },
    open: function () { if (!modal || !document.body.contains(modal)) { modal = rmModal("", "wide"); } tab = pend().length ? "pending" : "confirmed"; paintModal(); load(); },
    tab: function (t) { tab = t; paintModal(); },
    br: function (v) { localStorage.rsv_br = v; paintModal(); },
    act: function (id, a) {
      var r = R.find(function (x) { return x.id == id; }), c = $(".rsvc[data-id=\"" + id + "\"]"); if (!r) return;
      var tbl = c && $(".rt", c) ? $(".rt", c).value : r.table_name, when = c && $(".rd", c) ? $(".rd", c).value : "";
      var iso = when ? new Date(when).toISOString() : (r.confirmed_at || r.requested_at), body;
      var wtab = null;
      if (a === "confirm") {
        if (!tbl) return say("Choose a table first");
        var k = clash(r, tbl, iso); if (k) return say("Table " + tbl + " is already booked at " + tm(k.confirmed_at) + " for " + k.name);
        body = { status: "confirmed", table_name: tbl, confirmed_at: iso };
        try { wtab = window.open("about:blank", "_blank"); } catch (e) {}
      } else if (a === "decline") body = { status: "declined" };
      else if (a === "cancel") body = { status: "cancelled" };
      else if (a === "noshow") body = { status: "noshow" };
      else if (a === "seat") {
        var t = S.tables.find(function (x) { return x.name == (tbl || r.table_name); });
        if (!t) return say("Assign a table first");
        if (t.st !== "free") return say("Table " + t.name + " is still occupied. Clear it first.");
        t.st = "busy"; t.since = Date.now(); try { save(); } catch (e) {} try { draw(); } catch (e) {}
        body = { status: "seated", table_name: t.name };
      }
      patch(id, body).then(function (x) {
        delete sel[id]; delete tsel[id];
        if (a === "confirm") { var rr = R.find(function (z) { return z.id == id; }); waOpen(rr, wtab); }
        say({ confirm: "✅ Reservation saved. The customer's page updates automatically.", decline: "Declined", cancel: "Cancelled", noshow: "Marked no-show", seat: "🪑 Seated. Table is now busy." }[a]); try { log("Reservation " + a + ": " + r.name + (tbl ? " · table " + tbl : ""), "tables"); } catch (e) {} }).catch(function () { if (wtab) try { wtab.close(); } catch (e) {} say("⚠ Could not save. Check the connection."); });
    }
  };

  /* ---------- start-of-day checklist ---------- */
  var dcShown = false;
  function dayStart() {
    if (dcShown || typeof U === "undefined" || !U || typeof S === "undefined") return;
    var d = dk(new Date()); if (S.dayCheck === d) return; dcShown = true; S.dayCheck = d; try { save(); } catch (e) {}
    setTimeout(function () { RSV.checklist(true); }, 1800);
  }
  function row(ic, t, body, btn) { return '<div class="rsvc ' + (btn ? "p" : "c") + '"><h4>' + ic + " " + t + '</h4><div class="m">' + body + "</div>" + (btn ? '<div class="ctl">' + btn + "</div>" : "") + "</div>"; }
  function checklist(auto) {
    var out = [], pend0 = pend(), today = conf().filter(function (x) { return new Date(x.confirmed_at).toDateString() === new Date().toDateString(); });
    var R2 = []; try { R2 = lmRows(); } catch (e) {}
    var fm = function (s, q) { try { return lmF(s, q); } catch (e) { return q + " " + (s.unit || ""); } };
    var gone = R2.filter(function (r) { return r.st === 0; }), low = R2.filter(function (r) { return r.st === 1; });
    var buy = R2.filter(function (r) { return r.n > 0; });
    var paused = (S.menu || []).filter(function (m) { return m.so; });
    /* 1. reservations */
    if (pend0.length) out.push(row("🔔", "Reservation requests waiting (" + pend0.length + ")", pend0.slice(0, 8).map(function (x) { return esc(x.name) + " · " + x.party + " guests · " + dt(x.requested_at) + " · " + esc(x.phone); }).join("<br>"), "<button class=\"p\" onclick=\"rmX();RSV.open()\">Call and confirm</button>"));
    if (today.length) out.push(row("📅", "Booked for today (" + today.length + ")", today.sort(function (a, b) { return new Date(a.confirmed_at) - new Date(b.confirmed_at); }).map(function (x) { return tm(x.confirmed_at) + " · " + esc(x.name) + " · " + x.party + " guests · Table " + esc(x.table_name); }).join("<br>"), ""));
    /* 2. stock */
    if (gone.length || low.length) out.push(row("📦", "Stock: " + (gone.length ? gone.length + " finished" : "") + (gone.length && low.length ? ", " : "") + (low.length ? low.length + " low" : ""),
      gone.slice(0, 8).map(function (r) { return "<b style=\"color:#c0392b\">OUT</b> " + esc(r.s.name); }).concat(low.slice(0, 8).map(function (r) { return "<b style=\"color:#e67e22\">LOW</b> " + esc(r.s.name) + ": " + fm(r.s, r.s.qty) + " left"; })).join("<br>") +
      (paused.length ? "<br><br>⏸ " + paused.length + " dish" + (paused.length > 1 ? "es" : "") + " paused until restocked" : ""),
      "<button class=\"p\" onclick=\"rmX();pg='stock';draw()\">Open stock</button>"));
    /* 3. restock */
    if (buy.length) out.push(row("🛒", "Items to restock (" + buy.length + ")", buy.slice(0, 12).map(function (r) { return esc(r.s.name) + ": buy <b>" + r.n + " " + esc(lmPk(r.s)) + "</b>" + (r.st === 2 ? " <small>(will run out soon)</small>" : ""); }).join("<br>") + (buy.length > 12 ? "<br>…and " + (buy.length - 12) + " more" : ""),
      "<button class=\"p\" onclick=\"rmX();lmPO()\">What to order today</button><button onclick=\"rmX();pg='sup';draw()\">Open Restock</button>"));
    if (!out.length) { say(auto ? "☀ Good morning! No reservations, stock or restock jobs today" : "✅ Nothing needs attention right now"); return; }
    rmModal("<h3>☀ Before you open</h3><p class=\"hint\">" + new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) + "</p>" + out.join("") + "<div class=\"col\"><button class=\"p\" onclick=\"rmX()\">Got it, start the day</button></div>", "wide");
  }
  /* ---------- wiring into the app ---------- */
  var oP = P.pos; P.pos = function () { return banner() + oP.apply(this, arguments); };
  var oD = window.draw; window.draw = function () {
    try { if (lastPick) { var gt = S.tables.find(function (x) { return x.id == lastPick; }); if (!gt || (typeof f !== "undefined" && String(f.tb) !== String(gt.name))) ghost(); } } catch (e) {}
    var r = oD.apply(this, arguments);
    try { if (lastPick) { var g2 = S.tables.find(function (x) { return x.id == lastPick; }); if (!g2 || (typeof f !== "undefined" && String(f.tb) !== String(g2.name))) { ghost(); oD.apply(this, arguments); } } } catch (e) {}
    try { fab(); decorate(); dayStart(); } catch (e) {} return r; };
  load(); setInterval(load, 6000); setInterval(function () { decorate(); clearWatch(); fab(); }, 15000);
})();
