#!/usr/bin/env node
// hacer-reel: arma un proyecto HyperFrames desde una plantilla + un JSON de contenido
// y lo renderiza a MP4. Todo local: sin nube, sin telemetría.
//
//   node hacer-reel.mjs --json fe/ejemplo.json --medio ../audio/fe.m4a --salida ../../salida/hf-fe.mp4
//
// Opciones:
//   --json <archivo>      contenido (obligatorio). Su campo "plantilla" dice qué plantilla usar.
//   --medio <archivo>     MP4 o audio con la voz. Si falta, se usa el campo "audio" del JSON.
//   --salida <archivo>    MP4 final. Si falta: ./<nombre-del-json>.mp4
//   --proyecto <carpeta>  dónde armar el proyecto HyperFrames (por defecto plantillas/_trabajo/<nombre>)
//   --plantilla <nombre>  casa | fe | dinero (si no viene en el JSON)
//   --crf <n>             calidad del MP4 (por defecto 22; más alto = archivo más chico)
//   --solo-armar          arma el proyecto y corre el check, sin renderizar
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const HF = "hyperframes@0.10.23";

// ---------- argumentos ----------
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) continue;
  const k = a.slice(2);
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith("--")) args[k] = true;
  else { args[k] = v; i++; }
}
const falla = (msg) => { console.error("\n✗ " + msg + "\n"); process.exit(1); };
const [ma, mi] = process.versions.node.split(".").map(Number);
if (ma < 22 || (ma === 22 && mi < 19)) falla(`HyperFrames pide Node 22.19 o más nuevo (tienes ${process.versions.node}). Usa hacer-reel.ps1, que busca el Node portátil.`);
if (!args.json) falla("Falta --json <archivo>. Ver plantillas/LEEME.md");

const rutaJson = path.resolve(args.json);
const C = JSON.parse(fs.readFileSync(rutaJson, "utf8"));
const tipo = args.plantilla || C.plantilla;
if (!["casa", "fe", "dinero"].includes(tipo)) falla(`Plantilla desconocida: "${tipo}" (usa casa, fe o dinero)`);
const nombre = path.basename(rutaJson, ".json");
const proyecto = path.resolve(args.proyecto || path.join(AQUI, "_trabajo", tipo + "-" + nombre));
const salida = path.resolve(args.salida || nombre + ".mp4");
const crf = Number(args.crf || 22);
let medio = args.medio ? path.resolve(args.medio) : C.audio ? path.resolve(path.dirname(rutaJson), C.audio) : null;
if (!medio || !fs.existsSync(medio)) falla(`No encuentro el audio/MP4: ${medio || "(no se dio --medio ni \"audio\" en el JSON)"}`);

const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1" };
const corre = (cmd, argv, opt = {}) => {
  const r = spawnSync(cmd, argv, { stdio: opt.captura ? "pipe" : "inherit", encoding: "utf8", env, shell: process.platform === "win32", cwd: opt.cwd });
  if (r.status !== 0 && !opt.sigue) falla(`Falló: ${cmd} ${argv.join(" ")}\n${r.stderr || ""}`);
  return r;
};

// ---------- proyecto: plantilla + fuentes + voz ----------
const dirPlantilla = path.join(AQUI, tipo);
fs.mkdirSync(path.join(proyecto, "assets", "fonts"), { recursive: true });
for (const f of fs.readdirSync(path.join(dirPlantilla, "assets", "fonts")))
  fs.copyFileSync(path.join(dirPlantilla, "assets", "fonts", f), path.join(proyecto, "assets", "fonts", f));
const voz = path.join(proyecto, "assets", "voz.m4a");
if (path.resolve(medio) !== voz) {
  if (/\.m4a$/i.test(medio)) fs.copyFileSync(medio, voz);
  else corre("ffmpeg", ["-v", "error", "-y", "-i", `"${medio}"`, "-vn", "-c:a", "aac", "-b:a", "192k", `"${voz}"`]);
}
const sondeo = corre("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `"${voz}"`], { captura: true });
const dur = Number(C.duracion || Number(sondeo.stdout.trim()).toFixed(3));
for (const [f, txt] of [
  ["meta.json", JSON.stringify({ id: path.basename(proyecto), name: path.basename(proyecto) }, null, 2)],
  ["package.json", JSON.stringify({ name: path.basename(proyecto).toLowerCase().replace(/[^a-z0-9-]/g, "-"), private: true, type: "module", scripts: {
    dev: `npx --yes ${HF} preview`, check: `npx --yes ${HF} check`, render: `npx --yes ${HF} render` } }, null, 2)],
  ["hyperframes.json", JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
    paths: { blocks: "compositions", components: "compositions/components", assets: "assets" }, authoringSkill: "hyperframes" }, null, 2)],
]) if (!fs.existsSync(path.join(proyecto, f))) fs.writeFileSync(path.join(proyecto, f), txt);

// ---------- palabras y anclas ----------
const P = (C.palabras || []).map((w) => ({ t: String(w.t), s: Number(w.s), e: Number(w.e) }));
if (!P.length) falla('El JSON no trae "palabras" con tiempos ({"t","s","e"} por palabra). Ver LEEME.md, sección "Sacar los tiempos".');
P.forEach((w, i) => { if (!(w.e >= w.s) || (i && w.s < P[i - 1].s - 1e-6)) falla(`Tiempos raros en la palabra ${i} "${w.t}"`); });
const norm = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.,;:?!¿¡"“”'…()]/g, "");
// ancla: número (segundos) o texto "palabra", "palabra+0.2", "palabra-0.1"; busca desde el segundo `desde`
const ancla = (spec, desde = 0, campo = "s") => {
  if (spec === undefined || spec === null || spec === "") return null;
  if (typeof spec === "number") return spec;
  const m = String(spec).match(/^(.*?)([+-]\d+(?:\.\d+)?)?$/);
  // primero igual tal cual (respeta mayúsculas y acentos: "Si" no es "si"), luego sin acentos ni mayúsculas
  const limpio = (t) => String(t).replace(/[.,;:?!¿¡"“”'…()]/g, "");
  const w = P.find((x) => x.s >= desde - 1e-6 && limpio(x.t) === limpio(m[1]))
    || P.find((x) => x.s >= desde - 1e-6 && norm(x.t) === norm(m[1]));
  if (!w) falla(`No encuentro la palabra "${m[1]}" en "palabras" (después de ${desde.toFixed(2)} s)`);
  return +(w[campo] + Number(m[2] || 0)).toFixed(3);
};
const idxEn = (t) => P.findIndex((w) => w.s >= t - 1e-6);

// ---------- subtítulos (fe, dinero): bloques de máx. 3 palabras x 2 líneas, nunca dos a la vez ----------
function subtitulos(cortes, omitir, finUltimo) {
  const cfg = C.subtitulos || {};
  const porLinea = cfg.palabras_por_linea || 3, maxW = porLinea * (cfg.lineas || 2);
  const omitida = (w) => omitir.some(([a, b]) => w.s >= a && w.s < b);
  const corta = (prev, w) => cortes.some((c) => prev.s < c - 1e-6 && w.s >= c - 1e-6);
  const gs = []; let cur = [];
  P.forEach((w, i) => {
    if (omitida(w)) { if (cur.length) gs.push(cur); cur = []; return; }
    if (cur.length) {
      const prev = P[cur[cur.length - 1]];
      if (/[.,;:?!]$/.test(prev.t) || w.s - prev.e > 0.28 || corta(prev, w)) { gs.push(cur); cur = []; }
    }
    cur.push(i);
  });
  if (cur.length) gs.push(cur);
  // frases largas: se parten en bloques parejos (7 palabras -> 4 + 3, no 6 + 1)
  for (let k = 0; k < gs.length; k++) {
    const g = gs[k];
    if (g.length <= maxW) continue;
    const n = Math.ceil(g.length / maxW), tam = Math.ceil(g.length / n), partes = [];
    for (let j = 0; j < g.length; j += tam) partes.push(g.slice(j, j + tam));
    gs.splice(k, 1, ...partes); k += partes.length - 1;
  }
  // una palabra suelta se une al bloque anterior si cabe y va pegada
  const out = [];
  for (const g of gs) {
    const ant = out[out.length - 1];
    if (ant && g.length === 1 && ant.length < maxW && P[g[0]].s - P[ant[ant.length - 1]].e < 0.2 && !/[.?!]$/.test(P[ant[ant.length - 1]].t) && !corta(P[ant[ant.length - 1]], P[g[0]]))
      ant.push(g[0]);
    else out.push(g);
  }
  // tiempos: entra al empezar su primera palabra; sale cuando entra el siguiente (corte seco)
  const grupos = out.map((g, k) => ({ id: "cg" + k, w: g, on: +Math.max(0.04, P[g[0]].s - 0.08).toFixed(3) }));
  grupos.forEach((g, k) => {
    const sig = grupos[k + 1];
    let off = P[g.w[g.w.length - 1]].e + 0.35;
    if (sig) off = Math.min(off, sig.on);
    else if (finUltimo != null) off = Math.min(off, finUltimo);
    g.off = +Math.max(off, g.on + 0.1).toFixed(3);
    if (sig && sig.on < g.off) sig.on = g.off;
  });
  const apaga = {};
  P.forEach((w, i) => {
    const nx = P[i + 1];
    let off = Math.max(w.e, w.s + 0.16);
    if (nx && nx.s - off < 0.15) off = Math.max(w.s + 0.08, nx.s);
    apaga[i] = +off.toFixed(3);
  });
  const html = grupos.map((g) => {
    const n = g.w.length, corte = n <= porLinea ? n : Math.ceil(n / 2);
    const sp = (i) => `<span id="cw${i}" class="cw">${esc(P[i].t)}</span>`;
    const l1 = g.w.slice(0, corte).map(sp).join(" "), l2 = g.w.slice(corte).map(sp).join(" ");
    return `        <div id="${g.id}" class="cg"><div class="cg-in">${l1}${l2 ? "<br />" + l2 : ""}</div></div>`;
  }).join("\n");
  for (const g of grupos) console.log(`   ${g.on.toFixed(2)}-${g.off.toFixed(2)}  ${g.w.map((i) => P[i].t).join(" ")}`);
  return { grupos, apaga, html };
}

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lineas = (s) => String(s ?? "").split("\n").map(esc).join("<br />");

// ---------- datos por plantilla ----------
const D = { dur, palabras: P, t: {} };
const H = {};
if (tipo === "fe") {
  const g = C.gancho || {}, v = C.versiculo, ci = C.cierre;
  if (!C.puntos?.length || !v || !ci) falla('fe necesita "puntos", "versiculo" y "cierre"');
  D.t.golpe = ancla(g.golpe);
  let cursor = 0;
  const puntos = C.puntos.map((p) => { const t = ancla(p.desde, cursor); cursor = t; return { t }; });
  const tVerso = ancla(v.desde, cursor), tCierre = ancla(ci.desde, tVerso);
  puntos.forEach((p, k) => { p.out = +((k + 1 < puntos.length ? puntos[k + 1].t : tVerso) - 0.5).toFixed(3); });
  const vPal = v.texto.split(/\s+/).filter(Boolean);
  const i0 = idxEn(tVerso);
  const versoPal = vPal.map((_, k) => P[i0 + k] || P[P.length - 1]);
  const fin = versoPal[versoPal.length - 1].e;
  D.t.puntos = puntos;
  D.t.verso = { t: tVerso, palabras: versoPal, ref: v.ref_desde ? ancla(v.ref_desde, tVerso) : fin + 0.6, fin, out: +(tCierre - 0.55).toFixed(3) };
  const tGrande = ancla(ci.palabra_grande || ci.grande, tCierre);
  D.t.cierre = { t: tCierre, grande: tGrande, grande_fin: ancla(ci.palabra_grande || ci.grande, tCierre, "e") };
  D.t.firma = +(P[P.length - 1].e - 0.06).toFixed(3);
  const salto = v.salto_tras || Math.ceil(vPal.length / 2);
  H.verso = vPal.map((w, k) => `${k === salto ? "<br />" : k ? " " : ""}<span class="vw" id="v${k}">${esc(w)}</span>`).join("");
  H.puntos = C.puntos.map((p, k) => {
    const largo = Math.max(...String(p.titulo).split("\n").map((l) => l.length), p.titulo_oro ? p.titulo_oro.length : 0);
    const tam = p.tam || (largo <= 10 ? 124 : largo <= 14 ? 112 : 104);
    return `        <div id="p${k}" class="scene">
          <div class="numeral goldtxt" id="p${k}-n"><span>${esc(p.numeral)}</span></div>
          <div class="rule" id="p${k}-r" style="top: 740px"></div>
          <div class="h1" id="p${k}-t" style="top: 790px; font-size: ${tam}px">${lineas(p.titulo)}${p.titulo_oro ? `<br /><span class="goldtxt">${esc(p.titulo_oro)}</span>` : ""}</div>
        </div>`;
  }).join("\n");
  const omitir = C.subtitulos?.omitir || [[tVerso - 0.1, dur + 1]];
  const sub = subtitulos([...puntos.map((p) => p.t), tVerso, tCierre], omitir, null);
  Object.assign(D, { grupos: sub.grupos, apaga: sub.apaga }); H.subtitulos = sub.html;
  C.gancho = { tam: 150, ...g };
} else if (tipo === "dinero") {
  const f = C.fecha, cf = C.cifra, ma = C.malo, bu = C.bueno, ej = C.ejemplo, ci = C.cierre, ga = C.gancho || {};
  if (!f || !cf || !ma || !bu || !ej || !ci) falla('dinero necesita "gancho", "fecha", "cifra", "malo", "bueno", "ejemplo" y "cierre"');
  const t1 = ancla(f.desde), t2 = ancla(ma.desde, t1), t3 = ancla(bu.desde, t2), t4 = ancla(ej.desde, t3), t5 = ancla(ci.desde, t4);
  const starts = [0, t1, t2, t3, t4, t5];
  D.t.esc = starts.map((s, k) => ({ in: k ? +(s - 0.15).toFixed(3) : 0, out: k < 5 ? +(starts[k + 1] - 0.31).toFixed(3) : dur }));
  Object.assign(D.t, {
    gancho_golpe: ancla(ga.golpe), dia: ancla(f.dia_en ?? f.dia, t1), anio: ancla(f.anio_en ?? f.anio, t1),
    cifra_entra: ancla(cf.entra, t1), cifra_golpe: ancla(cf.golpe, t1),
    malo: ancla(ma.en, t2), chips: (ma.chips || []).map((c) => ancla(c.en, t2)),
    bueno: ancla(bu.en, t3), check: ancla(bu.check_en, t3),
    monto: ancla(ej.monto_en, t4), flecha: ancla(ej.flecha_en, t4), resultado: ancla(ej.resultado_en, t4), abajo: ancla(ej.abajo_en, t4),
    cierre1: ancla(ci.linea1_en ?? t5, t5), cierre2: ancla(ci.linea2_en, t5), cierre3: ancla(ci.linea3_en, t5),
  });
  D.t.firma = +(P[P.length - 1].e + 0.18).toFixed(3);
  const suf = cf.sufijo ?? "%";
  D.cifra = { valor: Number(cf.valor), sufijo: suf, decimales: cf.decimales ?? 1, final: cf.final ?? cf.valor + suf };
  D.ejemplo = { monto: Number(ej.monto), prefijo: ej.prefijo ?? "$", sufijo: ej.sufijo ?? "" };
  D.color_activa = C.subtitulos?.color_activa || "#FFE45C";
  cf.inicio = "0" + suf; ej.inicio = D.ejemplo.prefijo + "0" + D.ejemplo.sufijo;
  H.gancho = (ga.lineas || []).map(esc).join("<br />");
  H.chips = (ma.chips || []).map((c, k) => `<span id="d2-c${k + 1}" class="chip">${esc(c.texto)}</span>`).join("");
  const sub = subtitulos(starts.slice(1), C.subtitulos?.omitir || [], D.t.firma);
  Object.assign(D, { grupos: sub.grupos, apaga: sub.apaga }); H.subtitulos = sub.html;
} else {
  // casa: los mensajes llevan las palabras en orden; cada palabra del texto usa un tiempo de "palabras"
  const M = C.mensajes || [];
  let k = 0;
  const msgs = [];
  H.mensajes = M.map((m, j) => {
    const id = "m" + (j + 1);
    const ls = String(m.texto).split("\n").map((l) => l.split(/\s+/).filter(Boolean));
    const first = k;
    const cuerpo = ls.map((l) => l.map((w) => `<span class="w" data-w="${k++}">${esc(w)}</span>`).join(" ")).join("<br />");
    msgs.push([id, m.de === "b" ? "b" : "a", first, k - 1]);
    return `              <div id="${id}" class="msg ${m.de === "b" ? "b" : "a"}" data-lines="${ls.length}">${cuerpo}${m.emoji ? ` <span class="e">${esc(m.emoji)}</span>` : ""}<span class="t" data-layout-ignore>${esc(m.hora || "")}</span></div>`;
  }).join("\n");
  if (k !== P.length) falla(`Los mensajes tienen ${k} palabras pero "palabras" trae ${P.length}: deben coincidir una a una.`);
  D.msgs = msgs; D.ultimo = msgs[msgs.length - 1][0];
  const mo = C.momentos || {};
  D.t = {
    reaccion: ancla(C.reaccion?.en ?? P[P.length - 1].e + 0.02), gancho_sale: ancla(C.gancho?.sale ?? 2.0),
    zoom: ancla(mo.zoom), zoom_fin: ancla(mo.zoom_fin), temblor: ancla(mo.temblor), final: ancla(mo.final ?? P[P.length - 1].e - 0.1),
  };
  for (const [kk, vv] of Object.entries(D.t)) if (vv == null) falla(`casa: falta momentos.${kk}`);
  H.gancho = (C.gancho?.lineas || []).map(esc).join("<br />");
}

// ---------- llenar la plantilla ----------
const datos = { ...C, dur, html: H };
const busca = (ruta) => ruta.split(".").reduce((o, k) => (o == null ? undefined : o[k]), datos);
let html = fs.readFileSync(path.join(dirPlantilla, "plantilla.html"), "utf8");
html = html.replace("/*DATOS*/", JSON.stringify(D).replace(/</g, "\\u003c"));
html = html.replace(/\{\{\{([\w.]+)\}\}\}/g, (_, r) => { const v = busca(r); if (v == null) falla(`Falta ${r}`); return v; });
html = html.replace(/\{\{([\w.]+)\}\}/g, (_, r) => { const v = busca(r); if (v == null) falla(`Falta el texto "${r}" en el JSON`); return esc(v); });
fs.writeFileSync(path.join(proyecto, "index.html"), html);
console.log(`\n✓ Proyecto armado: ${proyecto}  (${tipo}, ${dur} s, ${P.length} palabras)`);

// ---------- revisar y renderizar ----------
const chk = corre("npx", ["--yes", HF, "check", `"${proyecto}"`, "--json"], { captura: true, sigue: true });
try {
  const j = JSON.parse(chk.stdout.slice(chk.stdout.indexOf("{")));
  const secs = Object.values(j).filter((v) => v && typeof v === "object" && Array.isArray(v.findings));
  const errores = secs.flatMap((v) => v.findings).filter((x) => x.severity === "error");
  const avisos = secs.reduce((n, v) => n + (v.warningCount || 0), 0);
  console.log(`  check: ${j.ok && !errores.length ? "ok" : "CON ERRORES"} (${errores.length} errores, ${avisos} avisos)`);
  errores.forEach((e) => console.log("   - " + (e.message || JSON.stringify(e))));
  if (j.error) falla(`hyperframes: ${j.error.message || j.error.code}`);
} catch { console.log("  check:\n" + (chk.stdout || "") + (chk.stderr || "")); }
if (args["solo-armar"]) process.exit(0);

fs.mkdirSync(path.dirname(salida), { recursive: true });
corre("npx", ["--yes", HF, "render", `"${proyecto}"`, "-o", `"${salida}"`, "--crf", String(crf), "--quiet"]);
const mb = fs.statSync(salida).size / 1048576;
console.log(`\n✓ Listo: ${salida}  (${mb.toFixed(1)} MB, ${dur} s)`);
if (mb > 25) console.log("  Ojo: pesa más de 25 MB; prueba con --crf 24 o 26.");
