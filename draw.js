(function () {
  // ---------- single values from "kpi" ----------
  const one = (name, field, fmt, cls) => dash.draw(name, (el) => {
    const d = SP.get(el, "kpi"); if (!d) return;
    const r = d[0]; if (!r) { el.textContent = "—"; return; }
    el.textContent = fmt(r[field]);
    if (cls) { el.classList.remove("bad", "good", "warn"); const c = cls(r[field]); if (c) el.classList.add(c); }
  });
  const badIfPos = (v) => (v > 0 ? "bad" : "good");
  one("week", "week", SP.dLong);
  one("ovrabs", "overrun_pct", (v) => SP.pct(Math.abs(v)));
  one("topveh", "top_vehicle", (v) => v);
  one("sitestotal", "sites_total", SP.f0);
  one("behindlede", "sites_behind", SP.f0);
  one("matlede", "mat_dev_pct", (v) => SP.pct(Math.abs(v)));
  one("mattoplede", "mat_top_site", (v) => v);
  one("tactivelede", "tenders_active", SP.f0);
  one("tsumlede", "tenders_active_k", SP.mbyn);
  one("ovrl", "overrun_l", (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + SP.num(Math.abs(v)) + " л", badIfPos);
  one("ovrpct", "overrun_pct", SP.spct);
  one("ovrprev", "prev_overrun_pct", SP.spct);
  one("checkn", "check_count", SP.f0, badIfPos);
  one("flagsn", "flags_count", SP.f0, badIfPos);
  one("crewpct", "crew_pct", SP.pct, (v) => (v < 95 ? "warn" : "good"));
  one("behindn", "sites_behind", SP.f0, badIfPos);
  one("matdev", "mat_dev_byn", (v) => SP.sbyn(v), badIfPos);
  one("matdevpct", "mat_dev_pct", SP.spct);
  one("tactive", "tenders_active", SP.f0);
  one("tactivek", "tenders_active_k", SP.mbyn);
  one("winrate", "win_rate", SP.pct, (v) => (v >= 40 ? "good" : "warn"));
  one("twon", "tenders_won", SP.f0);
  one("tclosed", "tenders_closed", SP.f0);
  one("nextdl", "next_deadline", (v) => (v ? SP.dLong(v) : "—"), (v) => (v && SP.daysLeft(v) <= 3 ? "bad" : ""));
  one("nexttender", "next_tender", (v) => v);
  one("crewlede", "crew_pct", SP.pct);

  dash.draw("ovrword", (el) => {
    const r = dash.data("kpi");
    el.textContent = r.status === "ok" && r.data[0] ? (r.data[0].overrun_pct >= 0 ? "больше" : "меньше") : "";
  });
  dash.draw("nextdays", (el) => {
    const r = dash.data("kpi");
    const v = r.status === "ok" && r.data[0] ? r.data[0].next_deadline : "";
    if (!v) { el.textContent = ""; return; }
    const n = SP.daysLeft(v);
    el.textContent = n < 0 ? "срок прошёл" : n === 0 ? "сегодня" : "через " + n + " дн.";
  });

  // ---------- tender stages ----------
  dash.draw("stagecount", (el) => {
    const d = SP.get(el, "tender_stages"); if (!d) return;
    const r = d.find((x) => x.status === el.dataset.stage);
    el.textContent = r ? SP.f0(r.count) : "0";
  });
  dash.draw("stagesum", (el) => {
    const d = SP.get(el, "tender_stages"); if (!d) return;
    const r = d.find((x) => x.status === el.dataset.stage);
    el.textContent = r && r.sum_k ? SP.mbyn(r.sum_k) : "—";
  });

  dash.onData(() => {
    document.querySelectorAll(".sp [data-sw]").forEach((s) => { s.style.background = SP.color(+s.dataset.sw); });
  });

  one("sitescrit", "sites_critical", SP.f0, badIfPos);
  one("worstsite", "worst_site", (v) => v);
  one("worstlag", "worst_lag", SP.spp, (v) => (v <= -10 ? "bad" : v <= -5 ? "warn" : ""));
  one("crewslow", "crews_low", SP.f0, badIfPos);
  one("safetyn", "safety_total", SP.f0, badIfPos);
  one("matcause", "mat_cause", (v) => v);

  // ---------- sidebar: topic switches the page ----------
  const pages = () => document.querySelectorAll(".sp .page");
  const show = (id) => {
    let found = false;
    pages().forEach((p) => { if (p.id === id) found = true; });
    if (!found) return;
    pages().forEach((p) => { p.hidden = p.id !== id; });
    document.querySelectorAll(".sp .topic").forEach((t) => {
      const on = t.dataset.topic === id;
      t.classList.toggle("active", on);
      if (on) t.open = true;
    });
    const names = new Set();
    document.querySelectorAll(".sp .page#" + id + " [data-draw]").forEach((el) => names.add(el.dataset.draw));
    names.forEach((n) => dash.draw(n));
    dash.setLink(id);
  };
  document.querySelectorAll(".sp .topic > summary").forEach((s) => {
    s.addEventListener("click", (e) => {
      const t = s.parentElement;
      if (!t.classList.contains("active")) { e.preventDefault(); show(t.dataset.topic); const m = document.querySelector(".sp .main"); if (m && m.scrollIntoView && window.matchMedia("(max-width: 860px)").matches) m.scrollIntoView({block: "start"}); }
    });
  });
  document.querySelectorAll(".sp [data-go]").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); show(a.dataset.go); });
  });
  const start = (location.hash || "").replace("#", "");
  if (start) show(start);
  let printState = null;
  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = []; pages().forEach((p) => { printState.push(p.hidden); p.hidden = false; });
  });
  window.addEventListener("afterprint", () => {
    if (!printState) return;
    const st = printState; printState = null; pages().forEach((p, i) => { p.hidden = st[i]; });
  });
})();

// ---------- tenders table ----------
dash.draw("tenderrows", (tb) => {
  const d = SP.get(tb, "tender_rows", true); if (!d) return;
  const cls = {"Найден": "b-info", "Считаем": "b-info", "Готовим документы": "b-warn", "Подано": "b-acc", "Выиграно": "b-ok", "Проиграно": "b-bad"};
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.id);
    if (!r.active) tr.className = "dim";
    const t = SP.cell(tr, r.name, "strong"); SP.sub(t, r.customer + " · " + r.district + " р-н");
    const p = SP.cell(tr, ""); const chip = document.createElement("span"); chip.className = "chip"; chip.textContent = r.platform; p.appendChild(chip); SP.sub(p, r.proc_type);
    const dl = SP.cell(tr, SP.dShort(r.deadline));
    if (r.active) { const n = SP.daysLeft(r.deadline); const s = SP.sub(dl, n < 0 ? "срок прошёл" : n === 0 ? "сегодня" : "через " + n + " дн."); if (n <= 3) s.classList.add("bad"); }
    SP.cell(tr, SP.f0(r.start_price_k), "n");
    SP.cell(tr, r.our_bid_k ? SP.f0(r.our_bid_k) : "—", "n");
    SP.cell(tr, r.margin_pct == null ? "—" : SP.pct(r.margin_pct), "n " + (r.margin_pct != null && r.margin_pct < 8 ? "warn" : ""));
    const dc = SP.cell(tr, SP.pct(r.docs_pct)); SP.bar(dc, r.docs_pct, r.docs_pct >= 100 ? "var(--color-ok)" : SP.color(0));
    SP.badge(tr, r.status, cls[r.status] || "b-info");
    SP.cell(tr, r.owner);
    return tr;
  }));
});

// ---------- materials ----------
dash.draw("costrows", (tb) => {
  const d = SP.get(tb, "site_costs", true); if (!d) return;
  if (!SP.site && d[0]) SP.site = d[0].site;
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.site);
    tr.className = "pick" + (r.site === SP.site ? " sel" : "");
    tr.tabIndex = 0;
    const go = () => { SP.site = r.site; ["costrows", "sitepick", "matbars", "matrows", "matsite", "matsitedev"].forEach((n) => dash.draw(n)); };
    tr.onclick = go; tr.onkeydown = (e) => { if (e.key === "Enter") go(); };
    SP.cell(tr, r.site, "strong");
    SP.cell(tr, SP.f0(r.cost_plan), "n"); SP.cell(tr, SP.f0(r.cost_fact), "n");
    SP.cell(tr, SP.sbyn(r.dev_byn), "n " + (r.dev_pct > 10 ? "bad" : r.dev_pct > 5 ? "warn" : ""));
    SP.cell(tr, SP.spct(r.dev_pct), "n " + (r.dev_pct > 10 ? "bad" : r.dev_pct > 5 ? "warn" : ""));
    return tr;
  }));
});

dash.draw("sitepick", (sel) => {
  const g = dash.data("site_costs");
  const rows = g.status === "ok" ? g.data : [];
  if (!SP.site && rows[0]) SP.site = rows[0].site;
  sel.replaceChildren(...rows.map((r) => new Option(r.site, r.site)));
  sel.value = SP.site || "";
  sel.onchange = () => { SP.site = sel.value; ["costrows", "matbars", "matrows", "matsite", "matsitedev"].forEach((n) => dash.draw(n)); };
});

dash.draw("matsite", (el) => {
  const d = SP.get(el, "site_costs"); if (!d) return;
  const r = d.find((x) => x.site === SP.site) || d[0];
  el.textContent = r ? r.site : "—";
  if (r) el.dataset.where = "site=" + encodeURIComponent(r.site);
});
dash.draw("matsitedev", (el) => {
  const d = SP.get(el, "site_costs"); if (!d) return;
  const r = d.find((x) => x.site === SP.site) || d[0];
  el.textContent = r ? SP.sbyn(r.dev_byn) : "—";
  if (r) el.dataset.where = "site=" + encodeURIComponent(r.site);
  el.classList.toggle("bad", !!r && r.dev_byn > 0);
});

dash.draw("matbars", (el) => {
  const all = SP.get(el, "mat_rows"); if (!all) return;
  const d = all.filter((r) => r.site === SP.site).sort((a, b) => b.dev_byn - a.dev_byn);
  el.replaceChildren();
  if (!d.length) { const p = document.createElement("p"); p.className = "note"; p.textContent = "Нет материалов по объекту"; el.appendChild(p); return; }
  const W = el.clientWidth || 600, rowH = 34, m = {t: 6, r: 70, b: 26, l: 0};
  const svg = d3.select(el).append("svg").attr("width", W).attr("role", "img")
    .attr("aria-label", "Отклонение стоимости материалов от сметы по выбранному объекту: из-за объёма и из-за цены");
  m.l = Math.min(SP.measure(svg, d.map((r) => r.material), "lbl") + 12, W * 0.45);
  const H = m.t + m.b + rowH * d.length; svg.attr("height", H);
  const lo = d3.min(d, (r) => Math.min(0, r.qty_effect, r.price_effect, r.qty_effect + r.price_effect));
  const hi = d3.max(d, (r) => Math.max(0, Math.max(0, r.qty_effect) + Math.max(0, r.price_effect)));
  const x = d3.scaleLinear().domain([lo, hi || 1]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(d.map((r) => r.material)).range([m.t, H - m.b]).padding(0.32);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l - m.r) / 80))).tickFormat((v) => d3.format("~s")(v).replace("k", " тыс.")).tickSizeOuter(0));
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t).attr("y2", H - m.b).style("stroke", "var(--cds-chart-axis)");
  const tip = SP.tip(el);
  const g = svg.append("g").selectAll("g").data(d).join("g");
  g.append("text").attr("class", "lbl").attr("x", m.l - 8).attr("y", (r) => y(r.material) + y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text((r) => r.material);
  const seg = (r) => {
    // stack positives to the right of 0, negatives to the left
    const parts = [["qty_effect", 0], ["price_effect", 1]].map(([k, i]) => ({k, i, v: r[k]}));
    let pos = 0, neg = 0;
    return parts.map((p) => { const a = p.v >= 0 ? pos : neg; const b = a + p.v; if (p.v >= 0) pos = b; else neg = b; return {...p, a, b, r}; });
  };
  g.selectAll("rect").data(seg).join("rect")
    .attr("x", (s) => x(Math.min(s.a, s.b))).attr("width", (s) => Math.abs(x(s.b) - x(s.a)))
    .attr("y", (s) => y(s.r.material)).attr("height", y.bandwidth()).attr("rx", 2)
    .style("fill", (s) => SP.color(s.i === 0 ? 2 : 1))
    .on("mousemove", (ev, s) => tip.show(ev, [s.r.material + ", " + s.r.unit,
      "Объём: " + SP.num(s.r.qty_fact) + " против " + SP.num(s.r.qty_plan) + " по смете (" + SP.spct(s.r.qty_dev_pct) + ") → " + SP.sbyn(s.r.qty_effect),
      "Цена: " + SP.num(s.r.price_fact) + " против " + SP.num(s.r.price_plan) + " BYN (" + SP.spct(s.r.price_dev_pct) + ") → " + SP.sbyn(s.r.price_effect)]))
    .on("mouseleave", () => tip.hide());
  g.append("text").attr("class", "val").attr("x", (r) => x(Math.max(0, r.qty_effect) + Math.max(0, r.price_effect)) + 4)
    .attr("y", (r) => y(r.material) + y.bandwidth() / 2).attr("dy", "0.35em").text((r) => SP.sbyn(r.dev_byn).replace(" BYN", ""));
});

dash.draw("matrows", (tb) => {
  const all = SP.get(tb, "mat_rows", true); if (!all) return;
  const d = all.filter((r) => r.site === SP.site).sort((a, b) => b.dev_byn - a.dev_byn);
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.site) + "," + encodeURIComponent(r.material);
    const c = SP.cell(tr, r.material, "strong"); SP.sub(c, r.unit);
    SP.cell(tr, SP.num(r.qty_plan), "n"); SP.cell(tr, SP.num(r.qty_fact), "n");
    SP.cell(tr, SP.spct(r.qty_dev_pct), "n " + (r.qty_dev_pct > 5 ? "bad" : ""));
    SP.cell(tr, SP.num(r.price_plan), "n"); SP.cell(tr, SP.num(r.price_fact), "n");
    SP.cell(tr, SP.spct(r.price_dev_pct), "n " + (r.price_dev_pct > 5 ? "warn" : ""));
    SP.cell(tr, SP.sbyn(r.dev_byn), "n " + (r.dev_byn > 0 ? "bad" : "good"));
    return tr;
  }));
});

// ---------- fuel ----------
dash.draw("vehbars", (el) => {
  const d = SP.get(el, "fleet_last"); if (!d) return;
  el.replaceChildren();
  if (!d.length) return;
  const W = el.clientWidth || 600, rowH = 30, m = {t: 18, r: 58, b: 26, l: 0};
  const svg = d3.select(el).append("svg").attr("width", W).attr("role", "img")
    .attr("aria-label", "Перерасход топлива к норме по пробегу по каждой машине за последнюю неделю");
  const lab = (r) => r.plate + " · " + r.driver;
  m.l = Math.min(SP.measure(svg, d.map(lab), "lbl") + 12, W * 0.48);
  const H = m.t + m.b + rowH * d.length; svg.attr("height", H);
  const ext = d3.extent(d, (r) => r.over_norm_pct);
  const x = d3.scaleLinear().domain([Math.min(0, ext[0]), Math.max(20, ext[1])]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(d.map((r) => r.plate)).range([m.t, H - m.b]).padding(0.3);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l - m.r) / 70))).tickFormat((v) => v + " %").tickSizeOuter(0));
  svg.append("line").attr("x1", x(15)).attr("x2", x(15)).attr("y1", m.t - 4).attr("y2", H - m.b).style("stroke", "var(--cds-chart-reference)").attr("stroke-dasharray", "4 3");
  svg.append("text").attr("class", "val").attr("x", x(15)).attr("y", m.t - 7).attr("text-anchor", "middle").text("порог 15 %");
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t).attr("y2", H - m.b).style("stroke", "var(--cds-chart-axis)");
  const tip = SP.tip(el);
  const g = svg.append("g").selectAll("g").data(d).join("g");
  g.append("text").attr("class", "lbl").attr("x", m.l - 8).attr("y", (r) => y(r.plate) + y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(lab);
  g.append("rect").attr("x", (r) => Math.min(x(0), x(r.over_norm_pct))).attr("y", (r) => y(r.plate))
    .attr("width", (r) => Math.abs(x(r.over_norm_pct) - x(0))).attr("height", y.bandwidth()).attr("rx", 2)
    .style("fill", (r) => (r.over_norm_pct > 15 ? "var(--cds-chart-status-critical)" : SP.color(0)))
    .on("mousemove", (ev, r) => tip.show(ev, [r.plate + " · " + r.model, r.driver, "Факт " + SP.num(r.fact_l) + " л при норме " + SP.num(r.norm_l) + " л", "К норме " + SP.spct(r.over_norm_pct) + " · " + r.verdict]))
    .on("mouseleave", () => tip.hide());
  g.append("text").attr("class", "val").attr("x", (r) => (r.over_norm_pct >= 0 ? x(r.over_norm_pct) + 4 : x(0) + 4))
    .attr("y", (r) => y(r.plate) + y.bandwidth() / 2).attr("dy", "0.35em").text((r) => SP.spct(r.over_norm_pct));
});

dash.draw("weeks", (el) => {
  const d = SP.get(el, "fleet_weeks"); if (!d) return;
  el.replaceChildren();
  if (!d.length) return;
  const W = el.clientWidth || 600, H = 240, m = {t: 10, r: 14, b: 26, l: 0};
  const svg = d3.select(el).append("svg").attr("width", W).attr("height", H).attr("role", "img")
    .attr("aria-label", "Факт по топливным картам, норма по пробегу и лимит по всему автопарку по неделям, в литрах");
  const max = d3.max(d, (r) => Math.max(r.fact_l, r.norm_l, r.limit_l));
  const y = d3.scaleLinear().domain([0, max]).nice().range([H - m.b, m.t]);
  const ticks = y.ticks(5);
  m.l = SP.measure(svg, ticks.map(SP.f0)) + 10;
  const x = d3.scalePoint().domain(d.map((r) => r.week)).range([m.l + 10, W - m.r - 10]);
  svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(SP.f0).tickSize(-(W - m.l - m.r)))
    .call((g) => { g.attr("class", "axis"); g.select(".domain").remove(); g.selectAll(".tick line").style("stroke", "var(--cds-chart-grid)"); });
  const every = Math.ceil(d.length / Math.max(2, Math.floor((W - m.l) / 64)));
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues(d.map((r) => r.week).filter((_, i) => i % every === 0)).tickFormat(SP.dShort).tickSizeOuter(0));
  const line = (k) => d3.line().x((r) => x(r.week)).y((r) => y(r[k]));
  svg.append("path").datum(d).attr("d", line("limit_l")).style("fill", "none").style("stroke", "var(--cds-chart-reference)").attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  [["norm_l", 1], ["fact_l", 0]].forEach(([k, i]) => {
    svg.append("path").datum(d).attr("d", line(k)).style("fill", "none").style("stroke", SP.color(i)).attr("stroke-width", 2.5);
    svg.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.week)).attr("cy", (r) => y(r[k])).attr("r", 3.5).style("fill", SP.color(i));
  });
  const tip = SP.tip(el);
  const step = d.length > 1 ? x(d[1].week) - x(d[0].week) : W;
  svg.append("g").selectAll("rect").data(d).join("rect")
    .attr("x", (r) => x(r.week) - step / 2).attr("width", step).attr("y", m.t).attr("height", H - m.t - m.b).style("fill", "transparent")
    .on("mousemove", (ev, r) => tip.show(ev, ["Неделя с " + SP.dLong(r.week), "Факт: " + SP.num(r.fact_l) + " л", "Норма: " + SP.num(r.norm_l) + " л", "Лимит: " + SP.num(r.limit_l) + " л"]))
    .on("mouseleave", () => tip.hide());
});

dash.draw("vehrows", (tb) => {
  const d = SP.get(tb, "fleet_last", true); if (!d) return;
  const cls = {"Проверить": "b-bad", "Наблюдать": "b-warn", "Лимит ниже нормы": "b-info", "В норме": "b-ok"};
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.plate);
    SP.cell(tr, r.plate, "strong"); SP.cell(tr, r.model); SP.cell(tr, r.driver);
    SP.cell(tr, SP.f0(r.km), "n"); SP.cell(tr, SP.num(r.norm_l), "n"); SP.cell(tr, SP.num(r.limit_l), "n"); SP.cell(tr, SP.num(r.fact_l), "n");
    SP.cell(tr, SP.spct(r.over_norm_pct), "n " + (r.over_norm_pct > 15 ? "bad" : r.over_norm_pct > 5 ? "warn" : ""));
    SP.badge(tr, r.verdict, cls[r.verdict] || "b-info");
    return tr;
  }));
});

dash.draw("flagrows", (tb) => {
  const d = SP.get(tb, "fuel_flags", true); if (!d) return;
  const rows = d.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  tb.replaceChildren(...rows.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.date);
    SP.cell(tr, SP.dShort(r.date)); SP.cell(tr, r.plate, "strong"); SP.cell(tr, r.driver); SP.cell(tr, r.station);
    SP.cell(tr, SP.f0(+r.liters), "n"); SP.cell(tr, +r.gps_gap_km > 0 ? SP.f0(+r.gps_gap_km) : "—", "n" + (+r.gps_gap_km > 0 ? " bad" : ""));
    SP.cell(tr, r.reason);
    return tr;
  }));
});

// ---------- crews & sites ----------
dash.draw("crewbars", (el) => {
  const d = SP.get(el, "crew_kpi"); if (!d) return;
  el.replaceChildren();
  if (!d.length) return;
  const W = el.clientWidth || 600, rowH = 30, m = {t: 18, r: 54, b: 26, l: 0};
  const svg = d3.select(el).append("svg").attr("width", W).attr("role", "img")
    .attr("aria-label", "Выполнение плана по нарядам по каждой бригаде за ноябрь, в процентах");
  m.l = Math.min(SP.measure(svg, d.map((r) => r.crew), "lbl") + 12, W * 0.5);
  const H = m.t + m.b + rowH * d.length; svg.attr("height", H);
  const x = d3.scaleLinear().domain([0, Math.max(110, d3.max(d, (r) => r.output_pct))]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(d.map((r) => r.crew)).range([m.t, H - m.b]).padding(0.3);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l - m.r) / 60))).tickFormat((v) => v + " %").tickSizeOuter(0));
  const tip = SP.tip(el);
  const g = svg.append("g").selectAll("g").data(d).join("g");
  g.append("text").attr("class", "lbl").attr("x", m.l - 8).attr("y", (r) => y(r.crew) + y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text((r) => r.crew);
  g.append("rect").attr("x", x(0)).attr("y", (r) => y(r.crew)).attr("width", (r) => x(r.output_pct) - x(0)).attr("height", y.bandwidth()).attr("rx", 2)
    .style("fill", (r) => (r.output_pct < 90 ? "var(--cds-chart-status-critical)" : SP.color(0)))
    .on("mousemove", (ev, r) => tip.show(ev, [r.crew, "Прораб " + r.foreman + " · " + r.site, "Сделано " + SP.f0(r.fact_nh) + " из " + SP.f0(r.plan_nh) + " нормо-часов", "Явка " + SP.pct(r.attendance_pct)]))
    .on("mouseleave", () => tip.hide());
  g.append("text").attr("class", "val").attr("x", (r) => x(r.output_pct) + 4).attr("y", (r) => y(r.crew) + y.bandwidth() / 2).attr("dy", "0.35em").text((r) => SP.pct(r.output_pct));
  svg.append("line").attr("x1", x(100)).attr("x2", x(100)).attr("y1", m.t - 4).attr("y2", H - m.b).style("stroke", "var(--cds-chart-reference)").attr("stroke-dasharray", "4 3");
  svg.append("text").attr("class", "val").attr("x", x(100)).attr("y", m.t - 7).attr("text-anchor", "middle").text("план 100 %");
});

dash.draw("crewrows", (tb) => {
  const d = SP.get(tb, "crew_kpi", true); if (!d) return;
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.crew);
    const c = SP.cell(tr, r.crew, "strong"); SP.sub(c, r.site);
    SP.cell(tr, r.foreman); SP.cell(tr, SP.f0(r.people), "n");
    SP.cell(tr, SP.pct(r.output_pct), "n " + (r.output_pct < 90 ? "bad" : ""));
    SP.cell(tr, SP.pct(r.attendance_pct), "n " + (r.attendance_pct < 85 ? "bad" : ""));
    SP.cell(tr, SP.f0(r.safety), "n " + (r.safety > 0 ? "bad" : ""));
    SP.cell(tr, SP.f0(r.rework), "n " + (r.rework > 1 ? "warn" : ""));
    return tr;
  }));
});

dash.draw("siterows", (tb) => {
  const d = SP.get(tb, "site_kpi", true); if (!d) return;
  const cls = {"Срыв графика": "b-bad", "Отставание": "b-warn", "По графику": "b-ok"};
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.site);
    const c = SP.cell(tr, r.site, "strong"); SP.sub(c, r.district + " р-н · " + r.foreman);
    const td = SP.cell(tr, SP.pct(r.fact_pct));
    SP.bar(td, r.fact_pct, r.lag_pp <= -10 ? "var(--cds-chart-status-critical)" : SP.color(0), r.plan_pct);
    SP.cell(tr, SP.pct(r.plan_pct), "n");
    SP.cell(tr, SP.spp(r.lag_pp), "n " + (r.lag_pp <= -10 ? "bad" : r.lag_pp <= -5 ? "warn" : ""));
    SP.cell(tr, SP.pct(r.spent_pct), "n");
    SP.cell(tr, SP.dFull(r.deadline));
    SP.badge(tr, r.status, cls[r.status] || "b-info");
    return tr;
  }));
});
