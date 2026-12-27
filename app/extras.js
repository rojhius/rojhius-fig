'use strict';
/* Rojhius Fig 1.1 · variantes de componentes, marca propia y versión móvil */

/* ---------- variantes ---------- */
const setOf = m => m && m.vs ? [...mains.values()].filter(k => k.vs === m.vs) : m ? [m] : [];
const vname = m => m.vn || 'Normal';
function pairIds(a, b, map = new Map()) { // empareja las capas de dos variantes por nombre y tipo
  const used = new Set(); (a.children || []).forEach((c, i) => { const same = k => !used.has(k) && k.type === c.type, B = b.children || []; const q = B.find(k => same(k) && k.name === c.name) || (B[i] && same(B[i]) ? B[i] : null); if (!q) return; used.add(q); map.set(c.id, [c, q]); if (c.type !== 'instance') pairIds(c, q, map); }); return map;
}
/* cambia una copia a otra variante y conserva los textos y ajustes propios que la variante no toca */
function toVariant(i, id) {
  const a = mains.get(i.main), b = mains.get(id); if (!b || a === b) return; const ov = {}, eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  if (a && i.ov) { const M = pairIds(a, b); for (const k in i.ov) { const o = i.ov[k], root = k === 'root', cut = k.indexOf(':'), P = root ? [a, b] : M.get(k); if (P) { const q = {}; for (const p in o) if (p === 'text' || p === 'visible' || p === 'link' || eq(P[0][p], P[1][p])) q[p] = clone(o[p]); if (Object.keys(q).length) ov[root ? 'root' : P[1].id] = q; } else if (cut > 0) { const n = M.get(k.slice(0, cut)); if (n) ov[n[1].id + k.slice(cut)] = clone(o); } } }
  i.main = id; i.ov = ov;
}
function newVariant(m, name) {
  if (!m.vs) { m.vs = uid('v'); m.vn = m.vn || 'Normal'; } const q = clone(m), ids = new Map(), ren = l => { for (const n of l) { const o = n.id; n.id = uid(); ids.set(o, n.id); if (n.type !== 'instance' && n.children) ren(n.children); } }; q.id = uid(); ren(q.children); delete q.hv; delete q.pv; delete q.link; q.vn = name;
  const S0 = setOf(m), l = sibs(m), last = S0.filter(k => sibs(k) === l).sort((a, b) => a.y - b.y).pop() || m; q.x = m.x; q.y = last.y + last.h + 24; if (!par(m)) for (let k = 0, hit; k < 60 && (hit = l.find(o => o.vs !== m.vs && q.x < o.x + o.w && q.x + q.w > o.x && q.y - 14 < o.y + o.h && q.y + q.h + 14 > o.y)); k++) q.y = hit.y + hit.h + 40; l.splice(l.indexOf(last) + 1, 0, q); index(); mains.set(q.id, q); return q;
}
const shade = (hex, k) => r2h(h2r(hex).map(v => k < 0 ? v * (1 + k) : v + (255 - v) * k));
function tint(n, k) { for (const f of n.fills || []) { if (f.type === 'solid') { f.color = shade(f.color, k); delete f.sid; } if (f.stops && f.type !== 'solid') f.stops.forEach(s => { s.color = shade(s.color, k); }); } }
function makeStates(quiet) {
  const m = selNodes()[0]; if (!m || m.type !== 'component') return; const have = new Set(setOf(m).map(vname)), out = [];
  const paintable = m.fills.some(f => f.visible !== false) ? m : (m.children.find(c => (c.fills || []).length && c.type !== 'text') || m), idx = m.children.indexOf(paintable), pick2 = q => idx < 0 ? q : q.children[idx];
  for (const [name, f] of [['Encima', q => tint(pick2(q), -.1)], ['Pulsado', q => tint(pick2(q), -.24)], ['Desactivado', q => { q.opacity = .42; q.off = true; }]]) if (!have.has(name)) { const q = newVariant(m, name); f(q); out.push(q); if (name === 'Encima') m.hv = q.id; if (name === 'Pulsado') m.pv = q.id; }
  if (!out.length) return toast('Ya tiene esos estados'); select([m]); commit(); if (quiet !== true) toast('Estados creados. Pruébalos en Ver prototipo');
}
function variantPanel(n, t) {
  const m = n.type === 'component' ? n : mains.get(t.main); if (!m) return ''; const L = setOf(m);
  if (n.type !== 'component') return n === t && L.length > 1 ? Sel('variant', m.id, L.map(k => [k.id, vname(k)]), { l: 'Estado', t: 'Variante del componente' }) : '';
  const opt = [['', 'No cambia'], ...L.filter(k => k !== m).map(k => [k.id, vname(k)])];
  return Sec('Variantes', `${L.length > 1 ? `<div class="vars">${L.map(k => `<button data-a="gomain:${k.id}" class="${k === m ? 'on' : ''}">${esc(vname(k))}</button>`).join('')}</div><label class="f"><span>Nombre</span><input data-f="vn" value="${esc(vname(m))}" spellcheck="false"></label>${Sel('hv', m.hv || '', opt, { l: 'Al pasar', t: 'Variante al pasar por encima' })}${Sel('pv', m.pv || '', opt, { l: 'Al pulsar', t: 'Variante al pulsar' })}<label class="ck"><input type="checkbox" data-f="off"${m.off ? ' checked' : ''}>Desactivado: ignora los clics</label>` : '<p class="hint">Crea versiones del mismo componente, como normal, pulsado o desactivado.</p>'}<div class="g2"><button class="btn soft" data-a="run:states">Crear estados</button><button class="btn soft" data-a="run:variant">Otra variante</button></div>`);
}
CMD.push({ g: 'Objeto', id: 'states', name: 'Crear estados del componente', key: '', fn: makeStates }, { g: 'Objeto', id: 'variant', name: 'Añadir variante', key: '', fn: () => { const m = selNodes()[0]; if (!m || m.type !== 'component') return toast('Selecciona un componente original'); const q = newVariant(m, 'Variante ' + (setOf(m).length + 1)); select([q]); commit(); } }, { g: 'Archivo', id: 'tpl', name: 'Plantillas…', key: '', fn: () => templatesDlg() }, { g: 'Vista', id: 'brand', name: 'Mi logo y portada…', key: '', fn: () => brandDlg() });

/* estados vivos en el prototipo */
function liveTree(f, st) { // copia del marco con las variantes activas
  if (!st.size) return f; const go = n => { if (n.type === 'instance' && st.has(n.id) && mains.has(st.get(n.id))) { const q = clone(n); toVariant(q, st.get(n.id)); syncInst(q); layoutNode(q); q.x = n.x + (n.w - q.w) / 2; q.y = n.y + (n.h - q.h) / 2; return q; } if (n.children) { const k = n.children.map(go); if (k.some((c, i) => c !== n.children[i])) return { ...n, children: k }; } return n; }; return go(f);
}
function instAt(e) { const el = e.target.closest && e.target.closest('.ps [data-id]'); let n = el && nodeP(el.dataset.id); while (n) { const m = n.type === 'instance' && mains.get(n.main); if (m && (m.hv || m.pv)) return n; n = par(n); } return null; }
/* los ids cambian dentro de una variante: se busca la copia que los contiene */
function nodeP(id) { while (id && !byId.has(id)) { const i = id.lastIndexOf(':'); if (i < 0) return null; id = id.slice(0, i); } return get(id); }
function setLive(i, id) { const cur = PL.vs.get(i.id); if (cur === id) return; id ? PL.vs.set(i.id, id) : PL.vs.delete(i.id); if (!PL.busy) drawF(get(PL.cur)); }
function liveMove(e) { const i = instAt(e); if (PL.over && PL.over !== i) { setLive(PL.over, null); PL.over = null; } if (i) { PL.over = i; if (PL.down !== i) { const h = mains.get(i.main).hv; if (h) setLive(i, h); } } }
function liveDown(e) { PL.hit = linkAt(e, 'click'); const i = instAt(e); if (!i) return; const p = mains.get(i.main).pv; if (p) { PL.down = i; setLive(i, p); } } function liveUp(e) { const el = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY), h = PL.hit; PL.hit = null; if (h && el && linkAt({ target: el }, 'click') === h) { PL.down = null; return nav(h.link); } const i = PL.down; if (!i) return; PL.down = null; setLive(i, PL.over === i && matchMedia('(hover:hover)').matches ? mains.get(i.main).hv : null); }
const isOff = n => { for (let k = n; k; k = par(k)) if (k.type === 'instance' && mains.get(k.main) && mains.get(k.main).off) return true; return false; };

/* ---------- mi logo y portada ---------- */
const BR0 = { logo: null, cover: null, title: 'Rojhius Fig', sub: 'Diseña, enlaza y enseña tus pantallas', plain: false }; let BR = { ...BR0 };
async function loadBrand() { try { const r = await DB.get('_marca'); if (r) BR = { ...BR0, ...r.v }; } catch { } applyBrand(); }
const logoSrc = () => BR.logo || 'icon.png';
function applyBrand() { $$('#menub img,#home .hh img,#cover>img').forEach(i => { i.src = logoSrc(); }); const h = $('#home .hh h1'); if (h) h.textContent = BR.title; const c = $('#cover'); if (c) dressCover(c); }
function dressCover(c) { c.classList.toggle('own', !!BR.cover); c.style.backgroundImage = BR.cover ? `url(${BR.cover})` : ''; c.classList.toggle('plain', !!(BR.cover && BR.plain)); $('h1', c).textContent = BR.title; $('p', c).textContent = BR.sub; $('img', c).src = logoSrc(); }
async function shrink(file, max) { const d = await new Promise(r => { const R = new FileReader(); R.onload = () => r(R.result); R.readAsDataURL(file); }); if (/svg/.test(file.type)) return d; const im = new Image(); im.src = d; await im.decode(); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); if (k === 1 && d.length < 3e6) return d; const v = document.createElement('canvas'); v.width = im.naturalWidth * k; v.height = im.naturalHeight * k; v.getContext('2d').drawImage(im, 0, 0, v.width, v.height); return v.toDataURL('image/webp', .9); }
const loadDemo = () => { load(demoDoc()); S.sel = [page().children.find(n => n.name === 'Botón').id]; makeStates(true); S.sel = []; resetHistory(); commit(); fitAll(); };
if (matchMedia('(pointer:coarse)').matches) $('#cover small').textContent = 'Toca para empezar';
const COVER = '<div class="seeds"></div><img alt=""><h1></h1><p></p><small>Pulsa cualquier tecla para empezar</small>';
function brandDlg() {
  let v = { ...BR }; const M = modal('Mi logo y portada', `<div class="cvp"><section class="cover">${COVER}</section></div><div class="g2 bb"><button class="btn soft" data-b="logo">${ic('image-plus', 14)}Elegir logo</button><button class="btn soft" data-b="cover">${ic('wallpaper', 14)}Elegir portada</button></div><h5>Texto de la portada</h5><label class="f"><input data-b="title" maxlength="40" aria-label="Título"></label><label class="f"><input data-b="sub" maxlength="90" aria-label="Frase"></label><label class="ck"><input type="checkbox" data-b="plain">Enseñar solo mi imagen, sin logo ni textos</label><div class="g2 bb"><button class="btn soft" data-b="reset">Volver al original</button><button class="btn" data-b="ok">Guardar</button></div>`);
  const c = $('.cover', M), ren = () => { const o = BR; BR = v; dressCover(c); BR = o; $('[data-b=title]', M).value = v.title; $('[data-b=sub]', M).value = v.sub; const p = $('[data-b=plain]', M); p.checked = v.plain; p.disabled = !v.cover; }; ren();
  M.oninput = e => { const b = e.target.dataset.b; if (b === 'title' || b === 'sub') { v[b] = e.target.value; $(b === 'title' ? 'h1' : 'p', c).textContent = v[b]; } if (b === 'plain') { v.plain = e.target.checked; ren(); } };
  M.onclick = async e => { const b = e.target.closest('button[data-b]'); if (!b) return; const k = b.dataset.b; if (k === 'reset') { v = { ...BR0 }; ren(); } if (k === 'logo' || k === 'cover') { const f = (await pickFile('image/*'))[0]; if (!f) return; try { v[k] = await shrink(f, k === 'logo' ? 512 : 2560); ren(); } catch { toast('No se ha podido leer esa imagen'); } } if (k === 'ok') { BR = v; if (!BR.title.trim()) BR.title = BR0.title; try { await DB.put({ id: '_marca', v: BR, updated: 0 }); toast('Portada guardada. La verás la próxima vez que abras el programa'); } catch { toast('No se ha podido guardar'); } applyBrand(); closeModal(); } };
}

/* ---------- pantalla táctil y móvil ---------- */
const small = () => innerWidth < 820;
function initTouch() {
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (!$('#player').hidden && PL.vs) liveUp(e); });
  const T = new Map(); let g = null; const mid = () => { const [a, b] = [...T.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || e.target === ta) return; T.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (T.size === 2) { const d = S.drag; if (d) { if (['move', 'resize', 'rot', 'draw', 'radius', 'end'].includes(d.kind)) { d.up(e); if (d.kind === 'draw' || d.moved) go(-1); } S.drag = null; S.fxo = ''; } g = { ...mid(), z: S.zoom, px: S.px, py: S.py }; e.stopImmediatePropagation(); } else if (T.size > 2) e.stopImmediatePropagation(); }, true);
  stage.addEventListener('pointermove', e => { if (!T.has(e.pointerId)) return; T.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (g && T.size >= 2) { e.stopImmediatePropagation(); const m = mid(), r = stage.getBoundingClientRect(), z = clamp(g.z * m.d / g.d, .02, 64), wx = (g.x - r.left - g.px) / g.z, wy = (g.y - r.top - g.py) / g.z; S.zoom = z; S.px = m.x - r.left - wx * z; S.py = m.y - r.top - wy * z; view(); } else if (S.drag && Math.hypot(e.movementX, e.movementY) > 0) S.drag.moved = true; }, true);
  const end = e => { if (!T.delete(e.pointerId)) return; if (g) { e.stopImmediatePropagation(); if (!T.size) g = null; } }; stage.addEventListener('pointerup', end, true); stage.addEventListener('pointercancel', end, true);
  document.addEventListener('pointerdown', e => { if (small() && !e.target.closest('aside,#mtabs,#pop,#modal,#top')) drawer(''); }, true);
}
function drawer(k) { document.body.classList.toggle('dl', k === 'l' && !document.body.classList.contains('dl')); document.body.classList.toggle('dr', k === 'r' && !document.body.classList.contains('dr')); }
ACT.drawer = k => drawer(k);
function webPdf(svg, w, h) { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.srcdoc = `<!doctype html><style>@page{size:${+w}px ${+h}px;margin:0}body{margin:0}svg{display:block}</style>${svg}`; f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }; document.body.append(f); toast('Elige «Guardar como PDF» en la ventana de impresión'); }
