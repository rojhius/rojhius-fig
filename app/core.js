'use strict';
/* Rojhius Fig · modelo del documento: árbol, matrices, auto layout, componentes, historial */
const uid = (p = 'n') => p + Math.random().toString(36).slice(2, 9) + (uid.c = (uid.c || 0) + 1).toString(36);
const clone = o => structuredClone(o);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round(n * 100) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CONT = new Set(['frame', 'group', 'component', 'instance']);
const isFrame = n => n && (n.type === 'frame' || n.type === 'component' || n.type === 'instance');

const S = { doc: null, page: null, sel: [], zoom: 1, px: 0, py: 0, tool: 'move', hover: null, edit: null, textEdit: null, open: new Set(), mode: 'design', fileId: null, filePath: null, rulers: false, pixel: true };
let byId = new Map(), parentOf = new Map(), mains = new Map();
const page = () => S.doc.pages.find(p => p.id === S.page) || S.doc.pages[0];
const get = id => byId.get(id);
const par = n => parentOf.get(n.id) || null;
const sibs = n => (par(n) || page()).children;
const selNodes = () => S.sel.map(get).filter(Boolean);

/* ---------- fábrica ---------- */
const solid = (color, opacity = 1) => ({ type: 'solid', color, opacity, visible: true });
const NAMES = { frame: 'Marco', group: 'Grupo', rect: 'Rectángulo', ellipse: 'Elipse', line: 'Línea', path: 'Trazado', text: 'Texto', polygon: 'Polígono', star: 'Estrella', component: 'Componente', instance: 'Copia' };
function mk(type, o = {}) {
  const n = { id: uid(), type, name: NAMES[type], x: 0, y: 0, w: 100, h: 100, rot: 0, opacity: 1, visible: true, locked: false, fills: [], strokes: [], strokeW: 1, strokeAlign: 'inside', effects: [], blend: 'normal', ch: 'left', cv: 'top' };
  if (type === 'frame' || type === 'component') Object.assign(n, { children: [], clip: type === 'frame', radius: [0, 0, 0, 0], fills: [solid('#ffffff')] });
  if (type === 'group') n.children = [];
  if (type === 'rect') Object.assign(n, { radius: [0, 0, 0, 0], fills: [solid('#d9d2dd')] });
  if (['ellipse', 'polygon', 'star'].includes(type)) n.fills = [solid('#d9d2dd')];
  if (type === 'polygon') n.points = 3;
  if (type === 'star') { n.points = 5; n.inner = .45; }
  if (type === 'line') Object.assign(n, { h: 0, strokes: [solid('#24122e')], strokeAlign: 'center' });
  if (type === 'path') Object.assign(n, { subs: [], strokes: [solid('#24122e')], strokeAlign: 'center' });
  if (type === 'text') Object.assign(n, { text: '', font: 'Inter', size: 16, weight: 400, lh: 1.3, ls: 0, align: 'left', valign: 'top', auto: 'w', fills: [solid('#24122e')] });
  return Object.assign(n, o);
}
function newDoc(name = 'Sin título') {
  const p = { id: uid('p'), name: 'Página 1', bg: '#e9e4ec', children: [], guides: { v: [], h: [] } };
  return { v: 1, name, pages: [p], colors: [], texts: [], images: {} };
}

/* ---------- matrices ---------- */
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const inv = m => { const d = m[0] * m[3] - m[1] * m[2] || 1e-9; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
const ap = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
const ID = [1, 0, 0, 1, 0, 0];
function localM(n) {
  const cx = n.x + n.w / 2, cy = n.y + n.h / 2, a = (n.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), fx = n.fx ? -1 : 1, fy = n.fy ? -1 : 1;
  const A = c * fx, B = s * fx, C = -s * fy, D = c * fy;
  return [A, B, C, D, cx - A * n.w / 2 - C * n.h / 2, cy - B * n.w / 2 - D * n.h / 2];
}
function worldM(n) { let m = localM(n), p = par(n); while (p) { m = mul(localM(p), m); p = par(p); } return m; }
const parentM = n => { const p = par(n); return p ? worldM(p) : ID; };
const corners = (m, w, h) => [ap(m, 0, 0), ap(m, w, 0), ap(m, w, h), ap(m, 0, h)];
function boxOf(pts) { let a = 1 / 0, b = 1 / 0, c = -1 / 0, d = -1 / 0; for (const p of pts) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y); } return { x: a, y: b, w: c - a, h: d - b }; }
const wbox = n => boxOf(corners(worldM(n), n.w, n.h));
const wboxAll = ns => boxOf(ns.flatMap(n => corners(worldM(n), n.w, n.h)));
const angleOf = m => Math.atan2(m[1], m[0]) * 180 / Math.PI;
/* coloca un nodo de modo que su centro mundial sea c, dentro del padre p */
function placeCenter(n, c, p) { const q = ap(inv(p ? worldM(p) : ID), c.x, c.y); n.x = q.x - n.w / 2; n.y = q.y - n.h / 2; }

/* ---------- recorrido e índice ---------- */
function walk(list, f, p = null) { for (const n of list) { f(n, p); if (n.children) walk(n.children, f, n); } }
function index() {
  byId = new Map(); parentOf = new Map(); mains = new Map();
  walk(page().children, (n, p) => { byId.set(n.id, n); if (p) parentOf.set(n.id, p); });
  for (const pg of S.doc.pages) walk(pg.children, n => { if (n.type === 'component') mains.set(n.id, n); });
}
const topInst = n => { let r = null, k = n; while (k) { if (k.type === 'instance') r = k; k = par(k); } return r; };
const inInst = n => { const t = topInst(n); return t && t !== n ? t : null; };
const within = (n, anc) => { while (n) { if (n === anc) return true; n = par(n); } return false; };
function mark(n, ...keys) { const t = topInst(n); if (!t) return; const k = t === n ? 'root' : n.src; t.ov = t.ov || {}; const o = t.ov[k] = t.ov[k] || {}; for (const q of keys) o[q] = clone(n[q]); }

/* ---------- texto ---------- */
const mctx = document.createElement('canvas').getContext('2d');
let tcache = new Map();
const fontCss = n => `${n.italic ? 'italic ' : ''}${n.weight} ${n.size}px "${String(n.font).replace(/"/g, '')}"`;
const tcase = (n, s) => n.tcase === 'upper' ? s.toUpperCase() : n.tcase === 'lower' ? s.toLowerCase() : s;
function textLayout(n) {
  const wrap = n.auto === 'w' ? 0 : n.w, k = [n.text, fontCss(n), n.ls, n.lh, wrap, n.tcase].join('|');
  let r = tcache.get(k); if (r) return r;
  mctx.font = fontCss(n); mctx.letterSpacing = (n.ls || 0) + 'px';
  const W = s => mctx.measureText(s).width, lines = [];
  for (const para of tcase(n, n.text || '').split('\n')) {
    if (!wrap || W(para) <= wrap + .01) { lines.push(para); continue; }
    let cur = '';
    for (const word of para.split(/(?<=\s)/)) {
      if (cur && W((cur + word).trimEnd()) > wrap) { lines.push(cur.trimEnd()); cur = ''; }
      if (W(word.trimEnd()) > wrap) { for (const ch of word) { if (cur && W(cur + ch) > wrap) { lines.push(cur); cur = ''; } cur += ch; } } else cur += word;
    }
    lines.push(cur);
  }
  const m = mctx.measureText('Hg'), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent, L = n.size * n.lh;
  r = { lines, w: Math.max(1, ...lines.map(W)), h: L * lines.length, L, base: (L - asc - desc) / 2 + asc };
  if (tcache.size > 4000) tcache.clear(); tcache.set(k, r); return r;
}
function fitText(n) {
  if (n.auto === 'fixed') return; const t = textLayout(n);
  if (n.auto === 'w') { const w = Math.ceil(t.w * 100) / 100, d = w - n.w; if (n.align === 'center') n.x -= d / 2; else if (n.align === 'right') n.x -= d; n.w = w; }
  n.h = r2(t.h);
}

/* ---------- tamaño y restricciones ---------- */
function resizeNode(n, w, h) {
  const ow = n.w, oh = n.h; w = Math.max(n.type === 'line' ? 0 : .01, w); h = n.type === 'line' ? 0 : Math.max(.01, h);
  if (ow === w && oh === h) return; n.w = w; n.h = h; const sx = ow ? w / ow : 1, sy = oh ? h / oh : 1;
  if (n.type === 'path') for (const s of n.subs) for (const p of s.pts) { p.x *= sx; p.y *= sy; if (p.i) { p.i[0] *= sx; p.i[1] *= sy; } if (p.o) { p.o[0] *= sx; p.o[1] *= sy; } }
  if (n.type === 'group') for (const c of n.children) { c.x *= sx; c.y *= sy; resizeNode(c, c.w * sx, c.h * sy); }
  else if (n.children) for (const c of n.children) if (!inFlow(n, c)) {
    let x = c.x, y = c.y, cw = c.w, ch = c.h; const dw = w - ow, dh = h - oh;
    if (c.ch === 'right') x += dw; else if (c.ch === 'center') x += dw / 2; else if (c.ch === 'both') cw = Math.max(1, cw + dw); else if (c.ch === 'scale') { x *= sx; cw *= sx; }
    if (c.cv === 'bottom') y += dh; else if (c.cv === 'center') y += dh / 2; else if (c.cv === 'both') ch = Math.max(1, ch + dh); else if (c.cv === 'scale') { y *= sy; ch *= sy; }
    c.x = x; c.y = y; if (c.type === 'text' && cw !== c.w && c.auto === 'w') c.auto = 'h'; resizeNode(c, cw, ch);
  }
}
const inFlow = (n, c) => !!n.layout && !c.abs && !c._drag && c.visible;
function layoutNode(n) {
  if (n.type === 'text') return fitText(n);
  if (!n.children) return;
  for (const c of n.children) layoutNode(c);
  if (n.type === 'group') return fitGroup(n);
  const L = n.layout; if (!L) return;
  const kids = n.children.filter(c => inFlow(n, c)); if (!kids.length) return;
  for (const ax of ['w', 'h']) {
    const main = (L.dir === 'h') === (ax === 'w'), A = ax === 'w' ? L.pl : L.pt, B = ax === 'w' ? L.pr : L.pb, sk = ax === 'w' ? 'sw' : 'sh', hug = n[sk] === 'hug';
    const fills = kids.filter(c => c[sk] === 'fill'), set = (c, v) => { v = Math.max(1, v); if (Math.abs(c[ax] - v) < .005) return; if (c.type === 'text' && ax === 'w' && c.auto === 'w') c.auto = 'h'; resizeNode(c, ax === 'w' ? v : c.w, ax === 'h' ? v : c.h); layoutNode(c); };
    if (main) {
      const gaps = L.gap * (kids.length - 1), fixed = kids.reduce((a, c) => a + (c[sk] === 'fill' && !hug ? 0 : c[ax]), 0);
      if (hug) n[ax] = fixed + gaps + A + B; else for (const c of fills) set(c, (n[ax] - A - B - gaps - fixed) / fills.length);
    } else { if (hug) n[ax] = Math.max(...kids.map(c => c[ax])) + A + B; for (const c of fills) set(c, n[ax] - A - B); }
  }
  const H = L.dir === 'h', m = H ? 'w' : 'h', x = H ? 'h' : 'w', mp = H ? 'x' : 'y', xp = H ? 'y' : 'x', a = H ? L.pl : L.pt, b = H ? L.pr : L.pb, c0 = H ? L.pt : L.pl, c1 = H ? L.pb : L.pr;
  const tot = kids.reduce((s, c) => s + c[m], 0), free = n[m] - a - b - tot; let gap = L.gap, p = a;
  if (L.just === 'between' && kids.length > 1) gap = Math.max(0, free / (kids.length - 1));
  else { const f = free - gap * (kids.length - 1); if (L.just === 'center') p += f / 2; else if (L.just === 'end') p += f; }
  for (const c of kids) { c[mp] = p; p += c[m] + gap; const f = n[x] - c0 - c1 - c[x]; c[xp] = c0 + (L.align === 'center' ? f / 2 : L.align === 'end' ? f : 0); }
}
function rebase(n, b) { // nueva caja local b para grupo o trazado, sin mover lo dibujado
  if (Math.abs(b.x) < 1e-6 && Math.abs(b.y) < 1e-6 && Math.abs(b.w - n.w) < 1e-6 && Math.abs(b.h - n.h) < 1e-6) return false;
  const c = ap(localM(n), b.x + b.w / 2, b.y + b.h / 2); n.w = b.w; n.h = b.h; n.x = c.x - b.w / 2; n.y = c.y - b.h / 2; return true;
}
function fitGroup(n) {
  if (!n.children.length) return; const b = boxOf(n.children.flatMap(c => corners(localM(c), c.w, c.h)));
  if (rebase(n, b)) for (const c of n.children) { c.x -= b.x; c.y -= b.y; }
}
const pel = document.createElementNS('http://www.w3.org/2000/svg', 'path');
addEventListener('DOMContentLoaded', () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'); s.append(pel); document.body.append(s); });
function fitPath(n) {
  pel.setAttribute('d', subsD(n.subs)); const b = pel.getBBox(), q = { x: b.x, y: b.y, w: b.width || .01, h: b.height || .01 };
  rebase(n, q); for (const s of n.subs) for (const p of s.pts) { p.x -= q.x; p.y -= q.y; }
}
function subsD(subs) {
  let d = ''; for (const s of subs) {
    const P = s.pts; if (!P.length) continue; d += `M${r2(P[0].x)} ${r2(P[0].y)}`;
    const seg = (a, b) => { if (!a.o && !b.i) return `L${r2(b.x)} ${r2(b.y)}`; const o = a.o || [0, 0], i = b.i || [0, 0]; return `C${r2(a.x + o[0])} ${r2(a.y + o[1])} ${r2(b.x + i[0])} ${r2(b.y + i[1])} ${r2(b.x)} ${r2(b.y)}`; };
    for (let i = 1; i < P.length; i++) d += seg(P[i - 1], P[i]); if (s.closed && P.length > 1) d += seg(P[P.length - 1], P[0]) + 'Z';
  } return d;
}

/* ---------- componentes ---------- */
const ROOTP = ['fills', 'strokes', 'strokeW', 'strokeAlign', 'dash', 'radius', 'effects', 'opacity', 'clip', 'layout', 'blend', 'sw', 'sh'];
function buildKid(c, inst) {
  const n = { ...clone({ ...c, children: undefined }), id: inst.id + ':' + c.id, src: c.id }; delete n.children;
  if (c.children) n.children = c.children.map(k => buildKid(k, inst));
  const o = inst.ov && inst.ov[c.id]; if (o) { const q = clone(o); if ('w' in q || 'h' in q) { resizeNode(n, q.w ?? n.w, q.h ?? n.h); } Object.assign(n, q); }
  return n;
}
function syncInst(i) {
  const m = mains.get(i.main); if (!m) return; const o = (i.ov && i.ov.root) || {};
  for (const k of ROOTP) if (!(k in o)) { if (m[k] === undefined) delete i[k]; else i[k] = clone(m[k]); } else i[k] = clone(o[k]);
  const w = 'w' in o ? o.w : m.w, h = 'h' in o ? o.h : m.h; i.w = m.w; i.h = m.h;
  i.children = m.children.map(c => buildKid(c, i)); resizeNode(i, w, h);
}
function eachInst(list, f) { for (const n of list) { if (n.type === 'instance') f(n); else if (n.children) eachInst(n.children, f); } }
function reId(n, map = new Map()) {
  const q = clone(n);
  const go = k => { const o = k.id; k.id = uid(); map.set(o, k.id); delete k._drag; if (k.type !== 'instance' && k.children) k.children.forEach(go); };
  if (q.src) { unSrc(q); } go(q);
  if (q.type === 'component') { const i = { ...q, type: 'instance', main: n.id, ov: {}, children: [] }; for (const k of ['vs', 'vn', 'hv', 'pv', 'off']) delete i[k]; return i; }
  return q;
}
/* convierte nodos que salen de una copia en nodos normales, conservando los cambios propios */
function unSrc(n, ov = {}) {
  const src = n.src; delete n.src;
  if (n.type === 'instance') { const pre = src + ':'; n.ov = n.ov || {}; for (const k in ov) if (k === src) n.ov.root = { ...n.ov.root, ...ov[k] }; else if (k.startsWith(pre)) n.ov[k.slice(pre.length)] = { ...n.ov[k.slice(pre.length)], ...ov[k] }; return; }
  if (n.children) n.children.forEach(c => unSrc(c, ov));
}
function detach(i) { const ov = i.ov || {}; i.children.forEach(c => unSrc(c, ov)); i.type = 'frame'; delete i.main; delete i.ov; walkNew(i.children); }
function walkNew(l) { for (const n of l) { n.id = uid(); if (n.type !== 'instance' && n.children) walkNew(n.children); } }
const usesMain = (n, id) => { let r = n.id === id || n.main === id; if (!r && n.main && mains.get(n.main)) r = usesMain(mains.get(n.main), id); if (!r && n.children) r = n.children.some(c => usesMain(c, id)); return r; };
/* ¿se puede meter n dentro de p? (evita ciclos de componentes) */
function canNest(n, p) { if (!p) return true; if (inInst(p) || p.type === 'instance') return false; for (let k = p; k; k = par(k)) { if (k === n) return false; if (k.type === 'component' && (usesMain(n, k.id) || n.type === 'component')) return false; } return true; }

/* ---------- proceso, historial ---------- */
function applyStyles(list) {
  const C = new Map(S.doc.colors.map(c => [c.id, c])), T = new Map(S.doc.texts.map(t => [t.id, t]));
  const f = a => { for (const q of a || []) if (q.sid) { const c = C.get(q.sid); if (c) { q.color = c.color; q.type = 'solid'; } else delete q.sid; } };
  walk(list, n => { f(n.fills); f(n.strokes); if (n.ts) { const t = T.get(n.ts); if (t) for (const k of TSP) n[k] = t[k]; else delete n.ts; } });
}
const TSP = ['font', 'size', 'weight', 'lh', 'ls'];
function process_(all) {
  const pages = all ? S.doc.pages : [page()];
  mains = new Map(); for (const pg of S.doc.pages) walk(pg.children, n => { if (n.type === 'component') mains.set(n.id, n); });
  for (let k = 0; k < (mains.size ? 3 : 1); k++) for (const pg of pages) { applyStyles(pg.children); if (mains.size) eachInst(pg.children, syncInst); pg.children.forEach(layoutNode); }
  index();
}
const H = { stack: [], i: -1, last: '' };
const snap = () => { const { images, ...d } = S.doc; return JSON.stringify(d, (k, v) => k === '_drag' ? undefined : v); };
function live() { process_(false); draw(); }
function commit() {
  process_(true); const s = snap();
  if (s !== H.last) { H.stack = H.stack.slice(0, H.i + 1); H.stack.push({ s, sel: [...S.sel], page: S.page }); if (H.stack.length > 120) H.stack.shift(); H.i = H.stack.length - 1; H.last = s; touched(); }
  S.sel = S.sel.filter(id => byId.has(id)); draw(); panels();
}
function resetHistory() { H.stack = []; H.i = -1; H.last = ''; }
function go(d) {
  const i = H.i + d; if (i < 0 || i >= H.stack.length) return; H.i = i; const e = H.stack[i], im = S.doc.images; S.doc = JSON.parse(e.s); S.doc.images = im; H.last = e.s;
  S.page = S.doc.pages.some(p => p.id === e.page) ? e.page : S.doc.pages[0].id; S.edit = null; index(); S.sel = e.sel.filter(k => byId.has(k)); touched(); draw(); panels();
}
/* aplica una propiedad a la selección (recordándola si está dentro de una copia) */
function setP(ns, o, keys) { for (const n of ns) { const v = typeof o === 'function' ? (o(n), keys) : (Object.assign(n, clone(o)), Object.keys(o)); mark(n, ...v); } }
