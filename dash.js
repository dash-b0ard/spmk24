// Небольшая прослойка: загружает CSV-файлы из config.js, считает показатели
// и перерисовывает блоки страницы. Логика графиков и таблиц — в core.js и draw.js.
(function () {
  const sources = window.PANEL_SOURCES || {};
  const raw = {};      // id -> {status, data}
  const calcs = {};    // id -> {inputs, fn}
  const draws = {};    // name -> [fn]
  const onDatas = [];
  let cache = {};

  Object.keys(sources).forEach((id) => { raw[id] = {status: "loading", data: []}; });

  const data = (id) => {
    if (raw[id]) return raw[id];
    const c = calcs[id];
    if (!c) return {status: "missing", data: []};
    if (id in cache) return cache[id];
    const ins = c.inputs.map((i) => data(i));
    const bad = ins.find((r) => r.status !== "ok");
    if (bad) return {status: bad.status, data: null};
    let out;
    try { out = {status: "ok", data: c.fn(...ins.map((r) => r.data))}; }
    catch (e) { console.error("calc " + id, e); out = {status: "error", data: null, message: String(e)}; }
    cache[id] = out;
    return out;
  };

  const runDraw = (name) => {
    const fns = draws[name] || [];
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.closest("[hidden]")) return;
      fns.forEach((fn) => { try { fn(el); } catch (e) { console.error("draw " + name, e); } });
    });
  };
  const runAll = () => {
    onDatas.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  };

  window.dash = {
    colors: ["#2a78d6", "#eb6834", "#d1281e", "#1baf7a", "#b87d00"],
    data,
    calc(id, opts) { calcs[id] = opts; },
    loader() {},
    draw(name, fn) {
      if (!fn) { runDraw(name); return; }
      (draws[name] = draws[name] || []).push(typeof fn === "function" ? fn : (el) => (fn.update || fn.mount)(el));
    },
    onData(fn) { onDatas.push(fn); },
    setLink(id) { try { history.replaceState(null, "", "#" + id); } catch (e) { /* ignore */ } },
    params() { return {}; },
    setParams() {},
    resetParams() {},
    refresh() {}
  };

  const load = () => Promise.all(Object.entries(sources).map(([id, url]) =>
    fetch(url, {cache: "no-store"})
      .then((r) => { if (!r.ok) throw new Error(r.status + " " + url); return r.text(); })
      .then((text) => { raw[id] = {status: "ok", data: d3.csvParse(text)}; })
      .catch((e) => { console.error(e); raw[id] = {status: "error", data: [], message: String(e)}; })
  )).then(() => { cache = {}; runAll(); });

  window.addEventListener("DOMContentLoaded", () => {
    runAll();
    load();
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(runAll, 150); });
  });
})();
