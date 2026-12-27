'use strict';
/* Rojhius Fig · lienzo: vista, herramientas, ratón, teclado y órdenes */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let stage, cv, ov, ta;
const toW = (x, y) => { const r = stage.getBoundingClientRect(); return { x: (x - r.left - S.px) / S.zoom, y: (y - r.top - S.py) / S.zoom }; };
const toS = p => ({ x: p.x * S.zoom + S.px, y: p.y * S.zoom + S.py });
let dq = false, vq = false;
function draw() { if (dq) return; dq = true; requestAnimationFrame(() => { dq = false; if (S.doc) paintAll(); }); }
function paintAll() {
  const c = mkCtx({ p: 'cv', edit: true, hide: S.textEdit }), body = kidsSvg(page().children, c);
  cv.innerHTML = `<defs>${c.defs.join('')}</defs><g id="world">${body}</g>`; stage.style.background = page().bg; applyView();
}
function view() { if (vq) return; vq = true; requestAnimationFrame(() => { vq = false; applyView(); }); }
function applyView() {
  const w = $('#world'); if (w) w.setAttribute('transform', `matrix(${S.zoom} 0 0 ${S.zoom} ${S.px} ${S.py})`);
  const z = $('#zoomv'); if (z) z.textContent = Math.round(S.zoom * 100) + '%'; overlay(); placeTa();
}
function zoomAt(z, sx, sy) { z = clamp(z, .02, 64); const r = stage.getBoundingClientRect(); sx ??= r.width / 2; sy ??= r.height / 2; S.px = sx - (sx - S.px) * z / S.zoom; S.py = sy - (sy - S.py) * z / S.zoom; S.zoom = z; view(); }
function zoomTo(b, max = 4) { if (!b || !isFinite(b.x)) { S.zoom = 1; S.px = stage.clientWidth / 2; S.py = stage.clientHeight / 2; return view(); } const W = stage.clientWidth, HH = stage.clientHeight, z = clamp(Math.min((W - (small() ? 40 : 150)) / Math.max(b.w, 1), (HH - 120) / Math.max(b.h, 1)), .02, max); S.zoom = z; S.px = W / 2 + (small() ? 0 : 20) - (b.x + b.w / 2) * z; S.py = HH / 2 - (b.y + b.h / 2) * z; view(); }
const fitAll = () => zoomTo(page().children.length ? wboxAll(page().children) : null, 1);

/* ---------- capa superpuesta ---------- */
const PULP = '#d92f5f', LEAF = '#2f8a4c';
const selColor = ns => ns.length && ns.every(n => n.type === 'component' || topInst(n)) ? LEAF : PULP;
const ptsS = n => corners(worldM(n), n.w, n.h).map(toS);
const pg = (P, ex) => `<polygon points="${P.map(p => r2(p.x) + ',' + r2(p.y)).join(' ')}" fill="none" ${ex}/>`;
function overlay() {
  if (!S.doc) return; let s = ''; const ns = selNodes(), col = selColor(ns), z = S.zoom;
  for (const n of page().children) if (isFrame(n) && n.visible && !(n.vs && z < .5 && setOf(n)[0] !== n)) { const p = toS(ap(worldM(n), 0, 0)), sel = S.sel.includes(n.id), nm = n.type === 'component' && n.vs ? n.name + ' / ' + vname(n) : n.name, mx = Math.max(24, n.w * z); s += `<text class="flabel" data-label="${n.id}" x="${r2(p.x)}" y="${r2(p.y - 7)}" fill="${n.type === 'frame' ? (sel ? PULP : 'var(--label)') : LEAF}">${n.type === 'component' ? '● ' : n.type === 'instance' ? '○ ' : ''}${esc(nm.length * 6.4 > mx ? nm.slice(0, Math.max(2, Math.floor(mx / 6.6))) + '…' : nm)}</text>`; }
  if (z >= 10 && S.pixel) { const W = stage.clientWidth, HH = stage.clientHeight; let d = ''; for (let x = ((S.px % z) + z) % z; x < W; x += z) d += `M${r2(x)} 0V${HH}`; for (let y = ((S.py % z) + z) % z; y < HH; y += z) d += `M0 ${r2(y)}H${W}`; s += `<path d="${d}" stroke="#24122e" stroke-opacity=".09"/>`; }
  for (const x of page().guides.v) s += `<g data-guide="v:${x}" class="guide v"><path d="M${r2(x * z + S.px)} 0V${stage.clientHeight}" stroke="transparent" stroke-width="7"/><path d="M${r2(x * z + S.px)} 0V${stage.clientHeight}" stroke="#7b4bd1"/></g>`;
  for (const y of page().guides.h) s += `<g data-guide="h:${y}" class="guide h"><path d="M0 ${r2(y * z + S.py)}H${stage.clientWidth}" stroke="transparent" stroke-width="7"/><path d="M0 ${r2(y * z + S.py)}H${stage.clientWidth}" stroke="#7b4bd1"/></g>`;
  if (S.mode === 'proto') s += linksSvg();
  const hv = S.hover && get(S.hover); if (hv && !S.sel.includes(hv.id) && !S.drag) s += pg(ptsS(hv), `stroke="${selColor([hv])}" stroke-width="1.6"`);
  if (S.edit) s += editSvg();
  else if (ns.length && !S.textEdit) {
    const lite = S.drag && S.drag.kind === 'move';
    for (const n of ns) if (ns.length > 1 || lite) s += pg(ptsS(n), `stroke="${col}"`);
    if (!lite) {
      const one = ns.length === 1 ? ns[0] : null, P = one ? ptsS(one) : (b => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(q => toS({ x: q[0], y: q[1] })))(wboxAll(ns));
      if (one) { const pa = par(one); if (pa && pa.layout) s += pg(ptsS(pa), `stroke="${col}" stroke-dasharray="3 3" stroke-opacity=".7"`); }
      const can = !ns.some(n => n.locked || inInst(n));
      if (one && one.type === 'line') { if (can) for (const [i, p] of [[0, P[0]], [1, P[1]]]) s += `<circle data-h="end:${i}" cx="${p.x}" cy="${p.y}" r="5" fill="#fff" stroke="${col}" stroke-width="1.5" style="cursor:move"/>`; }
      else {
        s += pg(P, `stroke="${col}" stroke-width="1.3"`);
        if (can) {
          const rot = one ? angleOf(worldM(one)) : 0, M = [[-1, -1, P[0]], [1, -1, P[1]], [1, 1, P[2]], [-1, 1, P[3]]];
          for (const [hx, hy, p] of M) { const c = P.reduce((a, q) => ({ x: a.x + q.x / 4, y: a.y + q.y / 4 }), { x: 0, y: 0 }), l = Math.hypot(p.x - c.x, p.y - c.y) || 1; s += `<circle data-h="rot" cx="${r2(p.x + (p.x - c.x) / l * 11)}" cy="${r2(p.y + (p.y - c.y) / l * 11)}" r="9" fill="transparent" class="hrot"/>`; }
          const E = [[0, -1, P[0], P[1]], [1, 0, P[1], P[2]], [0, 1, P[2], P[3]], [-1, 0, P[3], P[0]]]; for (const [hx, hy, a, b] of E) s += `<path data-h="${hx}:${hy}" d="M${r2(a.x)} ${r2(a.y)}L${r2(b.x)} ${r2(b.y)}" stroke="transparent" stroke-width="8" style="cursor:${curs(hx, hy, rot)}"/>`;
          for (const [hx, hy, p] of M) s += `<rect data-h="${hx}:${hy}" x="${r2(p.x - 4)}" y="${r2(p.y - 4)}" width="8" height="8" rx="2" fill="#fff" stroke="${col}" stroke-width="1.3" style="cursor:${curs(hx, hy, rot)}"/>`;
          if (one && one.radius && one.w * z > 60 && one.h * z > 60 && ['rect', 'frame', 'component'].includes(one.type)) { const m = worldM(one), r = Math.max(one.radius[0], 13 / z), p = toS(ap(m, Math.min(r, one.w / 2), Math.min(r, one.h / 2))); s += `<circle data-h="radius" cx="${r2(p.x)}" cy="${r2(p.y)}" r="4" fill="#fff" stroke="${col}" stroke-width="1.3" style="cursor:pointer"/>`; }
        }
      }
      const b = boxOf(P), t = one ? `${r2(Math.round(one.w * 10) / 10)} × ${r2(Math.round(one.h * 10) / 10)}` : (q => `${Math.round(q.w)} × ${Math.round(q.h)}`)(wboxAll(ns)), w = t.length * 6.3 + 14; s += `<g pointer-events="none"><rect x="${r2(b.x + b.w / 2 - w / 2)}" y="${r2(b.y + b.h + 9)}" width="${r2(w)}" height="19" rx="9.5" fill="${col}"/><text x="${r2(b.x + b.w / 2)}" y="${r2(b.y + b.h + 22.5)}" text-anchor="middle" class="dim">${t}</text></g>`;
      if (S.mode === 'proto' && one) { const q = { x: (P[1].x + P[2].x) / 2, y: (P[1].y + P[2].y) / 2 }; s += `<g data-h="link" style="cursor:crosshair"><circle cx="${r2(q.x + 15)}" cy="${r2(q.y)}" r="9" fill="#4b2a9b"/><path d="M${r2(q.x + 11)} ${r2(q.y)}h8m-4 -4v8" stroke="#fff" stroke-width="1.6"/></g>`; }
    }
  }
  if (S.alt && ns.length && hv && !S.drag) s += measure(wboxAll(ns), wbox(hv));
  s += S.fxo || ''; if (S.pen) s += penSvg(); ov.innerHTML = s; rulers();
}
const curs = (hx, hy, rot) => { const a = ((Math.atan2(hy, hx) * 180 / Math.PI + rot) % 180 + 180) % 180, k = Math.round(a / 45) % 4; return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][k]; };
function measure(a, b) {
  let s = ''; const L = (x1, y1, x2, y2) => { const d = Math.round(Math.hypot(x2 - x1, y2 - y1)); if (!d) return; const p = toS({ x: x1, y: y1 }), q = toS({ x: x2, y: y2 }), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, w = String(d).length * 7 + 10; s += `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="#e8590c"/><rect x="${mx - w / 2}" y="${my - 9}" width="${w}" height="18" rx="5" fill="#e8590c"/><text x="${mx}" y="${my + 4}" text-anchor="middle" class="dim">${d}</text>`; };
  const ar = a.x + a.w, ab = a.y + a.h, br = b.x + b.w, bb = b.y + b.h, cx = a.x + a.w / 2, cy = a.y + a.h / 2;
  if (b.x >= ar) L(ar, cy, b.x, cy); else if (br <= a.x) L(br, cy, a.x, cy); else { L(Math.min(a.x, b.x), cy, Math.max(a.x, b.x), cy); L(Math.min(ar, br), cy, Math.max(ar, br), cy); }
  if (b.y >= ab) L(cx, ab, cx, b.y); else if (bb <= a.y) L(cx, bb, cx, a.y); else { L(cx, Math.min(a.y, b.y), cx, Math.max(a.y, b.y)); L(cx, Math.min(ab, bb), cx, Math.max(ab, bb)); } return s;
}
function linksSvg() {
  let s = ''; walk(page().children, n => { if (!n.link || !n.visible) return; const t = get(n.link.to); const a = wbox(n), p = toS({ x: a.x + a.w, y: a.y + a.h / 2 }), on = S.sel.includes(n.id) ? 1 : .55;
    if (!t) { s += `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="6" fill="#4b2a9b" fill-opacity="${on}"/>`; return; } const b = wbox(t), lf = b.x + b.w / 2 < a.x + a.w / 2 && b.x < a.x, q = toS({ x: b.x, y: b.y + Math.min(b.h / 2, 60) }), k = Math.max(50, Math.abs(q.x - p.x) / 2);
    s += `<path d="M${r2(p.x)} ${r2(p.y)}C${r2(p.x + k)} ${r2(p.y)} ${r2(q.x - k)} ${r2(q.y)} ${r2(q.x - 6)} ${r2(q.y)}" fill="none" stroke="#4b2a9b" stroke-opacity="${on}" stroke-width="2"/><path d="M${r2(q.x - 9)} ${r2(q.y - 5)}l8 5l-8 5z" fill="#4b2a9b" fill-opacity="${on}"/><circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="4" fill="#4b2a9b" fill-opacity="${on}"/>`; });
  const f = get(startId()); if (f) { const p = toS(ap(worldM(f), 0, 0)); s += `<g pointer-events="none"><rect x="${r2(p.x - 26)}" y="${r2(p.y - 2)}" width="22" height="22" rx="7" fill="#4b2a9b"/><path d="M${r2(p.x - 18)} ${r2(p.y + 4)}l8 5l-8 5z" fill="#fff"/></g>`; } return s;
}
const startId = () => { const P = page(); if (P.start && P.children.some(n => n.id === P.start)) return P.start; const f = P.children.filter(isFrame).sort((a, b) => a.x - b.x || a.y - b.y)[0]; return f && f.id; };
function rulers() {
  const R = $('#rulers'); R.hidden = !S.rulers; if (!S.rulers) return; const z = S.zoom, st = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(v => v * z >= 55) || 10000; let a = '', b = '';
  for (let v = Math.floor(-S.px / z / st) * st; v * z + S.px < stage.clientWidth; v += st) a += `<path d="M${r2(v * z + S.px)} 14v6" stroke="currentColor"/><text x="${r2(v * z + S.px + 3)}" y="11">${v}</text>`;
  for (let v = Math.floor(-S.py / z / st) * st; v * z + S.py < stage.clientHeight; v += st) { const y = r2(v * z + S.py); b += `<path d="M14 ${y}h6" stroke="currentColor"/><text transform="translate(11 ${y - 3}) rotate(-90)">${v}</text>`; } $('#rh').innerHTML = a; $('#rv').innerHTML = b;
}

/* ---------- acierto y contenedores ---------- */
function chain(e) { const el = document.elementsFromPoint(e.clientX, e.clientY).find(x => cv.contains(x) && x.closest('[data-id]')); if (!el) return []; const r = []; let n = get(el.closest('[data-id]').dataset.id); while (n) { r.unshift(n); n = par(n); } return r; }
function pick(e, deep) {
  const C = chain(e); if (!C.length) return null; if (deep) return C[C.length - 1];
  for (const id of S.sel) { const s = get(id); if (!s) continue; const p = par(s); if (p) { const k = C.indexOf(p); if (k >= 0 && C[k + 1]) return C[k + 1]; } }
  return isFrame(C[0]) && C[0].type === 'frame' && C.length > 1 ? C[1] : C[0];
}
function contAt(w, skip = []) {
  const go = (list, best) => { for (let i = list.length - 1; i >= 0; i--) { const n = list[i]; if (!n.children || n.type === 'instance' || !n.visible || n.locked || skip.includes(n)) continue; const q = ap(inv(worldM(n)), w.x, w.y), inside = q.x >= 0 && q.y >= 0 && q.x <= n.w && q.y <= n.h; if (n.type === 'group') { const r = go(n.children, null); if (r) return r; } else if (inside) return go(n.children, n) || n; } return best; };
  return go(page().children, null);
}
const contOf = n => { let p = par(n); while (p && p.type === 'group') p = par(p); return p; };
function detachNode(n) { const l = sibs(n), i = l.indexOf(n); if (i >= 0) l.splice(i, 1); }
function reparent(n, p, idx) {
  const m = worldM(n), c = ap(m, n.w / 2, n.h / 2), op = par(n), ra = op ? angleOf(worldM(op)) : 0, rb = p ? angleOf(worldM(p)) : 0; detachNode(n); const l = p ? p.children : page().children;
  l.splice(idx ?? l.length, 0, n); placeCenter(n, c, p); n.rot = r2((n.rot || 0) + ra - rb); if (p) parentOf.set(n.id, p); else parentOf.delete(n.id);
}
function select(ids, add) { ids = ids.map(x => x.id || x); if (add) { for (const i of ids) S.sel = S.sel.includes(i) ? S.sel.filter(k => k !== i) : [...S.sel, i]; const N = selNodes(); S.sel = N.filter(n => !N.some(a => a !== n && within(n, a))).map(n => n.id); } else S.sel = ids; if (S.edit && !S.sel.includes(S.edit.id)) S.edit = null; overlay(); panels(); }

/* ---------- imanes ---------- */
function snapper(cont, skip, resize) {
  const L = (cont ? cont.children : page().children).filter(n => !skip.includes(n) && n.visible).map(wbox); if (cont) L.push(wbox(cont)); const xs = [], ys = [];
  for (const b of L) { xs.push([b.x, b], [b.x + b.w / 2, b], [b.x + b.w, b]); ys.push([b.y, b], [b.y + b.h / 2, b], [b.y + b.h, b]); } for (const v of page().guides.v) xs.push([v, null]); for (const v of page().guides.h) ys.push([v, null]);
  return (b, X, Y) => { // X, Y: coordenadas candidatas del objeto
    const t = 6 / S.zoom, f = (cand, list) => { let best = null; for (const c of cand) for (const [v, r] of list) { const d = v - c; if (Math.abs(d) < t && (!best || Math.abs(d) < Math.abs(best.d) - 1e-6)) best = { d, v, r }; } return best; }, bx = f(X, xs), by = f(Y, ys); let s = '';
    const nb = { x: b.x + (resize ? 0 : bx ? bx.d : 0), y: b.y + (resize ? 0 : by ? by.d : 0), w: b.w, h: b.h }, W = stage.clientWidth, HH = stage.clientHeight;
    if (bx) { const r = bx.r, a = r ? Math.min(r.y, nb.y) : -1e6, c = r ? Math.max(r.y + r.h, nb.y + nb.h) : 1e6, x = bx.v * S.zoom + S.px; s += `<path d="M${r2(x)} ${r2(clamp(a * S.zoom + S.py, 0, HH))}V${r2(clamp(c * S.zoom + S.py, 0, HH))}" stroke="#e8590c"/>`; }
    if (by) { const r = by.r, a = r ? Math.min(r.x, nb.x) : -1e6, c = r ? Math.max(r.x + r.w, nb.x + nb.w) : 1e6, y = by.v * S.zoom + S.py; s += `<path d="M${r2(clamp(a * S.zoom + S.px, 0, W))} ${r2(y)}H${r2(clamp(c * S.zoom + S.px, 0, W))}" stroke="#e8590c"/>`; }
    S.fxo = s; return { dx: bx ? bx.d : 0, dy: by ? by.d : 0 };
  };
}

/* ---------- arrastres ---------- */
function startMove(e, w0) {
  let ns = selNodes().filter(n => !n.locked && !inInst(n)); if (!ns.length) return; ns = [...ns].sort((a, b) => sibs(a).indexOf(a) - sibs(b).indexOf(b));
  let on = false, st, box0, snapF, tgt, ins = null, dup = false; const keepIn = ns.every(n => par(n) && par(n).type === 'group') && S.sel.length;
  const begin = () => { on = true; if (e.altKey) { dup = true; const cp = ns.map(n => { const q = reId(n); const l = sibs(n); l.splice(l.indexOf(n) + 1, 0, q); return q; }); index(); ns = cp; S.sel = cp.map(n => n.id); process_(false); ns = selNodes(); } st = ns.map(n => ap(worldM(n), n.w / 2, n.h / 2)); box0 = wboxAll(ns); tgt = contOf(ns[0]); snapF = snapper(tgt, ns); for (const n of ns) if (par(n) && par(n).layout && !n.abs) n._drag = true; };
  S.drag = {
    kind: 'move', move(ev, w) {
      if (!on) { if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return; begin(); } let dx = w.x - w0.x, dy = w.y - w0.y; if (ev.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0;
      if (!ev.ctrlKey && !keepIn) { let t = contAt(w, ns); while (t && !ns.every(n => canNest(n, t))) t = contOf(t); if (t !== tgt && !(tgt && ns.length && par(ns[0]) && par(ns[0]).type === 'group')) { for (const n of ns) { reparent(n, t); if (t && t.layout && !n.abs) n._drag = true; else delete n._drag; } tgt = t; index(); snapF = snapper(tgt, ns); } }
      S.fxo = ''; const auto = tgt && tgt.layout && ns.some(n => n._drag); const b = { ...box0, x: box0.x + dx, y: box0.y + dy }; if (!auto) { const q = snapF(b, [b.x, b.x + b.w / 2, b.x + b.w], [b.y, b.y + b.h / 2, b.y + b.h]); dx += q.dx; dy += q.dy; if (!q.dx && ev.shiftKey === false) dx = Math.round(box0.x + dx) - box0.x; if (!q.dy && ev.shiftKey === false) dy = Math.round(box0.y + dy) - box0.y; }
      ns.forEach((n, i) => placeCenter(n, { x: st[i].x + dx, y: st[i].y + dy }, par(n)));
      if (auto) { const q = ap(inv(worldM(tgt)), w.x, w.y), hz = tgt.layout.dir === 'h', K = tgt.children.filter(c => inFlow(tgt, c)); let i = K.findIndex(c => (hz ? q.x < c.x + c.w / 2 : q.y < c.y + c.h / 2)); ins = i < 0 ? null : K[i]; const g = tgt.layout.gap / 2, last = K[K.length - 1], v = ins ? (hz ? ins.x : ins.y) - g : last ? (hz ? last.x + last.w : last.y + last.h) + g : hz ? tgt.layout.pl : tgt.layout.pt, m = worldM(tgt), a = toS(hz ? ap(m, v, tgt.layout.pt) : ap(m, tgt.layout.pl, v)), z = toS(hz ? ap(m, v, tgt.h - tgt.layout.pb) : ap(m, tgt.w - tgt.layout.pr, v)); S.fxo = `<path d="M${a.x} ${a.y}L${z.x} ${z.y}" stroke="${PULP}" stroke-width="3" stroke-linecap="round"/>`; }
      live();
    }, up() { S.fxo = ''; if (!on) return false; const dr = ns.filter(n => n._drag); if (dr.length && tgt && tgt.layout) { for (const n of dr) detachNode(n); const i = ins ? tgt.children.indexOf(ins) : tgt.children.length; tgt.children.splice(i < 0 ? tgt.children.length : i, 0, ...dr); } for (const n of ns) delete n._drag; commit(); return true; }
  };
}
const RK = ['x', 'y', 'w', 'h', 'rot', 'children', 'subs', 'auto', 'sw', 'sh', 'size', 'radius', 'fx', 'fy'];
const keep = n => { const o = {}; for (const k of RK) if (k in n) o[k] = clone(n[k]); return o; };
function startResize(hx, hy, w0) {
  const ns = selNodes(), one = ns.length === 1 ? ns[0] : null, st = ns.map(keep), W = ns.map(worldM), box = wboxAll(ns), snapF = snapper(contOf(ns[0]), ns, true), PM = ns.map(parentM), P0 = one && parentM(one);
  S.drag = {
    kind: 'resize', move(ev, w) {
      ns.forEach((n, i) => Object.assign(n, clone(st[i]))); index(); S.fxo = '';
      if (one) {
        const o = st[0], flat = Math.abs(angleOf(W[0])) < .01 && !o.fx && !o.fy; let q = { ...w };
        if (flat) { const s = snapF({ x: Math.min(w.x, box.x), y: Math.min(w.y, box.y), w: box.w, h: box.h }, hx ? [w.x] : [], hy ? [w.y] : []); q.x += s.dx; q.y += s.dy; if (!s.dx) q.x = Math.round(q.x); if (!s.dy) q.y = Math.round(q.y); }
        const p = ap(inv(W[0]), q.x, q.y); let l = 0, r = o.w, t = 0, b = o.h; if (hx > 0) r = p.x; if (hx < 0) l = p.x; if (hy > 0) b = p.y; if (hy < 0) t = p.y; if (ev.altKey) { if (hx > 0) l = o.w - r; if (hx < 0) r = o.w - l; if (hy > 0) t = o.h - b; if (hy < 0) b = o.h - t; }
        if ((ev.shiftKey || one.ratio) && o.w && o.h) { const a = o.w / o.h; let nw = r - l, nh = b - t; if (hx && hy) { if (Math.abs(nw / a) > Math.abs(nh)) nh = Math.abs(nw / a) * Math.sign(nh || 1); else nw = Math.abs(nh * a) * Math.sign(nw || 1); if (hy > 0) b = t + nh; else t = b - nh; if (hx > 0) r = l + nw; else l = r - nw; } else if (hx) { nh = Math.abs(nw / a); t = o.h / 2 - nh / 2; b = o.h / 2 + nh / 2; } else { nw = Math.abs(nh * a); l = o.w / 2 - nw / 2; r = o.w / 2 + nw / 2; } }
        if (r < l) [l, r] = [r, l]; if (b < t) [t, b] = [b, t]; const nw = Math.max(1, r - l), nh = Math.max(1, b - t), c = ap(W[0], (l + r) / 2, (t + b) / 2), pc = ap(inv(P0), c.x, c.y);
        if (one.type === 'text') one.auto = hy || one.auto === 'fixed' ? 'fixed' : 'h'; if (hx && one.sw) one.sw = 'fixed'; if (hy && one.sh) one.sh = 'fixed'; resizeNode(one, nw, nh); one.x = pc.x - nw / 2; one.y = pc.y - nh / 2; if (flat) { one.x = r2(one.x); one.y = r2(one.y); }
      } else {
        let l = box.x, r = box.x + box.w, t = box.y, b = box.y + box.h; if (hx > 0) r = Math.max(l + 1, w.x); if (hx < 0) l = Math.min(r - 1, w.x); if (hy > 0) b = Math.max(t + 1, w.y); if (hy < 0) t = Math.min(b - 1, w.y); let sx = (r - l) / (box.w || 1), sy = (b - t) / (box.h || 1); if (ev.shiftKey && hx && hy) { sx = sy = Math.max(sx, sy); if (hx < 0) l = r - box.w * sx; if (hy < 0) t = b - box.h * sy; }
        ns.forEach((n, i) => { const c = ap(W[i], st[i].w / 2, st[i].h / 2), q = ap(inv(PM[i]), l + (c.x - box.x) * sx, t + (c.y - box.y) * sy); if (n.type === 'text' && sx !== 1) n.auto = 'h'; const nw = n.w * sx, nh = n.h * sy; resizeNode(n, nw, nh); n.x = q.x - nw / 2; n.y = q.y - n.h / 2; });
      }
      for (const n of ns) if (n.type === 'instance') mark(n, ...(hx ? ['w'] : []), ...(hy ? ['h'] : [])); live();
    }, up() { S.fxo = ''; commit(); return true; }
  };
}
function startRotate(w0) {
  const ns = selNodes(), b = wboxAll(ns), c = ns.length === 1 ? ap(worldM(ns[0]), ns[0].w / 2, ns[0].h / 2) : { x: b.x + b.w / 2, y: b.y + b.h / 2 }, a0 = Math.atan2(w0.y - c.y, w0.x - c.x), st = ns.map(n => ({ rot: n.rot || 0, c: ap(worldM(n), n.w / 2, n.h / 2) }));
  S.drag = { kind: 'rot', move(ev, w) { let d = (Math.atan2(w.y - c.y, w.x - c.x) - a0) * 180 / Math.PI; if (ns.length === 1) { let r = st[0].rot + d; r = ev.shiftKey ? Math.round(r / 15) * 15 : Math.round(r); d = r - st[0].rot; } else if (ev.shiftKey) d = Math.round(d / 15) * 15; const t = d * Math.PI / 180; ns.forEach((n, i) => { n.rot = r2(((st[i].rot + d + 180) % 360 + 360) % 360 - 180); const q = st[i].c, x = q.x - c.x, y = q.y - c.y; placeCenter(n, { x: c.x + x * Math.cos(t) - y * Math.sin(t), y: c.y + x * Math.sin(t) + y * Math.cos(t) }, par(n)); }); live(); }, up() { commit(); return true; } };
}
function startLineEnd(i) {
  const n = selNodes()[0], m = worldM(n), o = ap(m, i ? 0 : n.w, 0), pr = par(n) ? angleOf(worldM(par(n))) : 0;
  S.drag = { kind: 'end', move(ev, w) { let q = { x: Math.round(w.x), y: Math.round(w.y) }; let a = Math.atan2(q.y - o.y, q.x - o.x), l = Math.hypot(q.x - o.x, q.y - o.y); if (ev.shiftKey) a = Math.round(a / (Math.PI / 12)) * Math.PI / 12; setLine(n, i ? o : { x: o.x + Math.cos(a) * l, y: o.y + Math.sin(a) * l }, i ? { x: o.x + Math.cos(a) * l, y: o.y + Math.sin(a) * l } : o, pr); live(); }, up() { commit(); return true; } };
}
function setLine(n, a, b, pr = 0) { n.w = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); n.h = 0; n.fx = n.fy = false; n.rot = r2(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI - pr); placeCenter(n, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, par(n)); }
function startMarquee(e, w0, base) {
  let on = false; const keepS = e.shiftKey ? [...S.sel] : []; if (!e.shiftKey) S.sel = [];
  S.drag = { kind: 'marquee', move(ev, w) { if (!on && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return; on = true; const b = boxOf([w0, w]), hit = n => { const q = wbox(n); return n.visible && !n.locked && q.x < b.x + b.w && q.x + q.w > b.x && q.y < b.y + b.h && q.y + q.h > b.y; }, ins = n => { const q = wbox(n); return q.x >= b.x && q.y >= b.y && q.x + q.w <= b.x + b.w && q.y + q.h <= b.y + b.h; }; let r = [];
    for (const n of (base ? base.children : page().children)) { if (!hit(n)) continue; if (!base && n.type === 'frame' && n.children.length && !ins(n)) r.push(...n.children.filter(hit)); else r.push(n); } S.sel = [...new Set([...keepS, ...r.map(n => n.id)])]; const p = toS(b); S.fxo = `<rect x="${p.x}" y="${p.y}" width="${b.w * S.zoom}" height="${b.h * S.zoom}" fill="${PULP}" fill-opacity=".08" stroke="${PULP}"/>`; overlay(); },
    up() { S.fxo = ''; if (!on) { select(base ? [base] : keepS); return true; } select(S.sel); return true; } };
}
function startDraw(e, w0) {
  const T = S.tool, cont = contAt(w0); let n = null, snapF = snapper(cont, []); const q = snapF({ x: w0.x, y: w0.y, w: 0, h: 0 }, [w0.x], [w0.y]); w0 = { x: q.dx ? w0.x + q.dx : Math.round(w0.x), y: q.dy ? w0.y + q.dy : Math.round(w0.y) }; S.fxo = '';
  const type = T === 'arrow' ? 'line' : T, add = () => { n = mk(type, T === 'arrow' ? { name: 'Flecha', capB: 'arrow', strokeW: 2 } : {}); if (type === 'text') n.auto = 'h'; if (cont && cont.layout && type !== 'text') n.abs = false; (cont ? cont.children : page().children).push(n); index(); S.sel = [n.id]; };
  const pr = cont ? angleOf(worldM(cont)) : 0;
  S.drag = { kind: 'draw', move(ev, w) { if (!n) { if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return; add(); n._drag = true; } S.fxo = '';
    if (type === 'line') { let b = { x: Math.round(w.x), y: Math.round(w.y) }; if (ev.shiftKey) { const a = Math.round(Math.atan2(b.y - w0.y, b.x - w0.x) / (Math.PI / 12)) * Math.PI / 12, l = Math.hypot(b.x - w0.x, b.y - w0.y); b = { x: w0.x + Math.cos(a) * l, y: w0.y + Math.sin(a) * l }; } setLine(n, w0, b, pr); return live(); }
    const s = snapF({ x: Math.min(w.x, w0.x), y: Math.min(w.y, w0.y), w: Math.abs(w.x - w0.x), h: Math.abs(w.y - w0.y) }, [w.x], [w.y]); let x = s.dx ? w.x + s.dx : Math.round(w.x), y = s.dy ? w.y + s.dy : Math.round(w.y); if (ev.shiftKey) { const m = Math.max(Math.abs(x - w0.x), Math.abs(y - w0.y)); x = w0.x + m * Math.sign(x - w0.x || 1); y = w0.y + m * Math.sign(y - w0.y || 1); }
    let b = boxOf([w0, { x, y }]); if (ev.altKey) b = { x: w0.x - b.w, y: w0.y - b.h, w: b.w * 2, h: b.h * 2 }; n.w = Math.max(1, b.w); n.h = Math.max(1, b.h); n.rot = r2(-pr); placeCenter(n, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, cont); live(); },
    up() { S.fxo = ''; const click = !n; if (!n) { add(); if (type === 'text') { n.auto = 'w'; n.w = 1; n.h = 20; } else if (type === 'line') setLine(n, w0, { x: w0.x + 100, y: w0.y }, pr); if (type !== 'line') { n.rot = r2(-pr); placeCenter(n, { x: w0.x + n.w / 2, y: w0.y + n.h / 2 - (type === 'text' ? 10 : 0) }, cont); } } delete n._drag;
      if (type === 'frame' && !click) { const b = wbox(n); for (const c of [...(cont ? cont.children : page().children)]) if (c !== n && !(cont && cont.layout)) { const k = wbox(c); if (k.x >= b.x && k.y >= b.y && k.x + k.w <= b.x + b.w && k.y + k.h <= b.y + b.h) reparent(c, n); } }
      setTool('move'); if (type === 'text') { process_(false); editText(n.id); } else commit(); return true; } };
}

/* ---------- pluma, lápiz y edición de puntos ---------- */
function penDown(e, w) {
  if (!S.pen) { const c = contAt(w); S.pen = { cont: c, pts: [], cur: w }; } const P = S.pen, f = P.pts[0], z = S.zoom;
  if (P.pts.length > 1 && Math.hypot(f.x - w.x, f.y - w.y) * z < 9) { S.drag = { kind: 'pen', move(ev, q) { f.i = [f.x - q.x, f.y - q.y]; overlay(); }, up() { penEnd(true); return true; } }; return; }
  let p = { x: Math.round(w.x), y: Math.round(w.y) }; const l = P.pts[P.pts.length - 1]; if (e.shiftKey && l) { const a = Math.round(Math.atan2(p.y - l.y, p.x - l.x) / (Math.PI / 4)) * Math.PI / 4, d = Math.hypot(p.x - l.x, p.y - l.y); p = { x: r2(l.x + Math.cos(a) * d), y: r2(l.y + Math.sin(a) * d) }; } P.pts.push(p);
  S.drag = { kind: 'pen', move(ev, q) { const dx = q.x - p.x, dy = q.y - p.y; if (Math.hypot(dx, dy) * z < 4) return; p.o = [dx, dy]; p.i = [-dx, -dy]; overlay(); }, up() { overlay(); return true; } }; overlay();
}
function penEnd(closed) { const P = S.pen; S.pen = null; if (P && P.pts.length > 1) { const n = mk('path', { subs: [{ pts: P.pts, closed: !!closed }], w: 1, h: 1, strokeW: 2, fills: closed ? [solid('#d9d2dd')] : [], strokes: closed ? [] : [solid('#24122e')] }); addPath(n, P.cont); } setTool('move'); commit(); }
function addPath(n, cont) { // puntos en coordenadas de mundo → contenedor
  if (cont) { const m = inv(worldM(cont)), v = q => q && [m[0] * q[0] + m[2] * q[1], m[1] * q[0] + m[3] * q[1]]; for (const s of n.subs) for (const p of s.pts) { const q = ap(m, p.x, p.y); p.x = q.x; p.y = q.y; if (p.i) p.i = v(p.i); if (p.o) p.o = v(p.o); } } n.x = n.y = 0; n.w = n.h = 1; fitPath(n); if (cont && cont.layout) n.abs = true; (cont ? cont.children : page().children).push(n); S.sel = [n.id]; index();
}
function penSvg() { const P = S.pen, q = P.pts.map(p => ({ ...p, ...toS(p), i: p.i && p.i.map(v => v * S.zoom), o: p.o && p.o.map(v => v * S.zoom) })), l = q[q.length - 1]; let s = `<path d="${subsD([{ pts: q }])}" fill="none" stroke="${PULP}" stroke-width="2"/>`; if (l && !S.drag) { const c = toS(P.cur); s += `<path d="${subsD([{ pts: [l, { x: c.x, y: c.y }] }])}" fill="none" stroke="${PULP}" stroke-dasharray="4 3"/>`; } if (l && l.o) s += `<path d="M${l.x + l.i[0]} ${l.y + l.i[1]}L${l.x + l.o[0]} ${l.y + l.o[1]}" stroke="${PULP}"/>`; return s + q.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i ? 4 : 5}" fill="#fff" stroke="${PULP}" stroke-width="1.6"/>`).join(''); }
function pencilDown(w) { const c = contAt(w), P = [w]; S.drag = { kind: 'pencil', move(ev, q) { P.push(q); S.fxo = `<path d="M${P.map(p => { const s = toS(p); return r2(s.x) + ' ' + r2(s.y); }).join('L')}" fill="none" stroke="${PULP}" stroke-width="2"/>`; overlay(); }, up() { S.fxo = ''; if (P.length > 3) { const k = new paper.Path(P.map(p => [p.x, p.y])); k.simplify(3 / S.zoom / S.zoom * 2); addPath(mk('path', { name: 'Dibujo', strokeW: 3, subs: fromPaper(k) }), c); k.remove(); commit(); setTool('pencil'); } else overlay(); return true; } }; }
function editSvg() {
  const n = get(S.edit.id); if (!n) return ''; const m = worldM(n), T = (x, y) => toS(ap(m, x, y)); let s = pg(ptsS(n), `stroke="${PULP}" stroke-opacity=".35"`);
  n.subs.forEach((b, i) => b.pts.forEach((p, j) => { const a = T(p.x, p.y), on = S.edit.pt && S.edit.pt[0] === i && S.edit.pt[1] === j; if (on) for (const k of ['i', 'o']) { const h = p[k] || [0, 0]; if (!h[0] && !h[1]) continue; const q = T(p.x + h[0], p.y + h[1]); s += `<path d="M${a.x} ${a.y}L${q.x} ${q.y}" stroke="${PULP}"/><circle data-h="pt:${i}:${j}:${k}" cx="${q.x}" cy="${q.y}" r="4.5" fill="${PULP}" style="cursor:move"/>`; } s += `<circle data-h="pt:${i}:${j}:p" cx="${a.x}" cy="${a.y}" r="5" fill="${on ? PULP : '#fff'}" stroke="${on ? '#fff' : PULP}" stroke-width="1.6" style="cursor:move"/>`; })); return s;
}
function ptDown(i, j, k, e, w0) {
  const n = get(S.edit.id), P = n.subs[i].pts, p = P[j], M = inv(worldM(n)); S.edit.pt = [i, j];
  if (e.detail2 && k === 'p') { if (p.i || p.o) { delete p.i; delete p.o; } else { const a = P[(j - 1 + P.length) % P.length], b = P[(j + 1) % P.length], d = [(b.x - a.x) / 5, (b.y - a.y) / 5]; p.o = d; p.i = [-d[0], -d[1]]; } fitPath(n); mark(n, 'subs'); return commit(); }
  const o = { x: p.x, y: p.y }; S.drag = { kind: 'pt', move(ev, w) { const q = ap(M, w.x, w.y); if (k === 'p') { p.x = q.x; p.y = q.y; } else { p[k] = [q.x - p.x, q.y - p.y]; if (!ev.altKey) p[k === 'i' ? 'o' : 'i'] = [-p[k][0], -p[k][1]]; } draw(); }, up() { fitPath(n); mark(n, 'subs'); commit(); return true; } }; overlay();
}
function addPt(w) { // añade un punto sobre el trazado más cercano
  const n = get(S.edit.id), q = ap(inv(worldM(n)), w.x, w.y), k = new paper.CompoundPath(subsD(n.subs)), l = k.getNearestLocation(new paper.Point(q.x, q.y)); if (l && l.distance * S.zoom < 9) { l.path.divideAt(l); n.subs = fromPaper(k); fitPath(n); k.remove(); commit(); return true; } k.remove(); return false;
}
const fromPaper = it => (it.children || [it]).filter(p => p.segments && p.segments.length > 1).map(p => ({ closed: p.closed, pts: p.segments.map(s => { const o = { x: r2(s.point.x), y: r2(s.point.y) }; if (!s.handleIn.isZero()) o.i = [s.handleIn.x, s.handleIn.y]; if (!s.handleOut.isZero()) o.o = [s.handleOut.x, s.handleOut.y]; return o; }) }));
function toPaper(n) { if (n.children) { let r = null; for (const c of n.children) { const q = toPaper(c); if (!q) continue; r = r ? r.unite(q) : q; } return r; } if (n.type === 'text' || n.type === 'line') return null; const p = new paper.CompoundPath(shapeD(n)); p.fillRule = 'nonzero'; const m = worldM(n); p.transform(new paper.Matrix(...m)); return p; }
function boolean(op) {
  const ns = selNodes().filter(n => !inInst(n)).sort((a, b) => sibs(a).indexOf(a) - sibs(b).indexOf(b)); if (!ns.length || (ns.length < 2 && op !== 'flat')) return toast('Selecciona al menos dos formas'); const P = ns.map(toPaper); if (P.some(p => !p)) return toast('Solo funciona con formas, no con textos ni líneas');
  let r = P[0]; for (const q of P.slice(1)) r = r[{ unite: 'unite', subtract: 'subtract', intersect: 'intersect', exclude: 'exclude', flat: 'unite' }[op]](q); const src = op === 'subtract' ? ns[0] : ns[ns.length - 1], pa = par(ns[0]), i = sibs(ns[0]).indexOf(ns[0]), subs = fromPaper(r); if (!subs.length) return toast('El resultado queda vacío');
  let f = src; while (f.children && !(f.fills || []).length) f = f.children[0] || { fills: [] }; const n = mk('path', { name: { unite: 'Unión', subtract: 'Resta', intersect: 'Intersección', exclude: 'Exclusión', flat: 'Trazado' }[op], subs, rule: 'evenodd', fills: clone(f.fills || []), strokes: clone(f.strokes || []), strokeW: f.strokeW || 1, strokeAlign: f.strokeAlign || 'center', effects: clone(f.effects || []), opacity: f.opacity ?? 1 }); addPath(n, pa); if (pa && pa.layout) n.abs = false; ns.forEach(detachNode); detachNode(n); const l = pa ? pa.children : page().children; l.splice(Math.min(i, l.length), 0, n); paper.project.clear(); commit();
}
function importSvg(txt, name = 'SVG') {
  let it; try { it = paper.project.importSVG(txt, { expandShapes: true, insert: false, applyMatrix: true }); } catch { } if (!it) return null; const hex = c => c.type === 'gradient' ? null : c.toCSS(true);
  const F = c => { if (!c) return []; if (c.type !== 'gradient') return [solid(hex(c), c.alpha)]; const o = c.origin, d = c.destination; return [{ type: c.gradient.radial ? 'radial' : 'linear', angle: Math.atan2(d.y - o.y, d.x - o.x) * 180 / Math.PI, visible: true, opacity: 1, stops: c.gradient.stops.map((s, i, a) => ({ pos: s.offset ?? i / (a.length - 1 || 1), color: s.color.toCSS(true), op: s.color.alpha })) }]; };
  const go = k => { if (k.clipMask || !k.visible) return null; if (k.className === 'Path' || k.className === 'CompoundPath') { const subs = fromPaper(k); if (!subs.length) return null; const n = mk('path', { name: k.name || 'Trazado', subs, w: 1, h: 1, fills: F(k.fillColor), strokes: F(k.strokeColor), strokeW: k.strokeWidth || 1, rule: k.fillRule === 'evenodd' ? 'evenodd' : 'nonzero', opacity: k.opacity }); fitPath(n); return n; } if (k.children) { const c = k.children.map(go).filter(Boolean); if (!c.length) return null; if (c.length === 1) return c[0]; const g = mk('group', { name: k.name || name, children: c, w: 1, h: 1, opacity: k.opacity }); fitGroup(g); return g; } return null; }; const n = go(it); if (n) n.name = name; return n;
}

/* ---------- texto en el lienzo ---------- */
function editText(id) { const n = get(id); if (!n || n.type !== 'text') return; S.textEdit = id; S.sel = [id]; S.edit = null; ta.value = n.text; ta.hidden = false; draw(); panels(); placeTa(); ta.focus(); ta.select(); }
function placeTa() {
  if (!S.textEdit) return; const n = get(S.textEdit); if (!n) return; const t = textLayout(n), m = worldM(n), z = S.zoom, f = n.fills.find(q => q.visible !== false), off = n.auto === 'fixed' ? (n.valign === 'middle' ? (n.h - t.h) / 2 : n.valign === 'bottom' ? n.h - t.h : 0) : 0;
  Object.assign(ta.style, { transform: `matrix(${m[0] * z},${m[1] * z},${m[2] * z},${m[3] * z},${m[4] * z + S.px},${m[5] * z + S.py}) translateY(${off}px)`, width: (n.auto === 'w' ? n.w + n.size : n.w + .5) + 'px', marginLeft: n.auto === 'w' ? (n.align === 'center' ? -n.size / 2 : n.align === 'right' ? -n.size : 0) + 'px' : '0', height: t.h + 'px', font: fontCss(n), lineHeight: t.L + 'px', letterSpacing: (n.ls || 0) + 'px', textAlign: n.align, whiteSpace: n.auto === 'w' ? 'pre' : 'pre-wrap', color: f && f.type === 'solid' ? f.color : '#24122e', textTransform: n.tcase === 'upper' ? 'uppercase' : n.tcase === 'lower' ? 'lowercase' : 'none', outlineWidth: 1 / z + 'px' });
}
function endText() { if (!S.textEdit) return; const n = get(S.textEdit); S.textEdit = null; ta.hidden = true; ta.blur(); if (n && !n.text && !inInst(n)) { detachNode(n); S.sel = []; index(); } else if (n && /^Texto$/.test(n.name) && n.text) n.name = n.text.split('\n')[0].slice(0, 32); commit(); }

/* ---------- ratón ---------- */
let lastDown = { t: 0, x: 0, y: 0 };
function setTool(t) { if (S.pen && t !== 'pen') { S.pen = null; } S.tool = t; if (t !== 'move') S.edit = null; stage.dataset.tool = t; $$('#dock [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); overlay(); }
function onDown(e) {
  if (e.target === ta) return; closePop(); if (document.activeElement && document.activeElement !== document.body && document.activeElement !== ta) document.activeElement.blur(); if (S.textEdit) { endText(); }
  const w = toW(e.clientX, e.clientY), dbl = e.button === 0 && performance.now() - lastDown.t < 380 && Math.hypot(e.clientX - lastDown.x, e.clientY - lastDown.y) < 6; lastDown = { t: dbl ? 0 : performance.now(), x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId);
  if (e.button === 1 || S.space || (S.tool === 'hand' && e.button === 0)) { const px = S.px, py = S.py; stage.classList.add('grab'); S.drag = { kind: 'pan', move(ev) { S.px = px + ev.clientX - e.clientX; S.py = py + ev.clientY - e.clientY; view(); }, up() { stage.classList.remove('grab'); return true; } }; return e.preventDefault(); }
  if (e.button === 2) { const n = pick(e); if (n && !S.sel.some(i => { const s = get(i); return s && chain(e).includes(s); })) select([n]); else if (!n) select([]); return ctxMenu(e); } if (e.button) return;
  if (S.tool !== 'move' && small()) drawer(''); if (S.tool === 'pen') return penDown(e, w); if (S.tool === 'pencil') return pencilDown(w); if (S.tool !== 'move') return startDraw(e, w);
  const h = e.target.closest && e.target.closest('[data-h]'); if (h) { const k = h.dataset.h.split(':'); if (k[0] === 'pt') { e.detail2 = dbl; return ptDown(+k[1], +k[2], k[3], e, w); } if (dbl && k.length === 2 && selNodes()[0]?.type === 'text' && S.sel.length === 1) return editText(S.sel[0]); if (!dbl || k[0] === 'rot') { if (k[0] === 'rot') return startRotate(w); if (k[0] === 'end') return startLineEnd(+k[1]); if (k[0] === 'link') return startLink(); if (k[0] === 'radius') return startRadius(); return startResize(+k[0], +k[1], w); } }
  const g = e.target.closest && e.target.closest('[data-guide]'); if (g) return startGuide(...g.dataset.guide.split(':'));
  const lb = e.target.closest && e.target.closest('[data-label]'); if (lb) { const n = get(lb.dataset.label); if (dbl) return renameOnCanvas(n, e); if (!S.sel.includes(n.id) || e.shiftKey) select([n], e.shiftKey); return startMove(e, w); }
  if (S.edit) { if (dbl && addPt(w)) return; const n = get(S.edit.id); if (chain(e).includes(n)) { S.edit.pt = null; return overlay(); } S.edit = null; }
  const C = chain(e), n = pick(e, e.ctrlKey || e.metaKey);
  if (dbl && C.length) { const cur = get(S.sel[0]), k = cur ? C.indexOf(cur) : -1, t = k >= 0 ? C[k + 1] || C[k] : C[Math.min(1, C.length - 1)]; select([t]); if (t.type === 'text' && t === C[C.length - 1] && (t === cur || k >= 0)) return editText(t.id); if (t.type === 'path' && !inInst(t)) { S.edit = { id: t.id }; return overlay(); } return; }
  if (!n) return startMarquee(e, w, null);
  if (n === C[0] && n.type === 'frame' && n.children.length && !S.sel.includes(n.id) && C.length === 1) return startMarquee(e, w, n);
  if (e.shiftKey) { select([n], true); if (!S.sel.includes(n.id)) return; } else if (!S.sel.some(i => C.includes(get(i)))) select([n]); const inside = S.sel.length > 1 || get(S.sel[0]) !== n;
  startMove(e, w); if (inside && !e.shiftKey && S.drag) { const up = S.drag.up; S.drag.up = () => { const r = up(); if (!r) select([n]); return r; }; }
}
function startRadius() { const n = selNodes()[0], M = inv(worldM(n)); S.drag = { kind: 'radius', move(ev, w) { const q = ap(M, w.x, w.y), r = Math.round(clamp(Math.min(q.x, q.y) - (n.radius[0] < 13 / S.zoom ? 13 / S.zoom * .4 : 0), 0, Math.min(n.w, n.h) / 2)); n.radius = [r, r, r, r]; mark(n, 'radius'); live(); }, up() { commit(); return true; } }; }
function startGuide(ax, v) { const G = page().guides[ax]; let i = v === undefined ? G.push(0) - 1 : G.indexOf(+v); S.drag = { kind: 'guide', move(ev, w) { G[i] = Math.round(ax === 'v' ? w.x : w.y); overlay(); }, up(ev) { const r = stage.getBoundingClientRect(); if ((ax === 'v' ? ev.clientX - r.left : ev.clientY - r.top) < 20) G.splice(i, 1); commit(); return true; } }; }
function startLink() { const n = selNodes()[0], a = wbox(n), p = toS({ x: a.x + a.w, y: a.y + a.h / 2 }); let t = null; S.drag = { kind: 'link', move(ev) { const C = chain(ev), f = C[0]; t = f && isFrame(f) && !within(n, f) ? f : null; const r = stage.getBoundingClientRect(); S.fxo = `<path d="M${p.x + 15} ${p.y}L${ev.clientX - r.left} ${ev.clientY - r.top}" stroke="#4b2a9b" stroke-width="2"/>` + (t ? pg(ptsS(t), 'stroke="#4b2a9b" stroke-width="3"') : ''); overlay(); }, up() { S.fxo = ''; if (t) { n.link = { to: t.id, trigger: 'click', anim: 'smart', dur: 350, ...n.link, to: t.id }; mark(n, 'link'); commit(); } else overlay(); return true; } }; }
function onMove(e) {
  S.alt = e.altKey; const w = toW(e.clientX, e.clientY); S.mouse = w; if (S.drag) { S.drag.last = e; return S.drag.move(e, w); } if (S.pen) { S.pen.cur = w; return overlay(); }
  if (S.tool !== 'move' || S.edit) { if (S.hover) { S.hover = null; overlay(); } return; } const lb = e.target.closest && e.target.closest('[data-label]'), n = lb ? get(lb.dataset.label) : pick(e, e.ctrlKey || e.metaKey), id = n && n.id; if (id !== S.hover || S.alt) { S.hover = id; overlay(); }
}
function onUp(e) { const d = S.drag; if (!d) return; S.drag = null; d.up(e); overlay(); }
function onWheel(e) { e.preventDefault(); const r = stage.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) return zoomAt(S.zoom * Math.exp(-clamp(e.deltaY, -60, 60) * .006), e.clientX - r.left, e.clientY - r.top); const k = e.deltaMode ? 30 : 1; if (e.shiftKey && !e.deltaX) S.px -= e.deltaY * k; else { S.px -= e.deltaX * k; S.py -= e.deltaY * k; } view(); }

/* ---------- órdenes ---------- */
const free = () => selNodes().filter(n => !inInst(n));
const order = l => [...l].sort((a, b) => sibs(a).indexOf(a) - sibs(b).indexOf(b));
function wrapIn(type, o = {}) {
  const ns = order(free()); if (!ns.length) return null; const p = par(ns[0]); if (ns.some(n => par(n) !== p)) ns.forEach(n => { if (par(n) !== p) reparent(n, p); }); const l = sibs(ns[0]), i = l.indexOf(ns[ns.length - 1]) - ns.length + 1, b = boxOf(ns.flatMap(n => corners(localM(n), n.w, n.h)));
  const g = mk(type, { x: b.x, y: b.y, w: b.w, h: b.h, ...o }); if (type !== 'group') g.fills = []; ns.forEach(detachNode); for (const n of ns) { n.x -= b.x; n.y -= b.y; } g.children = ns; l.splice(Math.max(0, i), 0, g); if (p && p.layout) { g.sw = g.sw || 'fixed'; } index(); S.sel = [g.id]; return g;
}
function ungroup() { const out = []; for (const n of free()) if (n.children) { if (n.type === 'instance') detach(n); const l = sibs(n), kids = [...n.children]; index(); const p = par(n); for (const k of kids) { const i = l.indexOf(n); const op = k.opacity * n.opacity; reparent(k, p, i); k.opacity = op; out.push(k.id); } l.splice(l.indexOf(n), 1); index(); } if (out.length) { S.sel = out; commit(); } }
function autoLayout() {
  let ns = free(); if (!ns.length) return; let f = ns.length === 1 && ['frame', 'component'].includes(ns[0].type) ? ns[0] : null; if (f && f.layout) { delete f.layout; delete f.sw; delete f.sh; return commit(); } const wrap = !f; if (!f) f = wrapIn('frame', { name: 'Marco', clip: false }); const K = f.children;
  let dir = 'h', gap = 10, pad = [0, 0, 0, 0]; if (K.length) { const b = boxOf(K.map(c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 }))), e = boxOf(K.flatMap(c => corners(localM(c), c.w, c.h))); if (K.length > 1) { dir = b.h > b.w ? 'v' : 'h'; const m = dir === 'h' ? ['x', 'w'] : ['y', 'h']; K.sort((a, c) => a[m[0]] - c[m[0]]); let s = 0; for (let i = 1; i < K.length; i++) s += K[i][m[0]] - K[i - 1][m[0]] - K[i - 1][m[1]]; gap = Math.max(0, Math.round(s / (K.length - 1))); } if (!wrap) pad = [e.y, f.w - e.x - e.w, f.h - e.y - e.h, e.x].map(v => Math.max(0, Math.round(v))); }
  f.layout = { dir, gap, pt: pad[0], pr: pad[1], pb: pad[2], pl: pad[3], just: 'start', align: K.length > 1 ? 'center' : 'start' }; f.sw = 'hug'; f.sh = 'hug'; commit();
}
function makeComponent() { let ns = free(); if (!ns.length) return; let n = ns.length === 1 && ns[0].type === 'frame' ? ns[0] : null; if (!n) { if (ns.some(k => k.type === 'component')) return toast('Un componente no puede contener otro componente original: usa una copia'); n = wrapIn('frame', { clip: false, name: ns.length === 1 ? ns[0].name : 'Componente' }); } let bad = false; walk(n.children, k => { if (k.type === 'component') bad = true; }); for (let p = par(n); p; p = par(p)) if (p.type === 'component') bad = true; if (bad) return toast('Un componente no puede contener otro componente original: usa una copia'); n.type = 'component'; commit(); toast('Componente creado. Duplícalo para obtener copias enlazadas'); }
function addInstance(id, w) { const m = mains.get(id); if (!m) return; const c = w || center(), cont = contAt(c), i = mk('instance', { name: m.name, main: id, ov: {}, w: m.w, h: m.h, children: [] }); const p = cont && canNest(i, cont) ? cont : null; (p ? p.children : page().children).push(i); index(); placeCenter(i, c, p); S.sel = [i.id]; commit(); }
const center = () => ({ x: (stage.clientWidth / 2 - S.px) / S.zoom, y: (stage.clientHeight / 2 - S.py) / S.zoom });
function insert(ns, at) { const c = at || center(), cont = contAt(c), b = boxOf(ns.flatMap(n => corners(localM(n), n.w, n.h))); for (const n of ns) { const k = { x: n.x + n.w / 2 - b.x - b.w / 2 + c.x, y: n.y + n.h / 2 - b.y - b.h / 2 + c.y }; const p = cont && canNest(n, cont) ? cont : null; (p ? p.children : page().children).push(n); index(); placeCenter(n, k, p); n.x = Math.round(n.x); n.y = Math.round(n.y); } S.sel = ns.map(n => n.id); commit(); }
async function addImage(blob, at, name = 'Imagen') { const d = await new Promise(r => { const R = new FileReader(); R.onload = () => r(R.result); R.readAsDataURL(blob); }), im = new Image(); im.src = d; try { await im.decode(); } catch { return toast('No se ha podido leer esa imagen'); } const id = uid('i'); S.doc.images[id] = d; const k = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)); insert([mk('rect', { name: name.replace(/\.\w+$/, ''), w: Math.round(im.naturalWidth * k) || 300, h: Math.round(im.naturalHeight * k) || 300, ratio: true, fills: [{ type: 'image', img: id, fit: 'fill', opacity: 1, visible: true }] })], at); }
async function addFiles(fs, at) { for (const f of fs) { if (/\.rfig$/i.test(f.name)) { openText(await f.text(), null); continue; } if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) { const n = importSvg(await f.text(), f.name.replace(/\.svg$/i, '')); if (n) insert([n], at); else toast('Ese SVG no tiene formas que pueda importar'); } else if (/^image\//.test(f.type)) await addImage(f, at, f.name); else toast('Formato no compatible: ' + f.name); } }
function align(k) {
  const ns = free(); if (!ns.length) return; const p = par(ns[0]); let R; if (ns.length === 1) { if (!p) return; if (p.layout && !ns[0].abs) return toast('El auto layout ya decide la posición'); R = wbox(p); } else R = wboxAll(ns);
  if (k === 'dh' || k === 'dv') { if (ns.length < 3) return toast('Selecciona al menos tres elementos'); const a = k === 'dh' ? ['x', 'w'] : ['y', 'h'], B = ns.map(n => [n, wbox(n)]).sort((q, r) => q[1][a[0]] - r[1][a[0]]), tot = B.reduce((s, b) => s + b[1][a[1]], 0), g = (R[a[1]] - tot) / (B.length - 1); let v = R[a[0]]; for (const [n, b] of B) { shift(n, k === 'dh' ? v - b.x : 0, k === 'dv' ? v - b.y : 0); v += b[a[1]] + g; } return commit(); }
  for (const n of ns) { const b = wbox(n); shift(n, k === 'l' ? R.x - b.x : k === 'c' ? R.x + R.w / 2 - b.x - b.w / 2 : k === 'r' ? R.x + R.w - b.x - b.w : 0, k === 't' ? R.y - b.y : k === 'm' ? R.y + R.h / 2 - b.y - b.h / 2 : k === 'b' ? R.y + R.h - b.y - b.h : 0); } commit();
}
function shift(n, dx, dy) { const c = ap(worldM(n), n.w / 2, n.h / 2); placeCenter(n, { x: c.x + dx, y: c.y + dy }, par(n)); }
function restack(k) { const ns = order(free()); if (!ns.length) return; const p = par(ns[0]), l = sibs(ns[0]), g = ns.filter(n => par(n) === p); if (k === 'top' || k === 'bottom') { g.forEach(detachNode); k === 'top' ? l.push(...g) : l.unshift(...g); } else for (const n of k === 'up' ? [...g].reverse() : g) { const i = l.indexOf(n), j = i + (k === 'up' ? 1 : -1); if (j < 0 || j >= l.length || g.includes(l[j])) continue; l.splice(i, 1); l.splice(j, 0, n); } commit(); }
function copy(cut) { const ns = order(free().length ? free() : selNodes()); if (!ns.length) return; const im = {}; const D = ns.map(n => { const q = clone(n), c = ap(worldM(n), n.w / 2, n.h / 2); if (q.src) { const t = topInst(n); unSrc(q, t.ov || {}); } q.x = c.x - q.w / 2; q.y = c.y - q.h / 2; walk([q], k => (k.fills || []).forEach(f => { if (f.img) im[f.img] = S.doc.images[f.img]; })); return q; }); const txt = 'rfig1:' + JSON.stringify({ nodes: D, images: im }); S.clip = txt; S.clipPar = S.sel[0]; navigator.clipboard?.writeText(txt).catch(() => { }); if (cut) { ns.filter(n => !inInst(n)).forEach(detachNode); S.sel = []; index(); commit(); } }
function pasteText(t) {
  if (t && t.startsWith('rfig1:')) { let d; try { d = JSON.parse(t.slice(6)); } catch { return; } Object.assign(S.doc.images, d.images); const map = new Map(), ns = cleanNodes(d.nodes).map(n => { if (n.type === 'component' && !mains.has(n.id)) return n; return reId(n, map); }); walk(ns, n => { if (n.link && map.has(n.link.to)) n.link.to = map.get(n.link.to); });
    const s = get(S.sel[0]), b = boxOf(ns.flatMap(n => corners(localM(n), n.w, n.h))); let tgt = s ? (['frame', 'component'].includes(s.type) && s.id !== S.clipPar && !inInst(s) ? s : par(s) && !inInst(s) ? par(s) : null) : null; const vis = { x: -S.px / S.zoom, y: -S.py / S.zoom, w: stage.clientWidth / S.zoom, h: stage.clientHeight / S.zoom }; let dx = 0, dy = 0; const T = tgt && !tgt.layout ? wbox(tgt) : null, c = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    if (T && !(c.x > T.x && c.x < T.x + T.w && c.y > T.y && c.y < T.y + T.h)) { dx = T.x + T.w / 2 - c.x; dy = T.y + T.h / 2 - c.y; } else if (!T && !(c.x > vis.x && c.x < vis.x + vis.w && c.y > vis.y && c.y < vis.y + vis.h)) { dx = vis.x + vis.w / 2 - c.x; dy = vis.y + vis.h / 2 - c.y; }
    for (const n of ns) { const k = { x: n.x + n.w / 2 + dx, y: n.y + n.h / 2 + dy }, p = tgt && canNest(n, tgt) ? tgt : null; (p ? p.children : page().children).push(n); index(); placeCenter(n, k, p); } S.sel = ns.map(n => n.id); return commit(); }
  if (t && /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?<svg[\s>]/i.test(t)) { const n = importSvg(t); if (n) return insert([n]); }
  if (t && t.trim()) insert([mk('text', { text: t.slice(0, 20000), name: t.trim().split('\n')[0].slice(0, 32), auto: t.length > 60 ? 'h' : 'w', w: 320 })]);
}
function duplicate() { const ns = order(free()); if (!ns.length) return; const map = new Map(), r = ns.map(n => { const q = reId(n, map), l = sibs(n); l.splice(l.indexOf(n) + 1, 0, q); if (!par(n)) { q.x += n.w + (isFrame(n) ? 60 : 20); } else if (!par(n).layout) { q.x += 10; q.y += 10; } return q; }); walk(r, n => { if (n.link && map.has(n.link.to)) n.link.to = map.get(n.link.to); }); S.sel = r.map(n => n.id); commit(); }
function del() { if (S.edit) { const n = get(S.edit.id), p = S.edit.pt; if (p) { n.subs[p[0]].pts.splice(p[1], 1); if (n.subs[p[0]].pts.length < 2) n.subs.splice(p[0], 1); S.edit.pt = null; if (!n.subs.length) { detachNode(n); S.edit = null; S.sel = []; index(); } else fitPath(n); return commit(); } } for (const n of selNodes()) if (inInst(n)) { n.visible = false; mark(n, 'visible'); } else detachNode(n); S.sel = []; index(); commit(); }
function nudge(dx, dy, big) { const ns = free().filter(n => !n.locked), k = big ? 10 : 1; if (!ns.length) return; for (const n of ns) { const p = par(n); if (p && p.layout && !n.abs) { const fw = p.layout.dir === 'h' ? dx : dy; if (fw) { const l = p.children, i = l.indexOf(n), j = clamp(i + fw, 0, l.length - 1); l.splice(i, 1); l.splice(j, 0, n); } } else { n.x += dx * k; n.y += dy * k; } } commit(); }
function flip(k) { setP(selNodes(), n => { n[k] = !n[k]; }, [k]); commit(); }
let sty = null; const STK = ['fills', 'strokes', 'strokeW', 'strokeAlign', 'dash', 'radius', 'effects', 'opacity', 'blend', 'font', 'size', 'weight', 'lh', 'ls', 'align'];
const FRP = { 'Móvil': [['Móvil compacto', 375, 667], ['Móvil', 390, 844], ['Móvil grande', 430, 932], ['Android', 412, 915]], 'Tablet': [['Tablet pequeña', 768, 1024], ['Tablet grande', 1024, 1366]], 'Escritorio': [['Portátil', 1440, 900], ['Escritorio', 1920, 1080], ['Web', 1280, 1024]], 'Redes y papel': [['Publicación cuadrada', 1080, 1080], ['Historia vertical', 1080, 1920], ['Portada 16:9', 1920, 1080], ['A4', 595, 842], ['Tarjeta de visita', 340, 220]] };
function addFrame(nm, w, h) { const F = page().children, x = F.length ? Math.max(...F.map(n => n.x + n.w)) + 80 : 0, y = F.length ? F[F.length - 1].y : 0, n = mk('frame', { name: nm, w, h, x, y }); F.push(n); S.sel = [n.id]; setTool('move'); commit(); zoomTo(wbox(n), 1); }
function pickFile(accept, multi) { return new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multi; i.onchange = () => r([...i.files]); i.click(); }); }

const CMD = [
  ['Herramientas', 'tool.move', 'Mover', 'v', () => setTool('move')], ['Herramientas', 'tool.hand', 'Mano', 'h', () => setTool('hand')], ['Herramientas', 'tool.frame', 'Marco', 'f', () => setTool('frame')], ['Herramientas', 'tool.rect', 'Rectángulo', 'r', () => setTool('rect')], ['Herramientas', 'tool.ellipse', 'Elipse', 'o', () => setTool('ellipse')], ['Herramientas', 'tool.line', 'Línea', 'l', () => setTool('line')], ['Herramientas', 'tool.arrow', 'Flecha', 'shift+l', () => setTool('arrow')], ['Herramientas', 'tool.polygon', 'Polígono', '', () => setTool('polygon')], ['Herramientas', 'tool.star', 'Estrella', '', () => setTool('star')], ['Herramientas', 'tool.pen', 'Pluma', 'p', () => setTool('pen')], ['Herramientas', 'tool.pencil', 'Lápiz', 'shift+p', () => setTool('pencil')], ['Herramientas', 'tool.text', 'Texto', 't', () => setTool('text')], ['Herramientas', 'img', 'Colocar imagen o SVG…', 'mod+shift+k', async () => addFiles(await pickFile('image/*,.svg', true))], ['Herramientas', 'drop', 'Cuentagotas', 'i', () => eyedrop()],
  ['Archivo', 'new', 'Nuevo diseño', 'mod+n', () => newFile()], ['Archivo', 'open', 'Abrir archivo…', 'mod+o', () => openFile()], ['Archivo', 'save', 'Guardar en el PC', 'mod+s', () => saveFile()], ['Archivo', 'saveas', 'Guardar como…', 'mod+shift+s', () => saveFile(true)], ['Archivo', 'export', 'Exportar…', 'mod+e', () => exportDlg()], ['Archivo', 'home', 'Volver al inicio', '', () => goHome()],
  ['Edición', 'undo', 'Deshacer', 'mod+z', () => go(-1)], ['Edición', 'redo', 'Rehacer', 'mod+shift+z|mod+y', () => go(1)], ['Edición', 'copy', 'Copiar', 'mod+c', () => copy()], ['Edición', 'cut', 'Cortar', 'mod+x', () => copy(true)], ['Edición', 'paste', 'Pegar', 'mod+v', async () => { let t = S.clip; try { t = await navigator.clipboard.readText(); } catch { } pasteText(t); }], ['Edición', 'dup', 'Duplicar', 'mod+d', duplicate], ['Edición', 'del', 'Eliminar', 'delete|backspace', del], ['Edición', 'all', 'Seleccionar todo', 'mod+a', () => { const s = get(S.sel[0]); const p = s && par(s); select((p && !inInst(s) ? p.children : page().children).filter(n => !n.locked && n.visible)); }], ['Edición', 'cpstyle', 'Copiar estilo', 'mod+alt+c', () => { const n = selNodes()[0]; if (n) { sty = {}; for (const k of STK) if (k in n) sty[k] = clone(n[k]); toast('Estilo copiado'); } }], ['Edición', 'psstyle', 'Pegar estilo', 'mod+alt+v', () => { if (!sty) return; for (const n of selNodes()) { const o = {}; for (const k in sty) if (k in n || ['fills', 'strokes', 'effects'].includes(k)) o[k] = sty[k]; setP([n], o); } commit(); }],
  ['Objeto', 'group', 'Agrupar', 'mod+g', () => { wrapIn('group'); commit(); }], ['Objeto', 'frameit', 'Enmarcar selección', 'mod+alt+g', () => { wrapIn('frame', { clip: false }); commit(); }], ['Objeto', 'ungroup', 'Desagrupar', 'mod+shift+g', ungroup], ['Objeto', 'auto', 'Auto layout', 'shift+a', autoLayout], ['Objeto', 'comp', 'Crear componente', 'mod+alt+k', makeComponent], ['Objeto', 'detach', 'Separar copia del componente', 'mod+alt+b', () => { for (const n of free()) if (n.type === 'instance') detach(n); index(); commit(); }], ['Objeto', 'resetov', 'Restablecer cambios de la copia', '', () => { for (const n of selNodes()) { const t = topInst(n); if (t) t.ov = {}; } commit(); }], ['Objeto', 'mask', 'Usar como máscara', 'mod+alt+m', () => { const ns = order(free()); if (!ns.length) return; if (ns.length === 1) ns[0].mask = !ns[0].mask; else { ns[0].mask = true; const g = wrapIn('group', { name: 'Grupo con máscara' }); g.children[0].mask = true; } commit(); }],
  ['Objeto', 'up', 'Traer adelante', 'mod+arrowup|mod+]', () => restack('up')], ['Objeto', 'down', 'Enviar atrás', 'mod+arrowdown|mod+[', () => restack('down')], ['Objeto', 'top', 'Traer al frente', 'mod+shift+arrowup|]', () => restack('top')], ['Objeto', 'bottom', 'Enviar al fondo', 'mod+shift+arrowdown|[', () => restack('bottom')], ['Objeto', 'fliph', 'Voltear en horizontal', 'shift+h', () => flip('fx')], ['Objeto', 'flipv', 'Voltear en vertical', 'shift+v', () => flip('fy')], ['Objeto', 'hide', 'Mostrar u ocultar', 'mod+shift+h', () => { setP(selNodes(), n => { n.visible = !n.visible; }, ['visible']); commit(); }], ['Objeto', 'lock', 'Bloquear o desbloquear', 'mod+shift+l', () => { for (const n of selNodes()) n.locked = !n.locked; commit(); }], ['Objeto', 'rename', 'Cambiar nombre', 'mod+r|f2', () => { const n = selNodes()[0]; if (n) renameLayer(n.id); }],
  ['Formas', 'unite', 'Unir formas', '', () => boolean('unite')], ['Formas', 'subtract', 'Restar formas', '', () => boolean('subtract')], ['Formas', 'intersect', 'Intersecar formas', '', () => boolean('intersect')], ['Formas', 'exclude', 'Excluir formas', '', () => boolean('exclude')], ['Formas', 'flat', 'Convertir en trazado', '', () => boolean('flat')], ['Formas', 'pts', 'Editar puntos', 'enter', () => { const n = selNodes()[0]; if (!n) return; if (n.type === 'text') return editText(n.id); if (n.type === 'path' && !inInst(n)) { S.edit = S.edit ? null : { id: n.id }; return overlay(); } if (n.children && n.children.length) select(n.children.filter(c => c.visible && !c.locked)); }],
  ['Alinear', 'al', 'Alinear a la izquierda', 'alt+a', () => align('l')], ['Alinear', 'ac', 'Centrar en horizontal', 'alt+h', () => align('c')], ['Alinear', 'ar', 'Alinear a la derecha', 'alt+d', () => align('r')], ['Alinear', 'at', 'Alinear arriba', 'alt+w', () => align('t')], ['Alinear', 'am', 'Centrar en vertical', 'alt+v', () => align('m')], ['Alinear', 'ab', 'Alinear abajo', 'alt+s', () => align('b')], ['Alinear', 'dh', 'Repartir en horizontal', 'alt+shift+h', () => align('dh')], ['Alinear', 'dv', 'Repartir en vertical', 'alt+shift+v', () => align('dv')],
  ['Vista', 'zin', 'Acercar', 'mod++|mod+=|+', () => zoomAt(S.zoom * 1.25)], ['Vista', 'zout', 'Alejar', 'mod+-|-', () => zoomAt(S.zoom / 1.25)], ['Vista', 'z100', 'Zoom al 100 %', 'shift+0|mod+0', () => zoomAt(1)], ['Vista', 'zfit', 'Ver todo', 'shift+1', fitAll], ['Vista', 'zsel', 'Ver selección', 'shift+2', () => { const n = selNodes(); if (n.length) zoomTo(wboxAll(n)); }], ['Vista', 'rulers', 'Reglas y guías', 'shift+r', () => { S.rulers = !S.rulers; overlay(); }], ['Vista', 'grids', 'Mostrar columnas', 'shift+g', () => { S.grids = S.grids === false; draw(); }], ['Vista', 'pixel', 'Cuadrícula de píxeles', '', () => { S.pixel = !S.pixel; overlay(); }], ['Vista', 'ui', 'Ocultar paneles', 'mod+.|mod+\\', () => { document.body.classList.toggle('noui'); setTimeout(view, 30); }], ['Vista', 'res', 'Componentes e iconos', '', () => { ltab = 'res'; left(); if (small()) drawer('l'); }], ['Vista', 'theme', 'Tema claro u oscuro', '', () => toggleTheme()], ['Vista', 'full', 'Pantalla completa', 'f11', () => window.native ? native.win('full') : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()],
  ['Ayuda', 'play', 'Ver prototipo', 'mod+alt+enter|f5', () => play()], ['Ayuda', 'cmd', 'Buscar una acción', 'mod+k|mod+/|mod+p', () => palette()], ['Ayuda', 'keys', 'Atajos de teclado', '?', () => keysDlg()]
].map(([g, id, name, key, fn]) => ({ g, id, name, key, fn }));
const cmd = id => CMD.find(c => c.id === id), run = id => { const c = cmd(id); if (c) c.fn(); };
const KN = { mod: 'Ctrl', shift: 'Mayús', alt: 'Alt', arrowup: '↑', arrowdown: '↓', delete: 'Supr', enter: 'Intro' }; const keyTxt = c => c.key ? c.key.split('|')[0].split(/\+(?=.)/).map(k => KN[k] || k.toUpperCase()).join('+') : '';
function onKey(e) {
  if ($('#player').hidden === false) return playKey(e); if ($('#home').hidden === false || $('#cover')) { return; } const el = document.activeElement, typing = el && (el.matches('input:not([type=checkbox]):not([type=range]),textarea,select') || el.isContentEditable);
  if (el === ta) { if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); endText(); } return; } if ($('#modal').hidden === false) { if (e.key === 'Escape') closeModal(); return; }
  const mod = e.ctrlKey || e.metaKey; let k = e.key.toLowerCase(); if (e.shiftKey && /^Digit/.test(e.code) && !mod) k = e.code[5]; const nm = (mod ? 'mod+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey && k !== '?' ? 'shift+' : '') + k; const alt2 = (mod ? 'mod+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey ? 'shift+' : '') + (/^Key/.test(e.code) ? e.code[3].toLowerCase() : k); if (typing && !(mod && ['s', 'k'].includes(k))) return; if (e.key === ' ') { S.space = true; stage.classList.add('hand'); return e.preventDefault(); }
  if (e.key === 'Alt') { S.alt = true; overlay(); return e.preventDefault(); }
  if (e.key === 'Escape') { if (!$('#pop').hidden) return closePop(); if (S.pen) return penEnd(false); if (S.edit) { S.edit = null; return overlay(); } if (S.tool !== 'move') return setTool('move'); const n = selNodes()[0], p = n && par(n); return select(p ? [p] : []); }
  if (e.key === 'Enter' && S.pen) return penEnd(false); if (/^Arrow/.test(e.key) && !mod) { e.preventDefault(); return nudge(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, e.shiftKey); }
  if (e.key === 'Tab') { e.preventDefault(); const n = selNodes()[0]; if (!n) return; const l = sibs(n), i = l.indexOf(n); return select([l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]]); }
  if (/^\d$/.test(k) && !mod && !e.altKey && !e.shiftKey && S.sel.length) { setP(selNodes(), { opacity: k === '0' ? 1 : +k / 10 }); return commit(); } if (nm === 'mod+v') return;
  const c = CMD.find(c => c.key && c.key.split('|').some(q => q === nm || q === alt2)); if (c) { e.preventDefault(); if (e.repeat && !['undo', 'redo', 'zin', 'zout'].includes(c.id)) return; c.fn(); }
}
function onKeyUp(e) { if (e.key === ' ') { S.space = false; stage.classList.remove('hand'); } if (e.key === 'Alt') { S.alt = false; overlay(); } }
async function eyedrop() { if (!window.EyeDropper) return toast('El cuentagotas no está disponible aquí'); try { const r = await new EyeDropper().open(), ns = selNodes(); if (!ns.length) { navigator.clipboard?.writeText(r.sRGBHex); return toast('Color copiado: ' + r.sRGBHex); } setP(ns, n => { n.fills = [solid(r.sRGBHex)]; }, ['fills']); commit(); } catch { } }
function initEditor() {
  stage = $('#stage'); cv = $('#cv'); ov = $('#ov'); ta = $('#ta'); paper.setup(new paper.Size(10, 10)); stage.addEventListener('pointerdown', onDown); stage.addEventListener('mousedown', e => { if (e.target !== ta) e.preventDefault(); }); stage.addEventListener('pointermove', onMove); stage.addEventListener('pointerup', onUp); stage.addEventListener('pointercancel', onUp); stage.addEventListener('wheel', onWheel, { passive: false }); stage.addEventListener('contextmenu', e => e.preventDefault()); stage.addEventListener('pointerleave', () => { if (S.hover && !S.drag) { S.hover = null; overlay(); } });
  ta.addEventListener('input', () => { const n = get(S.textEdit); n.text = ta.value; mark(n, 'text'); process_(false); draw(); }); ta.addEventListener('blur', () => setTimeout(() => { if (S.textEdit && document.activeElement !== ta && !$('#props').contains(document.activeElement) && !$('#pop').contains(document.activeElement) && document.hasFocus()) endText(); }, 80));
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp); addEventListener('blur', () => { S.space = S.alt = false; stage.classList.remove('hand'); }); addEventListener('resize', view);
  addEventListener('paste', async e => { const a = document.activeElement; if (!S.doc || !$('#home').hidden || (a && a.matches('input,textarea'))) return; e.preventDefault(); const f = [...e.clipboardData.files]; if (f.length) return addFiles(f); pasteText(e.clipboardData.getData('text/plain') || S.clip); });
  stage.addEventListener('dragover', e => e.preventDefault()); stage.addEventListener('drop', e => { e.preventDefault(); const w = toW(e.clientX, e.clientY), c = e.dataTransfer.getData('text/rfig-comp'), i = e.dataTransfer.getData('text/rfig-icon'); if (c) addInstance(c, w); else if (i) addIcon(i, w); else addFiles([...e.dataTransfer.files], w); }); addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
  $('#rh').addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); startGuide('h'); e.stopPropagation(); }); $('#rv').addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); startGuide('v'); e.stopPropagation(); });
}
