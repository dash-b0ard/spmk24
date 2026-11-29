// ---------- Микроавтобусы: учёт без GPS (одометр + топливные карты) ----------
dash.calc("bus_week", {
  inputs: ["buses", "bus_days", "bus_fuel"],
  title: "Микроавтобусы за неделю",
  description: "По каждому автобусу: плановый пробег по маршруту, разрешённый (+7 %), фактический по одометру, лимит топлива и заправлено по картам.",
  fn: (buses, days, fuel) => {
    if (!days.length) return [];
    const start = d3.min(days, (r) => r.date);
    const end = new Date(Date.parse(start + "T00:00:00Z") + 6 * 864e5).toISOString().slice(0, 10);
    return buses.map((b) => {
      const rows = days.filter((r) => r.bus === b.bus);
      const norm = +b.norm_l100;
      const plan = d3.sum(rows, (r) => +r.route_km);
      const allowed = Math.round(plan * 1.07);
      const fact = d3.sum(rows, (r) => +r.odo_end - +r.odo_start);
      const liters = d3.sum(fuel.filter((f) => f.bus === b.bus && f.date >= start && f.date <= end), (f) => +f.liters);
      const limit = Math.round(allowed * norm / 100 * 1.1 * 10) / 10;
      const normFact = Math.round(fact * norm / 100 * 1.1 * 10) / 10;
      const missing = rows.filter((r) => r.photo !== "да").length;
      const verdict = fact > allowed ? "Лишний пробег" : liters > normFact * 1.05 ? "Топливо не сходится" : missing > 0 ? "Нет отчёта" : "В норме";
      return {
        bus: b.bus, plate: b.plate, driver: b.driver, site: rows.length ? rows[rows.length - 1].site : "",
        week: start, plan_km: plan, allowed_km: allowed, fact_km: fact, km_over: fact - allowed,
        norm_l100: norm, fuel_limit_l: limit, fuel_norm_fact_l: normFact, liters,
        fuel_over_l: Math.round((liters - limit) * 10) / 10,
        fuel_vs_norm_pct: normFact ? Math.round((liters / normFact - 1) * 1000) / 10 : 0,
        missing_reports: missing, verdict,
        km_verdict: fact > allowed ? "Лишний пробег" : missing > 0 ? "Нет отчёта" : "В норме",
        fuel_verdict: liters > normFact * 1.05 ? "Топливо не сходится" : liters > limit ? "Сверх лимита" : "В норме"
      };
    });
  }
});

dash.calc("bus_day", {
  inputs: ["bus_days"],
  title: "Одометр за последний день",
  description: "Показания одометра утром и вечером по каждому автобусу за последний день, фактический пробег против маршрута.",
  fn: (days) => {
    if (!days.length) return [];
    const last = d3.max(days, (r) => r.date);
    return days.filter((r) => r.date === last).map((r) => ({
      date: r.date, bus: r.bus, site: r.site, route_km: +r.route_km,
      odo_start: +r.odo_start, odo_end: +r.odo_end,
      fact_km: +r.odo_end - +r.odo_start, dev_km: +r.odo_end - +r.odo_start - +r.route_km, photo: r.photo
    }));
  }
});

dash.calc("bus_fuel_rows", {
  inputs: ["bus_fuel"],
  title: "Заправки микроавтобусов",
  description: "Каждая заправка по топливной карте; отмечены заправки в выходные и вне рабочего времени (до 06:00 и после 20:00).",
  fn: (fuel) => fuel.map((f) => {
    const wd = new Date(f.date + "T00:00:00Z").getUTCDay();
    const off = wd === 0 || wd === 6 || f.time < "06:00" || f.time >= "20:00";
    return {date: f.date, time: f.time, bus: f.bus, station: f.station, liters: +f.liters, full_tank: f.full_tank, flag: off ? "Вне рабочего времени" : ""};
  }).sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
});

dash.calc("bus_service", {
  inputs: ["buses", "bus_days"],
  title: "ТО, техосмотр и страховка",
  description: "Текущий пробег по одометру, сколько км до следующего ТО, сколько дней до техосмотра и конца страховки (на дату последнего отчёта).",
  fn: (buses, days) => {
    if (!days.length) return [];
    const asOf = d3.max(days, (r) => r.date);
    const dd = (d) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(asOf + "T00:00:00Z")) / 864e5);
    return buses.map((b) => {
      const cur = d3.max(days.filter((r) => r.bus === b.bus), (r) => +r.odo_end) || 0;
      const toKm = +b.to_last_km + +b.to_interval_km - cur;
      const insp = dd(b.inspection_due), ins = dd(b.insurance_due);
      const status = toKm < 0 ? "ТО просрочено" : (insp < 0 || ins < 0) ? "Документы просрочены" : toKm < 1000 ? "Скоро ТО" : (insp <= 30 || ins <= 30) ? "Скоро срок" : "В порядке";
      return {bus: b.bus, plate: b.plate, model: b.model, as_of: asOf, current_km: cur, next_to_km: +b.to_last_km + +b.to_interval_km, km_to_service: toKm,
        inspection_due: b.inspection_due, inspection_days: insp, insurance_due: b.insurance_due, insurance_days: ins, status};
    }).sort((a, b) => {
      const rank = (s) => ["ТО просрочено", "Документы просрочены", "Скоро ТО", "Скоро срок", "В порядке"].indexOf(s);
      return rank(a.status) - rank(b.status);
    });
  }
});

dash.calc("bus_kpi", {
  inputs: ["bus_week", "bus_service"],
  title: "Микроавтобусы: главные цифры",
  description: "Сколько автобусов с лишним пробегом и с несходящимся топливом, сколько литров сверх лимита, сколько напоминаний по ТО и документам.",
  fn: (week, service) => {
    if (!week.length) return [];
    const urgent = service.find((s) => s.status !== "В порядке");
    return [{
      week: week[0].week,
      buses_total: week.length,
      plan_km: d3.sum(week, (r) => r.plan_km),
      fact_km: d3.sum(week, (r) => r.fact_km),
      km_over_buses: week.filter((r) => r.verdict === "Лишний пробег").length,
      fuel_issue_buses: week.filter((r) => r.verdict === "Топливо не сходится").length,
      fuel_over_l: Math.round(d3.sum(week, (r) => Math.max(0, r.fuel_over_l)) * 10) / 10,
      missing_reports: d3.sum(week, (r) => r.missing_reports),
      service_alerts: service.filter((s) => s.status !== "В порядке").length,
      urgent_bus: urgent ? urgent.bus : "—",
      urgent_status: urgent ? urgent.status.toLowerCase() : "всё в порядке"
    }];
  }
});

(function () {
  const one = (name, field, fmt, cls) => dash.draw(name, (el) => {
    const d = SP.get(el, "bus_kpi"); if (!d) return;
    const r = d[0]; if (!r) { el.textContent = "—"; return; }
    el.textContent = fmt(r[field]);
    if (cls) { el.classList.remove("bad", "good", "warn"); const c = cls(r[field]); if (c) el.classList.add(c); }
  });
  const badIfPos = (v) => (v > 0 ? "bad" : "good");
  one("bweek", "week", SP.dLong);
  one("btotal", "buses_total", SP.f0);
  one("bplan", "plan_km", SP.f0);
  one("bfact", "fact_km", SP.f0);
  one("bkmover", "km_over_buses", SP.f0, badIfPos);
  one("bfuelissue", "fuel_issue_buses", SP.f0, badIfPos);
  one("bfuelover", "fuel_over_l", (v) => SP.num(v) + " л", badIfPos);
  one("bmissing", "missing_reports", SP.f0, badIfPos);
  one("bservice", "service_alerts", SP.f0, (v) => (v > 0 ? "warn" : "good"));
  one("burgentbus", "urgent_bus", (v) => v);
  one("burgentstatus", "urgent_status", (v) => v);

  // role switch: only changes what this screen shows; real access needs separate logins
  document.querySelectorAll(".sp .roles button[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.view;
      document.querySelectorAll(".sp #buses").forEach((p) => {
        p.classList.remove("view-dir", "view-mech", "view-acc");
        p.classList.add("view-" + v);
      });
      document.querySelectorAll(".sp .roles button[data-view]").forEach((b) => {
        b.classList.toggle("on", b === btn);
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
    });
  });
})();

dash.draw("buskmrows", (tb) => {
  const d = SP.get(tb, "bus_week", true); if (!d) return;
  const cls = {"Лишний пробег": "b-bad", "Нет отчёта": "b-warn", "В норме": "b-ok"};
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.bus);
    const c = SP.cell(tr, r.bus, "strong"); SP.sub(c, r.plate + " · " + r.driver);
    SP.cell(tr, r.site);
    SP.cell(tr, SP.f0(r.plan_km), "n"); SP.cell(tr, SP.f0(r.allowed_km), "n"); SP.cell(tr, SP.f0(r.fact_km), "n");
    SP.cell(tr, (r.km_over > 0 ? "+" : r.km_over < 0 ? "−" : "") + SP.f0(Math.abs(r.km_over)), "n " + (r.km_over > 0 ? "bad" : "good"));
    SP.cell(tr, r.missing_reports ? SP.f0(r.missing_reports) : "—", "n " + (r.missing_reports ? "warn" : ""));
    SP.badge(tr, r.km_verdict, cls[r.km_verdict] || "b-info");
    return tr;
  }));
});

dash.draw("busfuelsum", (tb) => {
  const d = SP.get(tb, "bus_week", true); if (!d) return;
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.bus);
    const c = SP.cell(tr, r.bus, "strong"); SP.sub(c, r.driver);
    SP.cell(tr, SP.num(r.norm_l100), "n");
    SP.cell(tr, SP.num(r.fuel_limit_l), "n"); SP.cell(tr, SP.num(r.fuel_norm_fact_l), "n"); SP.cell(tr, SP.f0(r.liters), "n");
    SP.cell(tr, (r.fuel_over_l > 0 ? "+" : r.fuel_over_l < 0 ? "−" : "") + SP.num(Math.abs(r.fuel_over_l)), "n " + (r.fuel_over_l > 0 ? "bad" : "good"));
    SP.cell(tr, SP.spct(r.fuel_vs_norm_pct), "n " + (r.fuel_vs_norm_pct > 5 ? "bad" : ""));
    SP.badge(tr, r.fuel_verdict, {"Топливо не сходится": "b-bad", "Сверх лимита": "b-warn", "В норме": "b-ok"}[r.fuel_verdict] || "b-info");
    return tr;
  }));
});

dash.draw("busdayrows", (tb) => {
  const d = SP.get(tb, "bus_day", true); if (!d) return;
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.date) + "," + encodeURIComponent(r.bus);
    SP.cell(tr, r.bus, "strong"); SP.cell(tr, r.site);
    SP.cell(tr, SP.f0(r.odo_start), "n"); SP.cell(tr, SP.f0(r.odo_end), "n");
    SP.cell(tr, SP.f0(r.route_km), "n"); SP.cell(tr, SP.f0(r.fact_km), "n");
    SP.cell(tr, (r.dev_km > 0 ? "+" : r.dev_km < 0 ? "−" : "") + SP.f0(Math.abs(r.dev_km)), "n " + (r.dev_km > r.route_km * 0.07 ? "bad" : ""));
    SP.badge(tr, r.photo === "да" ? "Есть" : "Нет фото", r.photo === "да" ? "b-ok" : "b-warn");
    return tr;
  }));
});

dash.draw("busfuelrows", (tb) => {
  const d = SP.get(tb, "bus_fuel_rows", true); if (!d) return;
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = [r.date, r.time, r.bus].map(encodeURIComponent).join(",");
    if (r.flag) tr.className = "flagged";
    const c = SP.cell(tr, SP.dShort(r.date)); SP.sub(c, r.time);
    SP.cell(tr, r.bus, "strong"); SP.cell(tr, r.station);
    SP.cell(tr, SP.f0(r.liters), "n");
    SP.cell(tr, r.full_tank === "да" ? "да" : "—");
    if (r.flag) SP.badge(tr, r.flag, "b-bad"); else SP.cell(tr, "");
    return tr;
  }));
});

dash.draw("busservicerows", (tb) => {
  const d = SP.get(tb, "bus_service", true); if (!d) return;
  const cls = {"ТО просрочено": "b-bad", "Документы просрочены": "b-bad", "Скоро ТО": "b-warn", "Скоро срок": "b-warn", "В порядке": "b-ok"};
  const days = (n) => (n < 0 ? "просрочено " + Math.abs(n) + " дн." : "через " + n + " дн.");
  tb.replaceChildren(...d.map((r) => {
    const tr = document.createElement("tr"); tr.dataset.key = encodeURIComponent(r.bus);
    const c = SP.cell(tr, r.bus, "strong"); SP.sub(c, r.plate + " · " + r.model);
    SP.cell(tr, SP.f0(r.current_km), "n");
    SP.cell(tr, r.km_to_service < 0 ? "просрочено на " + SP.f0(-r.km_to_service) : SP.f0(r.km_to_service), "n " + (r.km_to_service < 0 ? "bad" : r.km_to_service < 1000 ? "warn" : ""));
    const i = SP.cell(tr, SP.dFull(r.inspection_due)); const si = SP.sub(i, days(r.inspection_days)); if (r.inspection_days <= 30) si.classList.add(r.inspection_days < 0 ? "bad" : "warn");
    const s = SP.cell(tr, SP.dFull(r.insurance_due)); const ss = SP.sub(s, days(r.insurance_days)); if (r.insurance_days <= 30) ss.classList.add(r.insurance_days < 0 ? "bad" : "warn");
    SP.badge(tr, r.status, cls[r.status] || "b-info");
    return tr;
  }));
});
