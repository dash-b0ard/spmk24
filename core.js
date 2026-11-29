(function () {
  const L = d3.formatLocale({decimal: ",", thousands: " ", grouping: [3], currency: ["", ""]});
  const M = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
  const Ms = ["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
  const f0 = L.format(",.0f");
  const num = (v) => L.format(",.1f")(v).replace(/,0$/, "");
  const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "");
  const day = (s) => new Date(s + "T00:00:00Z");
  window.SP = {
    f0, num,
    pct: (v) => num(v) + " %",
    spct: (v) => sign(v) + num(Math.abs(v)) + " %",
    spp: (v) => sign(v) + num(Math.abs(v)) + " п.п.",
    byn: (v) => f0(v) + " BYN",
    sbyn: (v) => sign(v) + f0(Math.abs(v)) + " BYN",
    kbyn: (v) => num(v) + " тыс.",
    mbyn: (v) => (Math.abs(v) >= 1000 ? num(Math.round(v / 100) / 10) + " млн" : f0(v) + " тыс.") + " BYN",
    dLong: (s) => { const t = day(s); return t.getUTCDate() + " " + M[t.getUTCMonth()]; },
    dShort: (s) => { const t = day(s); return t.getUTCDate() + " " + Ms[t.getUTCMonth()]; },
    dFull: (s) => { const t = day(s); return t.getUTCDate() + " " + Ms[t.getUTCMonth()] + " " + t.getUTCFullYear(); },
    daysLeft: (s) => { const n = new Date(); const today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((day(s) - today) / 864e5); },
    color: (i) => ["#2a78d6", "#eb6834", "#d1281e", "#1baf7a", "#b87d00"][i % 5],
    site: null,
    get(el, id, table) {
      const r = dash.data(id);
      if (r.status === "ok") { el.classList.remove("dash-skeleton"); return r.data || []; }
      if (r.status === "loading") {
        if (table) el.replaceChildren(); else { el.classList.add("dash-skeleton"); if (!el.classList.contains("chart")) el.textContent = "—"; }
        return null;
      }
      el.classList.remove("dash-skeleton");
      const msg = r.status === "error" ? "Не удалось загрузить данные" : "";
      if (table) {
        if (msg) { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 12; td.className = "err"; td.textContent = msg; tr.appendChild(td); el.replaceChildren(tr); }
        else el.replaceChildren();
      } else if (el.classList.contains("chart")) {
        const p = document.createElement("p"); p.className = "err"; p.textContent = msg; el.replaceChildren(p);
      } else el.textContent = "—";
      return null;
    },
    tip(el) {
      const t = document.createElement("div"); t.className = "tip"; t.hidden = true; el.appendChild(t);
      return {
        show(ev, lines) {
          t.replaceChildren(...lines.map((s, i) => { const d = document.createElement("div"); if (i) d.className = "t2"; else d.className = "t1"; d.textContent = s; return d; }));
          t.hidden = false;
          const b = el.getBoundingClientRect(), tw = t.offsetWidth;
          let x = ev.clientX - b.left + 14; const y = ev.clientY - b.top + 14;
          if (x + tw > b.width) x = Math.max(0, ev.clientX - b.left - tw - 14);
          t.style.left = x + "px"; t.style.top = y + "px";
        },
        hide() { t.hidden = true; }
      };
    },
    measure(svg, texts, cls) {
      const g = svg.append("g").attr("class", cls || "axis"); let w = 0;
      texts.forEach((s) => { const n = g.append("text").text(s); w = Math.max(w, n.node().getComputedTextLength()); });
      g.remove(); return w;
    },
    cell(tr, text, cls) { const td = document.createElement("td"); if (cls) td.className = cls; td.textContent = text; tr.appendChild(td); return td; },
    badge(tr, text, cls) { const td = document.createElement("td"); const s = document.createElement("span"); s.className = "badge " + cls; s.textContent = text; td.appendChild(s); tr.appendChild(td); return td; },
    sub(td, text) { const s = document.createElement("div"); s.className = "subt"; s.textContent = text; td.appendChild(s); return s; },
    bar(td, pct, color, mark) {
      const b = document.createElement("div"); b.className = "prog";
      const i = document.createElement("i"); i.style.width = Math.max(0, Math.min(100, pct)) + "%"; i.style.background = color; b.appendChild(i);
      if (mark != null) { const m = document.createElement("b"); m.style.left = "calc(" + Math.min(100, mark) + "% - 1px)"; b.appendChild(m); }
      td.appendChild(b); return b;
    }
  };
  window.SP.STAGES = ["Найден", "Считаем", "Готовим документы", "Подано", "Выиграно", "Проиграно"];
})();

dash.calc("fleet_last", {
  inputs: ["fleet"],
  title: "Машины за последнюю неделю",
  description: "По каждой машине за последнюю неделю: факт по карте против нормы по пробегу и против лимита, и вывод.",
  fn: (fleet) => {
    if (!fleet.length) return [];
    const last = d3.max(fleet, (r) => r.week);
    return fleet.filter((r) => r.week === last).map((r) => {
      const norm = +r.norm_l, fact = +r.fact_l, limit = +r.limit_l;
      const over = Math.round((fact / norm - 1) * 1000) / 10;
      const verdict = over > 15 ? "Проверить" : over > 5 ? "Наблюдать" : fact > limit ? "Лимит ниже нормы" : "В норме";
      return {plate: r.plate, model: r.model, driver: r.driver, week: r.week, km: +r.km, norm_l: norm, limit_l: limit, fact_l: fact, over_norm_pct: over, verdict};
    }).sort((a, b) => b.over_norm_pct - a.over_norm_pct);
  }
});

dash.calc("fleet_weeks", {
  inputs: ["fleet"],
  title: "Автопарк по неделям",
  description: "Сумма факта по картам, нормы по пробегу и лимита по всем машинам за каждую неделю.",
  fn: (fleet) => d3.rollups(fleet, (v) => ({
      fact_l: Math.round(d3.sum(v, (r) => +r.fact_l) * 10) / 10,
      norm_l: Math.round(d3.sum(v, (r) => +r.norm_l) * 10) / 10,
      limit_l: Math.round(d3.sum(v, (r) => +r.limit_l) * 10) / 10
    }), (r) => r.week)
    .map(([week, o]) => ({week, ...o}))
    .sort((a, b) => (a.week < b.week ? -1 : 1))
});

dash.calc("crew_kpi", {
  inputs: ["crews"],
  title: "KPI бригад",
  description: "Выполнение плана по нарядам (нормо-часы сделано / план) по каждой бригаде.",
  fn: (crews) => crews.map((r) => ({
      crew: r.crew, foreman: r.foreman, site: r.site, people: +r.people,
      plan_nh: +r.plan_nh, fact_nh: +r.fact_nh,
      output_pct: Math.round(+r.fact_nh / +r.plan_nh * 1000) / 10,
      attendance_pct: +r.attendance_pct, safety: +r.safety, rework: +r.rework
    })).sort((a, b) => b.output_pct - a.output_pct)
});

dash.calc("site_kpi", {
  inputs: ["sites"],
  title: "Статус объектов",
  description: "Отставание от графика (факт − план, п.п.), доля освоенного бюджета и статус по каждому объекту.",
  fn: (sites) => sites.map((r) => {
    const lag = +r.fact_pct - +r.plan_pct;
    return {
      site: r.site, district: r.district, type: r.type, foreman: r.foreman,
      plan_pct: +r.plan_pct, fact_pct: +r.fact_pct, lag_pp: lag,
      budget_k: +r.budget_k, spent_k: +r.spent_k,
      spent_pct: Math.round(+r.spent_k / +r.budget_k * 1000) / 10,
      deadline: r.deadline, people: +r.people,
      status: lag <= -10 ? "Срыв графика" : lag <= -5 ? "Отставание" : "По графику"
    };
  }).sort((a, b) => a.lag_pp - b.lag_pp)
});

dash.calc("mat_rows", {
  inputs: ["materials"],
  title: "Материалы: смета против факта",
  description: "По каждому материалу на объекте: стоимость по смете и по факту, и откуда отклонение — из-за перерасхода объёма или из-за цены.",
  fn: (materials) => materials.map((r) => {
    const qp = +r.qty_plan, qf = +r.qty_fact, pp = +r.price_plan, pf = +r.price_fact;
    const cost_plan = Math.round(qp * pp), cost_fact = Math.round(qf * pf);
    return {
      site: r.site, material: r.material, unit: r.unit, qty_plan: qp, qty_fact: qf, price_plan: pp, price_fact: pf,
      qty_dev_pct: Math.round((qf / qp - 1) * 1000) / 10,
      price_dev_pct: Math.round((pf / pp - 1) * 1000) / 10,
      cost_plan, cost_fact, dev_byn: cost_fact - cost_plan,
      qty_effect: Math.round((qf - qp) * pp),
      price_effect: Math.round((pf - pp) * qf)
    };
  })
});

dash.calc("site_costs", {
  inputs: ["mat_rows"],
  title: "Материалы по объектам",
  description: "Стоимость материалов по смете и по факту на выполненный объём работ, по каждому объекту.",
  fn: (rows) => d3.rollups(rows, (v) => {
      const p = d3.sum(v, (r) => r.cost_plan), f = d3.sum(v, (r) => r.cost_fact);
      return {cost_plan: p, cost_fact: f, dev_byn: f - p, dev_pct: Math.round((f / p - 1) * 1000) / 10,
        qty_effect: d3.sum(v, (r) => r.qty_effect), price_effect: d3.sum(v, (r) => r.price_effect)};
    }, (r) => r.site)
    .map(([site, o]) => ({site, ...o}))
    .sort((a, b) => b.dev_pct - a.dev_pct)
});

dash.calc("tender_rows", {
  inputs: ["tenders"],
  title: "Тендеры",
  description: "Все тендеры: начальная цена, наша себестоимость и ставка, маржа и скидка от начальной цены.",
  fn: (tenders) => {
    const n = (v) => (v === null || v === "" || v === undefined ? null : +v);
    const closed = (s) => s === "Выиграно" || s === "Проиграно";
    return tenders.map((r) => {
      const start = n(r.start_price_k), cost = n(r.our_cost_k), bid = n(r.our_bid_k);
      return {
        id: r.id, name: r.name, customer: r.customer, district: r.district, platform: r.platform, proc_type: r.proc_type,
        deadline: r.deadline, start_price_k: start, our_cost_k: cost, our_bid_k: bid,
        margin_pct: bid && cost ? Math.round((bid / cost - 1) * 1000) / 10 : null,
        discount_pct: bid && start ? Math.round((1 - bid / start) * 1000) / 10 : null,
        status: r.status, owner: r.owner, docs_pct: n(r.docs_pct) || 0, active: !closed(r.status)
      };
    }).sort((a, b) => (a.active !== b.active ? (a.active ? -1 : 1) : a.active ? (a.deadline < b.deadline ? -1 : 1) : (a.deadline < b.deadline ? 1 : -1)));
  }
});

dash.calc("tender_stages", {
  inputs: ["tender_rows"],
  title: "Тендеры по этапам",
  description: "Сколько тендеров на каждом этапе и их сумма по начальной цене, тыс. BYN.",
  fn: (rows) => ["Найден", "Считаем", "Готовим документы", "Подано", "Выиграно", "Проиграно"].map((status) => {
    const v = rows.filter((r) => r.status === status);
    return {status, count: v.length, sum_k: d3.sum(v, (r) => r.our_bid_k || r.start_price_k)};
  })
});

dash.calc("kpi", {
  inputs: ["fleet_weeks", "fleet_last", "fuel_flags", "crew_kpi", "site_kpi", "site_costs", "tender_rows"],
  title: "Главные цифры",
  description: "Тендеры в работе, перерасход материалов и топлива, выполнение нарядов и отстающие объекты.",
  fn: (weeks, vehicles, flags, crews, sites, costs, tenders) => {
    if (!weeks.length || !vehicles.length) return [];
    const w = weeks[weeks.length - 1], p = weeks[weeks.length - 2] || w;
    const top = vehicles[0];
    const active = tenders.filter((t) => t.active);
    const won = tenders.filter((t) => t.status === "Выиграно").length, lost = tenders.filter((t) => t.status === "Проиграно").length;
    const next = active.slice().sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0];
    const mp = d3.sum(costs, (c) => c.cost_plan), mf = d3.sum(costs, (c) => c.cost_fact);
    return [{
      week: w.week,
      overrun_l: Math.round((w.fact_l - w.norm_l) * 10) / 10,
      overrun_pct: Math.round((w.fact_l / w.norm_l - 1) * 1000) / 10,
      prev_overrun_pct: Math.round((p.fact_l / p.norm_l - 1) * 1000) / 10,
      check_count: vehicles.filter((v) => v.over_norm_pct > 15).length,
      top_vehicle: top.plate + " (" + top.driver + ")",
      flags_count: flags.filter((f) => f.date >= w.week).length,
      crew_pct: Math.round(d3.sum(crews, (c) => c.fact_nh) / d3.sum(crews, (c) => c.plan_nh) * 1000) / 10,
      sites_behind: sites.filter((s) => s.lag_pp <= -5).length,
      sites_total: sites.length,
      mat_dev_byn: mf - mp,
      mat_dev_pct: Math.round((mf / mp - 1) * 1000) / 10,
      mat_top_site: costs[0] ? costs[0].site : "",
      tenders_active: active.length,
      tenders_active_k: d3.sum(active, (t) => t.our_bid_k || t.start_price_k),
      win_rate: won + lost ? Math.round(won / (won + lost) * 1000) / 10 : 0,
      tenders_won: won,
      tenders_closed: won + lost,
      next_deadline: next ? next.deadline : "",
      next_tender: next ? next.name : "",
      sites_critical: sites.filter((s) => s.lag_pp <= -10).length,
      worst_site: sites[0] ? sites[0].site : "",
      worst_lag: sites[0] ? sites[0].lag_pp : 0,
      crews_low: crews.filter((c) => c.output_pct < 90).length,
      safety_total: d3.sum(crews, (c) => c.safety),
      mat_cause: d3.sum(costs, (c) => c.qty_effect) >= d3.sum(costs, (c) => c.price_effect) ? "перерасход объёма" : "рост цен"
    }];
  }
});
