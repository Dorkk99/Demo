/* Small fixes: edit / delete for Waste and Restock entries (stock and expenses are corrected automatically). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function ids() { ["waste", "rs"].forEach(function (k) { (S[k] || []).forEach(function (x) { if (!x.id) x.id = uid(); }); }); }

  /* ---------- show older entries: Waste and Restock showed only the latest 60, Expenses 100 ---------- */
  var LIM = { was: 60, rs: 60, exp: 100 }, STEP = { was: 60, rs: 60, exp: 100 };
  window.xtMore = function (k, all) { LIM[k] = all ? 100000 : LIM[k] + STEP[k]; draw(); };
  function moreBar(k, total) {
    if (total <= STEP[k]) return "";
    var shown = Math.min(LIM[k], total);
    return '<p class="hint" style="text-align:center;margin:10px 0 0">Showing ' + shown + " of " + total + " entries</p>" +
      (shown < total ? '<div style="text-align:center;margin-top:8px"><button onclick="xtMore(\'' + k + '\')">Show ' + Math.min(STEP[k], total - shown) + ' more</button> <button onclick="xtMore(\'' + k + '\',1)">Show all</button></div>' : "");
  }
  /* keep the page's own header and cards, swap in the full table rows */
  function swapTable(html, rowsHtml, addTh, k, total) {
    var i = html.indexOf("<table>"), j = html.indexOf("</table>", i); if (i < 0 || j < 0) return html;
    var tb = html.slice(i, j), h = tb.indexOf("</tr>") + 5, head = tb.slice(0, h);
    if (addTh) head = head.replace(/<\/tr>$/, "<th></th></tr>");
    return html.slice(0, i) + head + rowsHtml + html.slice(j);
  }
  function btns(kind, id) { return '<td style="white-space:nowrap"><button class="s" onclick="' + kind + "Edit('" + id + "')\">Edit</button> <button class=\"s d\" onclick=\"" + kind + "Del('" + id + "')\">Delete</button></td>"; }
  function withMore(html, k, total) { var j = html.indexOf("</table>"); return j < 0 ? html : html.replace("</table>", "</table>" + moreBar(k, total)); }

  var _w = P.was;
  P.was = function () {
    ids(); var html = _w.apply(this, arguments), list = [].concat(S.waste).reverse();
    var rows = list.slice(0, LIM.was).map(function (w) {
      var s = S.stock.find(function (x) { return x.name == w.item; }) || { unit: w.unit || "pcs" };
      return "<tr><td>" + dk(w.t) + "</td><td>" + esc(w.item) + '</td><td class="r">' + lmF(s, w.qty) + "</td><td>" + esc(w.r) + '</td><td class="r">' + (w.cost ? rs(w.cost) : "-") + "</td>" + btns("wst", w.id) + "</tr>";
    }).join("") || '<tr><td colspan="6" class="hint">Nothing logged yet.</td></tr>';
    return withMore(swapTable(html, rows, true), "was", list.length);
  };
  var _r = P.sup;
  P.sup = function () {
    ids(); var html = _r.apply(this, arguments), list = [].concat(S.rs).reverse();
    var rows = list.slice(0, LIM.rs).map(function (r) {
      var s = S.stock.find(function (x) { return x.name == r.item; }) || { unit: r.unit || "pcs" }, f = s.unit == "pcs" ? 1 : 1000, lb = s.unit == "g" ? "kg" : s.unit == "ml" ? "L" : "pc";
      return "<tr><td>" + dk(r.t) + "</td><td>" + esc(r.item) + '</td><td class="r">' + lmF(s, r.qty) + '</td><td class="r">' + (r.cost ? rs(r.cost) : "-") + '</td><td class="r">' + (r.cost && r.qty ? rs(Math.round(r.cost / (r.qty / f))) + " / " + lb : "-") + "</td><td>" + esc(r.sup || "-") + "</td>" + btns("rst", r.id) + "</tr>";
    }).join("") || '<tr><td colspan="7" class="hint">No restocks yet. Tap ＋ Restock when a delivery arrives.</td></tr>';
    return withMore(swapTable(html, rows, true), "rs", list.length);
  };
  var stockOf = function (name) { return S.stock.find(function (x) { return x.name == name; }); };
  var fmt = function (s, w) { try { return lmF(s || { unit: w.unit || "pcs" }, w.qty); } catch (e) { return w.qty; } };

  /* ---------- waste ---------- */
  window.wstEdit = function (id) {
    var w = S.waste.find(function (x) { return x.id == id; }); if (!w) return;
    var s = stockOf(w.item); if (!s) return toast("That ingredient is no longer in Stock, so this entry can't be edited");
    var b = lmBest(s, w.qty);
    dlg("Edit waste: " + w.item, [
      { n: "q", l: "How much was wasted?", t: "number", v: +(+b[0]).toFixed(2) }, { n: "u", l: "Unit", v: b[1], list: lmOpts(s) },
      { n: "r", l: "Reason", v: w.r, list: ["Dropped", "Expired", "Spoiled", "Staff meal", "Other"] },
      { n: "c", l: "Money lost (Rs.). Empty = use the stock price", t: "number", v: w.cost || "" }
    ], "Save changes", function (v) {
      var q = lmTo(s, v.q, v.u); if (!(q > 0)) return "Enter an amount above 0";
      var d = q - w.qty; if (s.qty - d < 0) return "That is more than is in stock";
      s.qty = +(s.qty - d).toFixed(2); w.qty = q; w.r = v.r || w.r; w.cost = v.c !== "" ? +v.c : lmCostOf(s, q); w.edited = Date.now();
      log("Waste edited: " + lmF(s, q) + " " + s.name + " (" + w.r + ")"); save(); draw(); toast("Waste entry updated");
    }, "Stock goes up or down by the difference.");
  };
  window.wstDel = function (id) {
    var w = S.waste.find(function (x) { return x.id == id; }); if (!w) return; var s = stockOf(w.item);
    rmModal("<h3>Delete this waste entry?</h3><p><b>" + esc(fmt(s, w)) + " " + esc(w.item) + "</b> (" + esc(w.r) + ") on " + dk(w.t) + "</p><p class=\"hint\">If you logged it by mistake, put the food back in stock. If it really was thrown away, delete the record only.</p><div class=\"col\"><button class=\"p\" onclick=\"wstDelGo('" + id + "',1)\">Delete and put it back in stock</button><button onclick=\"wstDelGo('" + id + "',0)\">Delete the record only</button><button onclick=\"rmX()\">Cancel</button></div>");
  };
  window.wstDelGo = function (id, back) {
    try { rmX(); } catch (e) {}
    var i = S.waste.findIndex(function (x) { return x.id == id; }); if (i < 0) return; var w = S.waste[i], s = stockOf(w.item), added = 0;
    S.waste.splice(i, 1); if (back && s) { s.qty = +(s.qty + w.qty).toFixed(2); added = w.qty; }
    log("Waste deleted: " + fmt(s, w) + " " + w.item + (added ? " (put back in stock)" : "")); save(); draw();
    toast("Waste entry deleted", function () { S.waste.splice(Math.min(i, S.waste.length), 0, w); if (added && s) s.qty = Math.max(0, +(s.qty - added).toFixed(2)); save(); draw(); });
  };

  /* ---------- restock ---------- */
  function expOf(r) {
    return S.exp.find(function (e) { return e.src === "stock" && e.a === r.cost && /^Restock:/.test(e.n) && Math.abs(e.t - r.t) < 60000; }) ||
      S.exp.find(function (e) { return e.src === "stock" && e.a === r.cost && /^Restock:/.test(e.n) && dk(e.t) === dk(r.t); });
  }
  window.rstEdit = function (id) {
    var r = S.rs.find(function (x) { return x.id == id; }); if (!r) return;
    var s = stockOf(r.item); if (!s) return toast("That ingredient is no longer in Stock, so this entry can't be edited");
    var b = lmBest(s, r.qty);
    dlg("Edit restock: " + r.item, [
      { n: "q", l: "How much did you buy?", t: "number", v: +(+b[0]).toFixed(2) }, { n: "u", l: "Unit", v: b[1], list: lmOpts(s) },
      { n: "c", l: "Total paid (Rs.)", t: "number", v: r.cost || "" }, { n: "sp", l: "Supplier (optional)", v: r.sup || "" }
    ], "Save changes", function (v) {
      var q = lmTo(s, v.q, v.u); if (!(q > 0)) return "Enter an amount above 0";
      var c = +v.c || 0, d = q - r.qty, e = expOf(r);
      s.qty = Math.max(0, +(s.qty + d).toFixed(2)); r.qty = q; r.cost = c; r.sup = (v.sp || "").trim();
      var nm = "Restock: " + lmF(s, q) + " " + s.name + (r.sup ? " (" + r.sup + ")" : "");
      if (e) { if (c) { e.a = c; e.n = nm; } else S.exp.splice(S.exp.indexOf(e), 1); }
      else if (c) rmPostExp({ n: nm, a: c, cat: "Ingredients & stock", src: "stock", cash: false });
      log("Restock edited: " + lmF(s, q) + " " + s.name + (c ? " for " + rs(c) : "")); save(); draw(); toast("Restock updated");
    }, "Stock and the Expenses entry change to match.");
  };
  window.rstDel = function (id) {
    var r = S.rs.find(function (x) { return x.id == id; }); if (!r) return; var s = stockOf(r.item);
    rmModal("<h3>Delete this restock?</h3><p><b>" + esc(fmt(s, r)) + " " + esc(r.item) + "</b>" + (r.cost ? " · " + rs(r.cost) : "") + " on " + dk(r.t) + "</p><p class=\"hint\">Stock goes down by this amount" + (r.cost ? " and the " + rs(r.cost) + " expense is removed" : "") + ". Use this when you recorded a delivery by mistake.</p><div class=\"col\"><button class=\"p\" onclick=\"rstDelGo('" + id + "')\">Yes, delete it</button><button onclick=\"rmX()\">Cancel</button></div>");
  };
  window.rstDelGo = function (id) {
    try { rmX(); } catch (e) {}
    var i = S.rs.findIndex(function (x) { return x.id == id; }); if (i < 0) return; var r = S.rs[i], s = stockOf(r.item), e = expOf(r), ei = e ? S.exp.indexOf(e) : -1, was = s ? s.qty : 0;
    S.rs.splice(i, 1); if (s) s.qty = Math.max(0, +(s.qty - r.qty).toFixed(2)); if (e) S.exp.splice(ei, 1);
    log("Restock deleted: " + fmt(s, r) + " " + r.item); save(); draw();
    toast("Restock deleted", function () { S.rs.splice(Math.min(i, S.rs.length), 0, r); if (s) s.qty = was; if (e) S.exp.splice(Math.min(ei, S.exp.length), 0, e); save(); draw(); });
  };

  /* ---------- expenses: edit (and show older entries) ---------- */
  var _e = P.exp;
  P.exp = function () {
    var html = _e.apply(this, arguments), list = [].concat(S.exp).reverse();
    var rows = list.slice(0, LIM.exp).map(function (e) {
      return '<tr data-r="' + e.id + '"><td>' + dk(e.t) + "</td><td>" + esc(e.n) + "</td><td>" + esc(e.cat || "—") + "</td><td>" + rmPm(e) + '</td><td class="r">' + rs(e.a) + '</td><td style="white-space:nowrap"><button class="s" onclick="expEdit(\'' + e.id + '\')">Edit</button> <button class="s d" onclick="rmExpDel(\'' + e.id + '\')">Delete</button></td></tr>';
    }).join("") || '<tr><td colspan="6" class="hint">No expenses yet.</td></tr>';
    return withMore(swapTable(html, rows, false), "exp", list.length);
  };
  window.expEdit = function (id) {
    var e = S.exp.find(function (x) { return x.id == id; }); if (!e) return;
    if (e.src === "stock") return toast("This one came from Restock. Edit it on the Restock page so stock stays right");
    var mv = e.mid ? (S.cd.mv || []).find(function (m) { return m.id == e.mid; }) : null;
    dlg("Edit expense", [
      { n: "n", l: "What was it for?", v: e.n },
      { n: "a", l: "Amount (Rs.)", t: "number", v: e.a },
      { n: "c", l: "Category", v: e.cat || "Other", list: RMCAT },
      { n: "p", l: "Paid from", v: e.pm == "Cash" ? "Drawer cash" : "Bank / card", list: ["Drawer cash", "Bank / card"] }
    ], "Save changes", function (v) {
      var n = (v.n || "").trim(), a = +v.a, p = /cash|drawer/i.test(v.p) ? "Cash" : /bank|card/i.test(v.p) ? "Bank" : "";
      if (!n) return "Write what it was for"; if (!(a > 0)) return "Enter an amount above 0"; if (!p) return "Paid from: choose Drawer cash or Bank / card";
      var oldE = Object.assign({}, e), oldMv = mv ? Object.assign({}, mv) : null, newMvId = null;
      S.cd.mv = S.cd.mv || [];
      if (p == "Cash") {
        if (mv) { mv.a = -a; mv.r = n; }
        else { newMvId = uid(); S.cd.mv.push({ id: newMvId, t: e.t, a: -a, r: n, by: e.by || (U ? U.name : ""), k: "exp", eid: e.id }); e.mid = newMvId; }
      } else if (mv) { S.cd.mv = S.cd.mv.filter(function (m) { return m.id != mv.id; }); e.mid = null; }
      e.n = n; e.a = a; e.cat = (v.c || "").trim() || "Other"; e.pm = p; e.edited = Date.now();
      log("Expense edited: " + oldE.n + " " + rs(oldE.a) + " → " + n + " " + rs(a) + (p == "Cash" ? " (from drawer)" : " (bank/card)"), "expense");
      save(); draw();
      toast("Expense updated", function () {
        Object.keys(e).forEach(function (k) { if (!(k in oldE)) delete e[k]; }); Object.assign(e, oldE);
        if (newMvId) S.cd.mv = S.cd.mv.filter(function (m) { return m.id != newMvId; });
        if (oldMv) { var cur = S.cd.mv.find(function (m) { return m.id == oldMv.id; }); if (cur) Object.assign(cur, oldMv); else S.cd.mv.push(oldMv); }
        save(); draw();
      });
    }, "If it was paid from the drawer, the drawer record changes to match.");
  };

  /* ---------- orders: change the payment method (cash entered but they paid by card, etc.) ---------- */
  var _o = P.orders;
  P.orders = function () {
    var html = _o.apply(this, arguments);
    if (!U || U.role != "owner") return html;
    return html.replace(/<button class="s" onclick="prt\('(\w+)'\)"( title="Print")?>🖨<\/button>/g, function (m, i) {
      var o = S.orders.find(function (x) { return x.id == i; });
      return m + (o && !o.unpaid && o.status != "Cancelled" && o.status != "Refunded" ? ' <button class="s" onclick="payEdit(\'' + i + '\')" title="Change how it was paid">💳</button>' : "");
    });
  };
  window.payEdit = function (id) {
    var o = S.orders.find(function (x) { return x.id == id; }); if (!o) return;
    if (!U || U.role != "owner") return toast("Only the owner can change how an order was paid");
    if (o.unpaid) return toast("This order is not paid yet. Choose the payment when it is paid");
    var cur = o.pay == "Split" && o.sp ? "Split" : o.pay;
    dlg("Change payment · order #" + o.no, [
      { n: "p", l: "Paid by (Cash, Card, Online or Split)", v: cur, list: ["Cash", "Card", "Online", "Split"] },
      { n: "c", l: "Cash part (only for Split; the rest counts as Card)", t: "number", v: o.pay == "Split" && o.sp ? o.sp.Cash : "" }
    ], "Save", function (v) {
      var m = ["Cash", "Card", "Online", "Split"].find(function (x) { return x.toLowerCase() == String(v.p || "").trim().toLowerCase(); });
      if (!m) return "Choose Cash, Card, Online or Split";
      var c = 0; if (m == "Split") { c = +v.c; if (!(c >= 0) || v.c === "" || c > o.total) return "Enter the cash part, from 0 to " + rs(o.total); }
      var oldPay = o.pay, oldSp = o.sp ? Object.assign({}, o.sp) : null, hadLog = o.payLog;
      if (m == oldPay && (m != "Split" || (oldSp && oldSp.Cash == c))) return "That is already how it is recorded";
      o.pay = m; if (m == "Split") o.sp = { Cash: c, Card: o.total - c }; else delete o.sp;
      (o.payLog = o.payLog || []).push({ t: Date.now(), by: U.name, from: oldPay, to: m });
      log("Payment changed: order #" + o.no + " " + oldPay + " → " + m + (m == "Split" ? " (cash " + rs(c) + ", card " + rs(o.total - c) + ")" : ""), "order");
      save(); draw();
      toast("Payment changed to " + m, function () {
        o.pay = oldPay; if (oldSp) o.sp = oldSp; else delete o.sp; if (hadLog) o.payLog = hadLog; else delete o.payLog; save(); draw();
      });
    }, "Cash, card and online totals, the cash drawer and reports all follow this.");
  };

  /* ---------- day closed by mistake: reopen it ---------- */
  function trackClose(name) {
    var orig = window[name]; if (typeof orig !== "function") return;
    window[name] = function () {
      var before = S.orders.filter(function (o) { return NEXT[o.status]; }).map(function (o) { return [o.id, o.status]; }), n = (S.closed || []).length;
      var r = orig.apply(this, arguments);
      try {
        if (S.closed.length > n) {
          var ch = before.filter(function (b) { var o = S.orders.find(function (x) { return x.id == b[0]; }); return o && o.status !== b[1]; });
          if (ch.length) { S.closed[S.closed.length - 1].rev = ch; save(); }
        }
      } catch (x) {}
      return r;
    };
  }
  trackClose("fin2"); trackClose("fin");
  var _s = P.set;
  P.set = function () {
    var html = _s.apply(this, arguments), L = [].concat(S.closed || []).reverse().slice(0, 15);
    var rows = L.map(function (c) {
      var t = new Date(c.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return "<tr><td>" + esc(c.d) + "</td><td>" + t + "</td><td>" + (c.cc == null ? '<span class="hint">not counted</span>' : rs(c.cc) + (c.ec != null ? ' <small class="hint">expected ' + rs(c.ec) + "</small>" : "")) + '</td><td><button class="s d" onclick="dayReopen(' + c.at + ')">Reopen</button></td></tr>';
    }).join("");
    return html + '<div class="card sc" data-sec="closed"><h3>🔒 Days closed</h3><p class="hint">Closed a day by mistake? Press Reopen to remove the closing record. Sales, expenses and cash are not touched.</p><table><tr><th>Day</th><th>Closed at</th><th>Cash counted</th><th></th></tr>' + (rows || '<tr><td colspan="4" class="hint">No days closed yet.</td></tr>') + "</table></div>";
  };
  window.dayReopen = function (at) {
    var i = (S.closed || []).findIndex(function (c) { return c.at == at; }); if (i < 0) return; var c = S.closed[i], n = (c.rev || []).length;
    rmModal("<h3>Reopen " + esc(c.d) + "?</h3><p class=\"hint\">This removes the closing record." + (n ? " " + n + " order" + (n == 1 ? " that was" : "s that were") + " marked completed by the close go back to how they were." : "") + " The Audit log keeps a note that the day was closed and reopened.</p><div class=\"col\"><button class=\"p\" onclick=\"dayReopenGo(" + at + ')">Yes, reopen the day</button><button onclick="rmX()">Cancel</button></div>');
  };
  window.dayReopenGo = function (at) {
    try { rmX(); } catch (e) {}
    var i = (S.closed || []).findIndex(function (c) { return c.at == at; }); if (i < 0) return; var c = S.closed[i], back = [];
    S.closed.splice(i, 1);
    (c.rev || []).forEach(function (b) { var o = S.orders.find(function (x) { return x.id == b[0]; }); if (o && o.status == "Completed") { o.status = b[1]; back.push(b); } });
    log("Day reopened: " + c.d + " (closing record removed" + (back.length ? ", " + back.length + " order(s) restored" : "") + ")", "day");
    save(); draw();
    toast("Day reopened", function () {
      S.closed.splice(Math.min(i, S.closed.length), 0, c);
      back.forEach(function (b) { var o = S.orders.find(function (x) { return x.id == b[0]; }); if (o && o.status == b[1]) o.status = "Completed"; });
      save(); draw();
    });
  };
})();
