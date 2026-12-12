/* Mapa interactivo – Puntos críticos de residuos sólidos, Parque Omar (Grupo 6) */
(async function () {
  const MOD = "Escenario modelado";
  const COL_T = { 1: "#fdbf6f", 2: "#e8590c", 3: "#9e1b1b" };
  const TAM = { 1: "Pequeño (< 0.5 m³)", 2: "Mediano (0.5–2 m³)", 3: "Grande (> 2 m³)" };
  const get = (f) => fetch("data/" + f).then((r) => r.json());
  const [res, con, tra, parque, area, zonas, prop, meta] = await Promise.all([
    get("residuos.geojson"), get("contenedores.geojson"), get("tragantes.geojson"), get("parque_omar.geojson"),
    get("area_estudio.geojson"), get("zonas_criticas.geojson"), get("contenedores_propuestos.geojson"), get("meta.json"),
  ]);
  document.querySelectorAll(".kde-r").forEach((e) => (e.textContent = meta.radio_kde_m));

  // ---------------------------------------------------------------- mapa base
  const map = L.map("map", { zoomControl: true, preferCanvas: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  }).addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  const areaL = L.geoJSON(area, { style: { color: "#222", weight: 1.5, dashArray: "6 5", fill: false }, interactive: false }).addTo(map);
  L.geoJSON(parque, { style: { color: "#1b5e20", weight: 1.5, fillColor: "#2e8b3a", fillOpacity: 0.2 }, interactive: false }).addTo(map);
  map.fitBounds(areaL.getBounds(), { padding: [10, 10] });

  // ---------------------------------------------------------------- utilidades
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const tabla = (filas) => "<table>" + filas.filter((f) => f[1] !== undefined && f[1] !== null && f[1] !== "")
    .map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join("") + "</table>";
  const tag = (o) => `<span class="tag ${o === "Campo" ? "c" : "m"}">${o === "Campo" ? "Campo" : "Escenario modelado"}</span>`;
  const foto = (p) => p.foto ? `<img src="${p.foto}" alt="Fotografía de campo" loading="lazy" data-full="${p.foto}">`
    : (p.origen === MOD ? `<div class="nofoto">Punto del escenario modelado (sin fotografía).</div>` : "");
  const m = (v) => (v === undefined || v === null ? undefined : `${Math.round(v)} m`);

  function svgIcon(shape, color, size, stroke = "#000") {
    const s = size, h = s / 2;
    const shapes = {
      tri: `<polygon points="${h},1 ${s - 1},${s - 1} 1,${s - 1}" fill="${color}" stroke="${stroke}" stroke-width="1.2"/>`,
      sq: `<rect x="1.5" y="1.5" width="${s - 3}" height="${s - 3}" fill="${color}" stroke="${stroke}" stroke-width="1.2"/>`,
      dia: `<polygon points="${h},1 ${s - 1},${h} ${h},${s - 1} 1,${h}" fill="${color}" stroke="${stroke}" stroke-width="1.2"/>`,
      cross: `<path d="M${s * .35} 1h${s * .3}v${s * .34}h${s * .34}v${s * .3}h-${s * .34}v${s * .34}h-${s * .3}v-${s * .34}h-${s * .34}v-${s * .3}h${s * .34}z" fill="${color}" stroke="${stroke}" stroke-width="1"/>`,
      star: `<polygon points="${starPts(h, h, h - 1, h * .45)}" fill="${color}" stroke="${stroke}" stroke-width="1.2"/>`,
    };
    return L.divIcon({ className: "", html: `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${shapes[shape]}</svg>`, iconSize: [s, s], iconAnchor: [h, h], popupAnchor: [0, -h] });
  }
  function starPts(cx, cy, R, r) {
    let p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); }
    return p.join(" ");
  }

  // ---------------------------------------------------------------- capas
  const popRes = (p) => `<div class="pop">${tag(p.origen)}<h4>${esc(p.tipo_residuo)}</h4>` + tabla([
    ["Código", p.id], ["Tamaño", p.tamano], ["Sitio", p.tipo_sitio], ["Contenedor", p.contenedor],
    ["Drenaje", p.cerca_drenaje], ["Vectores", p.vectores], ["Causa probable", p.causa_probable],
    ["Contenedor más cercano", m(p.dist_contenedor_m)], ["Fecha", p.origen === "Campo" ? p.fecha : undefined],
  ]) + foto(p) + "</div>";

  const resLayer = L.featureGroup().addTo(map);
  const resMarkers = res.features.map((f) => {
    const p = f.properties, [lon, lat] = f.geometry.coordinates, k = p.peso_tamano || 1;
    const mk = p.origen === "Campo"
      ? L.circleMarker([lat, lon], { radius: 5 + 2 * k, color: "#000", weight: 1.2, fillColor: COL_T[k], fillOpacity: 0.95 })
      : L.marker([lat, lon], { icon: svgIcon("tri", COL_T[k], 14 + 4 * k), riseOnHover: true });
    mk.bindPopup(() => popRes(p), { maxWidth: 300 });
    mk.feature = f;
    return mk;
  });

  const conLayer = L.geoJSON(con, {
    pointToLayer: (f, ll) => L.marker(ll, { icon: f.properties.origen === "Campo" ? svgIcon("sq", "#1f4e9a", 12) : svgIcon("dia", "#9ec5f0", 14) }),
    onEachFeature: (f, l) => l.bindPopup(() => `<div class="pop">${tag(f.properties.origen)}<h4>Contenedor</h4>` +
      tabla([["Código", f.properties.id], ["Tipo", f.properties.tipo], ["Estado", f.properties.estado]]) + foto(f.properties) + "</div>", { maxWidth: 300 }),
  }).addTo(map);

  const COL_PR = { Alta: "#6a0dad", Media: "#f2a600", Baja: "#00b894" };
  const traLayer = L.geoJSON(tra, {
    pointToLayer: (f, ll) => L.marker(ll, { icon: svgIcon("cross", COL_PR[f.properties.prioridad] || "#00b894", f.properties.prioridad === "Baja" ? 13 : 17) }),
    onEachFeature: (f, l) => l.bindPopup(`<div class="pop">${tag(MOD)}<h4>Tragante</h4>` + tabla([["Código", f.properties.id],
      ["Estado", f.properties.estado], ["Prioridad de limpieza", f.properties.prioridad], ["Residuo más cercano", m(f.properties.dist_residuo_m)]]) +
      `<div class="nofoto">Punto del escenario modelado (sin fotografía).</div></div>`),
  });

  const calor = L.featureGroup([
    L.imageOverlay("data/mapa_calor.png", meta.calor_bounds, { opacity: 0.85, interactive: false }),
    L.geoJSON(zonas, {
      style: { color: "#5b0000", weight: 2, fill: false },
      onEachFeature: (f, l) => l.bindPopup(`<div class="pop"><h4>Zona crítica ${f.properties.zona}</h4>` + tabla([
        ["Calle de referencia", f.properties.calle], ["Puntos de campo", f.properties.n_campo],
        ["Puntos esc. modelado", f.properties.n_mod], ["Total", f.properties.n_total]]) + "</div>"),
    }),
    ...zonas.features.map((f) => {
      const c = L.geoJSON(f).getBounds().getCenter();
      return L.marker(c, { icon: L.divIcon({ className: "zlabel", html: f.properties.zona, iconSize: [30, 30] }), interactive: false });
    }),
  ]);

  const propLayer = L.featureGroup();
  const propMk = {};
  prop.features.forEach((f) => {
    const [lon, lat] = f.geometry.coordinates, p = f.properties;
    L.circle([lat, lon], { radius: meta.cobertura_m, color: "#006c10", weight: 1.5, dashArray: "3 5", fillOpacity: 0.05, interactive: false }).addTo(propLayer);
    const mk = L.marker([lat, lon], { icon: svgIcon("star", "#0aac23", 28), zIndexOffset: 1000 }).addTo(propLayer)
      .bindPopup(`<div class="pop"><h4>Contenedor propuesto ${p.id}</h4>` + tabla([["Calle", p.calle], ["Zona crítica", p.zona || "—"],
        ["Puntos que cubriría", `${p.n_puntos} (${p.n_campo} de campo, ${p.n_mod} del esc. modelado)`]]) + "</div>")
      .bindTooltip(p.id, { permanent: true, direction: "right", className: "plabel", offset: [10, 0] });
    propMk[p.id] = mk;
  });

  // ---------------------------------------------------------------- filtros
  const tipos = [...new Set(res.features.map((f) => f.properties.tipo_residuo))].sort();
  const fTipo = document.getElementById("fTipo"), fTam = document.getElementById("fTam");
  fTipo.innerHTML = tipos.map((t) => `<label class="chk"><input type="checkbox" class="fTipo" value="${esc(t)}" checked> ${esc(t)}</label>`).join("");
  fTam.innerHTML = [1, 2, 3].map((k) => `<label class="chk"><input type="checkbox" class="fTam" value="${k}" checked> <span class="sym s-c t${k}"></span> ${TAM[k]}</label>`).join("");
  const val = (cls) => new Set([...document.querySelectorAll("." + cls + ":checked")].map((e) => e.value));

  function aplicar() {
    const O = val("fOrigen"), T = val("fTipo"), S = val("fTam");
    const vis = resMarkers.filter((mk) => { const p = mk.feature.properties; return O.has(p.origen) && T.has(p.tipo_residuo) && S.has(String(p.peso_tamano)); });
    resLayer.clearLayers();
    if (document.getElementById("lyRes").checked) vis.forEach((mk) => resLayer.addLayer(mk));
    conLayer.eachLayer((l) => { const ok = O.has(l.feature.properties.origen); l.setOpacity(ok ? 1 : 0); ok ? l.getElement()?.style.removeProperty("pointer-events") : l.getElement()?.style.setProperty("pointer-events", "none"); });
    traLayer.eachLayer((l) => l.setOpacity(O.has(MOD) ? 1 : 0));
    stats(vis.map((mk) => mk.feature.properties));
  }

  // ---------------------------------------------------------------- estadísticas
  function barras(el, datos, campo, etq) {
    const g = {};
    datos.forEach((p) => { const k = p[campo]; g[k] ??= { c: 0, m: 0 }; p.origen === "Campo" ? g[k].c++ : g[k].m++; });
    const filas = Object.entries(g).sort((a, b) => (b[1].c + b[1].m) - (a[1].c + a[1].m));
    const max = Math.max(1, ...filas.map(([, v]) => v.c + v.m));
    el.innerHTML = filas.length ? filas.map(([k, v]) => `<div class="row" title="${esc(etq ? etq[k] : k)}: ${v.c} campo + ${v.m} modelado">
      <span class="lbl">${esc(etq ? etq[k] : k)}</span>
      <span class="trk">${v.c ? `<span class="seg c" style="width:${(v.c / max) * 100}%"></span>` : ""}${v.m ? `<span class="seg m" style="width:${(v.m / max) * 100}%"></span>` : ""}</span>
      <span class="val">${v.c + v.m}</span></div>`).join("") : `<p class="small">Sin puntos con estos filtros.</p>`;
  }
  function stats(d) {
    const c = d.filter((p) => p.origen === "Campo").length, mo = d.length - c;
    const sin = d.filter((p) => p.dist_contenedor_m > meta.cobertura_m).length;
    const gr = d.filter((p) => p.peso_tamano === 3).length;
    const vec = d.filter((p) => p.vectores === "Sí").length;
    const dm = d.length ? Math.round(d.reduce((a, p) => a + p.dist_contenedor_m, 0) / d.length) : 0;
    const pct = (n) => (d.length ? Math.round((100 * n) / d.length) : 0) + " %";
    document.getElementById("kpis").innerHTML = `
      <div class="kpi"><b>${d.length}</b><span>Puntos de residuos</span><small>${c} campo · ${mo} modelado</small></div>
      <div class="kpi"><b>${sin}</b><span>Sin contenedor a ≤ ${meta.cobertura_m} m</span><small>${pct(sin)} de los filtrados</small></div>
      <div class="kpi"><b>${gr}</b><span>Acumulaciones grandes</span><small>${pct(gr)} · más de 2 m³</small></div>
      <div class="kpi"><b>${dm} m</b><span>Distancia media al contenedor</span><small>${vec} con vectores (${pct(vec)})</small></div>`;
    barras(document.getElementById("bTam"), d, "peso_tamano", TAM);
    barras(document.getElementById("bTipo"), d, "tipo_residuo");
    barras(document.getElementById("bCausa"), d, "causa_probable");
  }

  // ---------------------------------------------------------------- propuesta
  document.getElementById("propResumen").innerHTML =
    `Con <b>${prop.features.length}</b> contenedores nuevos, <b>${meta.cobertura_tras_propuesta}</b> de los <b>${meta.sin_cobertura.Total}</b> puntos que hoy están a más de ${meta.cobertura_m} m de un contenedor quedarían cubiertos.`;
  document.getElementById("listaProp").innerHTML = prop.features.map((f) => {
    const p = f.properties;
    return `<li data-id="${p.id}"><b>${p.id}</b> – ${esc(p.calle)}${p.zona ? ` (zona ${p.zona})` : ""}<span class="small">Cubriría ${p.n_puntos} puntos: ${p.n_campo} de campo, ${p.n_mod} del escenario modelado</span></li>`;
  }).join("");
  const traP = tra.features.filter((f) => f.properties.prioridad !== "Baja")
    .sort((a, b) => (a.properties.prioridad > b.properties.prioridad ? 1 : -1));
  document.getElementById("listaTra").innerHTML = traP.map((f) => `<li data-tra="${f.properties.id}"><b>${f.properties.id}</b> – prioridad ${f.properties.prioridad.toLowerCase()}<span class="small">${esc(f.properties.estado)}, a ${Math.round(f.properties.dist_residuo_m)} m de residuos</span></li>`).join("");

  // ---------------------------------------------------------------- eventos
  const capa = (id, layer) => document.getElementById(id).addEventListener("change", (e) => { e.target.checked ? layer.addTo(map) : map.removeLayer(layer); aplicar(); });
  capa("lyCon", conLayer); capa("lyTra", traLayer); capa("lyCalor", calor); capa("lyProp", propLayer);
  document.getElementById("lyRes").addEventListener("change", aplicar);
  document.querySelectorAll(".fOrigen,.fTipo,.fTam").forEach((e) => e.addEventListener("change", aplicar));
  document.getElementById("todos").onclick = () => { document.querySelectorAll(".fTipo").forEach((e) => (e.checked = true)); aplicar(); };
  document.getElementById("ninguno").onclick = () => { document.querySelectorAll(".fTipo").forEach((e) => (e.checked = false)); aplicar(); };

  const mostrar = (id, on) => { const el = document.getElementById(id); if (el.checked !== on) { el.checked = on; el.dispatchEvent(new Event("change")); } };
  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".tabs button,.tab").forEach((e) => e.classList.remove("on"));
    b.classList.add("on"); document.getElementById("tab-" + b.dataset.tab).classList.add("on");
    if (b.dataset.tab === "prop") { mostrar("lyProp", true); mostrar("lyTra", true); mostrar("lyCalor", true); }
  }));
  document.getElementById("listaProp").addEventListener("click", (e) => {
    const li = e.target.closest("li"); if (!li) return;
    mostrar("lyProp", true); const mk = propMk[li.dataset.id]; map.setView(mk.getLatLng(), 17); mk.openPopup();
  });
  document.getElementById("listaTra").addEventListener("click", (e) => {
    const li = e.target.closest("li"); if (!li) return;
    mostrar("lyTra", true);
    traLayer.eachLayer((l) => { if (l.feature.properties.id === li.dataset.tra) { map.setView(l.getLatLng(), 18); l.openPopup(); } });
  });
  const btn = document.getElementById("togglePanel"), panel = document.getElementById("panel");
  btn.onclick = () => { panel.classList.toggle("hidden"); btn.setAttribute("aria-expanded", !panel.classList.contains("hidden")); setTimeout(() => map.invalidateSize(), 50); };
  map.on("popupopen", (e) => {
    const img = e.popup.getElement().querySelector("img[data-full]");
    if (img) img.onclick = () => { const d = document.createElement("div"); d.className = "foto-full"; d.innerHTML = `<img src="${img.dataset.full}" alt="Fotografía de campo">`; d.onclick = () => d.remove(); document.body.appendChild(d); };
  });

  aplicar();
  window.__app = { map, aplicar };
})();
