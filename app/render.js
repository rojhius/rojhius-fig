'use strict';
/* Rojhius Fig · dibujo en SVG (lienzo, miniaturas, prototipo y exportación) */
const blobs = new Map();
function imgUrl(id) { if (blobs.has(id)) return blobs.get(id); const d = S.doc.images[id]; if (!d) return ''; const u = URL.createObjectURL(d2b(d)); blobs.set(id, u); return u; }
function d2b(d) { const [h, b] = d.split(','), a = atob(b), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new Blob([u], { type: (h.match(/:(.*?);/) || [])[1] || 'image/png' }); }
const mkCtx = o => Object.assign({ p: 'd' + Math.random().toString(36).slice(2, 7), i: 0, defs: [], img: imgUrl }, o);
const did = c => c.p + '_' + (c.i++);

function rr(w, h, R, o = 0) { // rectángulo con esquinas; o = expansión
  const x = -o, y = -o, W = w + 2 * o, HH = h + 2 * o; if (W <= 0 || HH <= 0) return '';
  let r = (R || [0, 0, 0, 0]).map(v => v > 0 ? Math.max(0, v + o) : 0);
  const k = Math.min(1, W / Math.max(r[0] + r[1], r[2] + r[3], 1e-6), HH / Math.max(r[0] + r[3], r[1] + r[2], 1e-6)); r = r.map(v => r2(v * k));
  if (!r.some(Boolean)) return `M${r2(x)} ${r2(y)}h${r2(W)}v${r2(HH)}h${r2(-W)}Z`;
  const A = (q, ex, ey) => q ? `A${q} ${q} 0 0 1 ${r2(ex)} ${r2(ey)}` : '';
  return `M${r2(x + r[0])} ${r2(y)}L${r2(x + W - r[1])} ${r2(y)}${A(r[1], x + W, y + r[1])}L${r2(x + W)} ${r2(y + HH - r[2])}${A(r[2], x + W - r[2], y + HH)}L${r2(x + r[3])} ${r2(y + HH)}${A(r[3], x, y + HH - r[3])}L${r2(x)} ${r2(y + r[0])}${A(r[0], x + r[0], y)}Z`;
}
function ell(n, o = 0) {
  const a = n.w / 2 + o, b = n.h / 2 + o, cx = n.w / 2, cy = n.h / 2, sw = n.sweep ?? 360, q = (n.hole || 0); if (a <= 0 || b <= 0) return '';
  const full = (ra, rb, s) => `M${r2(cx - ra)} ${r2(cy)}A${r2(ra)} ${r2(rb)} 0 1 ${s} ${r2(cx + ra)} ${r2(cy)}A${r2(ra)} ${r2(rb)} 0 1 ${s} ${r2(cx - ra)} ${r2(cy)}Z`;
  if (sw >= 360) return full(a, b, 1) + (q ? full(a * q, b * q, 0) : '');
  const t0 = (n.start || 0) * Math.PI / 180, t1 = t0 + sw * Math.PI / 180, P = (t, k) => `${r2(cx + a * k * Math.cos(t))} ${r2(cy + b * k * Math.sin(t))}`, big = sw > 180 ? 1 : 0;
  return `M${P(t0, 1)}A${r2(a)} ${r2(b)} 0 ${big} 1 ${P(t1, 1)}L${q ? P(t1, q) + `A${r2(a * q)} ${r2(b * q)} 0 ${big} 0 ${P(t0, q)}` : `${r2(cx)} ${r2(cy)}`}Z`;
}
function poly(n) {
  const k = n.type === 'star' ? n.points * 2 : n.points, P = []; for (let i = 0; i < k; i++) { const t = -Math.PI / 2 + i * 2 * Math.PI / k, r = n.type === 'star' && i % 2 ? n.inner : 1; P.push([Math.cos(t) * r, Math.sin(t) * r]); }
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = n.w / (Math.max(...xs) - x0), sy = n.h / (Math.max(...ys) - y0);
  return 'M' + P.map(p => `${r2((p[0] - x0) * sx)} ${r2((p[1] - y0) * sy)}`).join('L') + 'Z';
}
function shapeD(n, o = 0) {
  if (n.type === 'ellipse') return ell(n, o); if (n.type === 'polygon' || n.type === 'star') return poly(n);
  if (n.type === 'path') return subsD(n.subs); if (n.type === 'line') return `M0 0H${r2(n.w)}`; return rr(n.w, n.h, n.radius, o);
}
const CAPS = { none: 'Sin punta', arrow: 'Flecha', dot: 'Punto' };
function paint(f, n, c) {
  if (f.type === 'solid') return [esc(f.color), f.opacity ?? 1];
  const id = did(c);
  if (f.type === 'image') {
    const u = c.img(f.img), im = m => `<image href="${esc(u)}" width="${r2(n.w)}" height="${r2(n.h)}" preserveAspectRatio="${m}"/>`;
    if (f.fit === 'tile') { const t = f.tile || 100; c.defs.push(`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${t}" height="${t}"><image href="${esc(u)}" width="${t}" height="${t}" preserveAspectRatio="xMidYMid slice"/></pattern>`); }
    else c.defs.push(`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${r2(n.w)}" height="${r2(n.h)}">${im(f.fit === 'fit' ? 'xMidYMid meet' : f.fit === 'stretch' ? 'none' : 'xMidYMid slice')}</pattern>`);
    return [`url(#${id})`, f.opacity ?? 1];
  }
  const st = (f.stops || []).map(s => `<stop offset="${s.pos}" stop-color="${esc(s.color)}" stop-opacity="${s.op ?? 1}"/>`).join(''), w = n.w, h = n.h || 1;
  if (f.type === 'radial') c.defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${r2(w * (f.cx ?? .5))} ${r2(h * (f.cy ?? .5))}) scale(${r2(w * (f.r ?? .5))} ${r2(h * (f.r ?? .5))})">${st}</radialGradient>`);
  else { const a = (f.angle ?? 90) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), l = (Math.abs(dx) * w + Math.abs(dy) * h) / 2; c.defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(w / 2 - dx * l)}" y1="${r2(h / 2 - dy * l)}" x2="${r2(w / 2 + dx * l)}" y2="${r2(h / 2 + dy * l)}">${st}</linearGradient>`); }
  return [`url(#${id})`, f.opacity ?? 1];
}
function fx(n, c) { // sombras y desenfoque
  const E = (n.effects || []).filter(e => e.visible !== false); if (!E.length) return '';
  const id = did(c), drops = E.filter(e => e.type === 'drop'), inn = E.filter(e => e.type === 'inner'), bl = E.find(e => e.type === 'blur');
  let pad = (n.strokeW || 0) + 4; for (const e of E) pad = Math.max(pad, e.blur * 2 + Math.abs(e.x || 0) + Math.abs(e.y || 0) + Math.abs(e.spread || 0) + (n.strokeW || 0) + 4);
  let s = '', top = 'SourceGraphic', layers = []; const flood = (e, i) => `<feFlood flood-color="${esc(e.color)}" flood-opacity="${e.opacity ?? .25}" result="f${i}"/>`;
  drops.forEach((e, i) => { s += `<feMorphology in="SourceAlpha" operator="${e.spread < 0 ? 'erode' : 'dilate'}" radius="${Math.abs(e.spread || 0)}" result="m${i}"/><feGaussianBlur in="${e.spread ? 'm' + i : 'SourceAlpha'}" stdDeviation="${e.blur / 2}"/><feOffset dx="${e.x}" dy="${e.y}" result="o${i}"/>${flood(e, i)}<feComposite in="f${i}" in2="o${i}" operator="in" result="d${i}"/>`; layers.push('d' + i); });
  layers.push(top);
  inn.forEach((e, j) => { const i = 'i' + j; s += `<feOffset in="SourceAlpha" dx="${e.x}" dy="${e.y}"/><feGaussianBlur stdDeviation="${e.blur / 2}" result="b${i}"/><feComposite in="SourceAlpha" in2="b${i}" operator="out" result="c${i}"/>${flood(e, i)}<feComposite in="f${i}" in2="c${i}" operator="in" result="d${i}"/>`; layers.push('d' + i); });
  s += `<feMerge result="all">${layers.map(l => `<feMergeNode in="${l}"/>`).join('')}</feMerge>`; if (bl) s += `<feGaussianBlur in="all" stdDeviation="${bl.blur / 2}"/>`;
  c.defs.push(`<filter id="${id}" filterUnits="userSpaceOnUse" x="${r2(-pad)}" y="${r2(-pad)}" width="${r2(n.w + 2 * pad)}" height="${r2(n.h + 2 * pad)}" color-interpolation-filters="sRGB">${s}</filter>`); return ` filter="url(#${id})"`;
}
function strokeSvg(n, c) {
  let s = ''; const W = n.strokeW || 0; if (!W) return ''; const vis = (n.strokes || []).filter(f => f.visible !== false);
  for (const f of vis) {
    const [p, o] = paint(f, n, c), al = n.type === 'line' ? 'center' : n.strokeAlign, box = !['path', 'polygon', 'star', 'line'].includes(n.type) && !(n.type === 'ellipse' && ((n.sweep ?? 360) < 360 || n.hole));
    let d, w = W, ex = ''; const dash = n.dash ? ` stroke-dasharray="${n.dash} ${n.dashGap ?? n.dash}"` : '';
    if (box) d = shapeD(n, al === 'inside' ? -W / 2 : al === 'outside' ? W / 2 : 0);
    else { d = shapeD(n); if (al !== 'center') { const id = did(c); w = W * 2; if (al === 'inside') { c.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`); ex = ` clip-path="url(#${id})"`; } else { const q = W * 2 + 2; c.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${-q}" y="${-q}" width="${r2(n.w + 2 * q)}" height="${r2(n.h + 2 * q)}"><path d="M${-q} ${-q}h${r2(n.w + 2 * q)}v${r2(n.h + 2 * q)}h${r2(-n.w - 2 * q)}Z" fill="#fff"/><path d="${d}" fill="#000"/></mask>`); ex = ` mask="url(#${id})"`; } } }
    if (n.capA || n.capB) for (const [k, side] of [[n.capA, 'start'], [n.capB, 'end']]) if (k && k !== 'none') { const id = did(c); c.defs.push(`<marker id="${id}" viewBox="-6 -6 12 12" markerWidth="6" markerHeight="6" orient="auto-start-reverse" overflow="visible">${k === 'dot' ? `<circle r="3" fill="${p}"/>` : `<path d="M-4 -4L0 0L-4 4" fill="none" stroke="${p}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`}</marker>`); ex += ` marker-${side}="url(#${id})"`; }
    s += `<path d="${d}" fill="none" stroke="${p}" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="${n.cap || (n.type === 'line' || n.type === 'path' ? 'round' : 'butt')}" stroke-linejoin="${n.join || (n.type === 'path' ? 'round' : 'miter')}"${dash}${ex}/>`;
  } return s;
}
function textSvg(n, c) {
  const t = textLayout(n), al = n.align, x = al === 'center' ? n.w / 2 : al === 'right' ? n.w : 0, off = n.auto === 'fixed' ? (n.valign === 'middle' ? (n.h - t.h) / 2 : n.valign === 'bottom' ? n.h - t.h : 0) : 0;
  const sp = t.lines.map((l, i) => `<tspan x="${r2(x)}" y="${r2(off + i * t.L + t.base)}">${esc(l) || '&#8203;'}</tspan>`).join('');
  const at = `font-family="${esc(n.font)}" font-size="${n.size}" font-weight="${n.weight}"${n.italic ? ' font-style="italic"' : ''}${n.ls ? ` letter-spacing="${n.ls}"` : ''}${n.deco ? ` text-decoration="${esc(n.deco)}"` : ''} text-anchor="${al === 'center' ? 'middle' : al === 'right' ? 'end' : 'start'}" xml:space="preserve" style="white-space:pre"`;
  let s = ''; for (const f of n.fills) if (f.visible !== false) { const [p, o] = paint(f, n, c); s += `<text ${at} fill="${p}" fill-opacity="${o}">${sp}</text>`; }
  for (const f of n.strokes) if (f.visible !== false) { const [p, o] = paint(f, n, c); s += `<text ${at} fill="none" stroke="${p}" stroke-opacity="${o}" stroke-width="${n.strokeW}">${sp}</text>`; }
  return s;
}
function kidsSvg(list, c) {
  let s = '', open = 0;
  for (const k of list) { if (k.mask && k.visible) { const id = did(c); c.defs.push(`<mask id="${id}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="-20000" y="-20000" width="40000" height="40000">${nodeSvg(k, { ...c, edit: false, defs: c.defs, get i() { return c.i; }, set i(v) { c.i = v; } })}</mask>`); s += `<g mask="url(#${id})">`; open++; if (c.edit) s += `<g opacity="0">${nodeSvg(k, c)}</g>`; } else s += nodeSvg(k, c); }
  return s + '</g>'.repeat(open);
}
function nodeSvg(n, c) {
  if (!n.visible && !c.force) return ''; const m = localM(n).map(v => Math.round(v * 1e4) / 1e4), box = !!n.children;
  const eff = n.effects && n.effects.length ? fx(n, c) : '', onG = eff && (n.type === 'group' || (box && (n.effects.some(e => e.type === 'blur' && e.visible !== false) || !n.fills.some(f => f.visible !== false))));
  let at = `transform="matrix(${m.join(' ')})"`; if (c.edit || c.ids) at += ` data-id="${esc(n.id)}"`; if (n.opacity < 1) at += ` opacity="${n.opacity}"`;
  let st = ''; if (n.blend && n.blend !== 'normal') st += `mix-blend-mode:${esc(n.blend)};`; if (c.edit && n.locked) st += 'pointer-events:none;'; if (c.click && c.click(n)) st += 'cursor:pointer;'; if (st) at += ` style="${st}"`;
  let own = '';
  if (n.type === 'text') own = c.hide === n.id ? '' : textSvg(n, c) + (c.edit || c.ids ? `<rect width="${r2(n.w)}" height="${r2(n.h)}" fill="transparent"/>` : '');
  else if (n.type !== 'group') {
    const d = shapeD(n); for (const f of n.fills || []) if (f.visible !== false && n.type !== 'line') { const [p, o] = paint(f, n, c); own += `<path d="${d}" fill="${p}" fill-opacity="${o}"${n.type === 'path' ? ` fill-rule="${n.rule || 'nonzero'}"` : ''}/>`; }
    own += strokeSvg(n, c);
    if (c.edit && (n.type === 'line' || n.type === 'path')) own += `<path d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(n.strokeW, 10 / S.zoom)}"/>`;
    if ((c.edit || c.ids) && isFrame(n) && !n.fills.some(f => f.visible !== false)) own += `<rect width="${r2(n.w)}" height="${r2(n.h)}" fill="transparent"/>`;
  }
  if (eff && !onG && own) own = `<g${eff}>${own}</g>`;
  let kids = '';
  if (box) { kids = kidsSvg(n.children, c); if (c.scroll && c.scroll[n.id]) kids = `<g transform="translate(0 ${-c.scroll[n.id]})">${kids}</g>`; if (n.type !== 'group' && n.clip && kids) { const id = did(c); c.defs.push(`<clipPath id="${id}"><path d="${rr(n.w, n.h, n.radius)}"/></clipPath>`); kids = `<g clip-path="url(#${id})">${kids}</g>`; }
    if (c.edit && n.grid && S.grids !== false) kids += gridSvg(n); }
  return `<g ${at}${onG ? eff : ''}>${own}${kids}</g>`;
}
function gridSvg(n) {
  const g = n.grid, k = Math.max(1, g.count), w = (n.w - 2 * g.margin - g.gutter * (k - 1)) / k; let s = ''; if (w <= 0) return '';
  for (let i = 0; i < k; i++) s += `<rect x="${r2(g.margin + i * (w + g.gutter))}" width="${r2(w)}" height="${r2(n.h)}" fill="#d92f5f" fill-opacity=".1"/>`; return `<g pointer-events="none">${s}</g>`;
}

/* ---------- SVG suelto y exportación ---------- */
function bleed(n) { let l = 0, t = 0, r = 0, b = 0; const s = n.strokes && n.strokes.some(f => f.visible !== false) ? (n.strokeAlign === 'inside' && n.type !== 'line' ? 0 : n.strokeW * (n.capA || n.capB ? 4 : 1)) : 0; l = t = r = b = s; for (const e of n.effects || []) if (e.visible !== false && e.type !== 'inner') { const q = e.blur + (e.spread || 0); l = Math.max(l, q - (e.x || 0)); r = Math.max(r, q + (e.x || 0)); t = Math.max(t, q - (e.y || 0)); b = Math.max(b, q + (e.y || 0)); } return [l, t, r, b].map(Math.ceil); }
function soloSvg(n, o = {}) {
  const c = mkCtx({ img: o.data ? id => S.doc.images[id] || '' : imgUrl, force: false, ...o.ctx }), B = o.bleed === false ? [0, 0, 0, 0] : bleed(n);
  const q = { ...n, visible: true, x: 0, y: 0 }, b = boxOf(corners(localM(q), q.w, q.h)); q.x = B[0] - b.x; q.y = B[1] - b.y;
  const w = Math.max(1, r2(b.w + B[0] + B[2])), h = Math.max(1, r2(b.h + B[1] + B[3])), body = nodeSvg(q, c);
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${o.css ? `<style>${o.css}</style>` : ''}${c.defs.join('')}</defs>${body}</svg>` };
}
const FONTS = { 'Figtree': 'figtree', 'Inter': 'inter', 'Montserrat': 'montserrat', 'Space Grotesk': 'space-grotesk', 'Bricolage Grotesque': 'bricolage-grotesque', 'Playfair Display': 'playfair-display', 'Lora': 'lora', 'DM Serif Display': 'dm-serif-display', 'Abril Fatface': 'abril-fatface', 'Bebas Neue': 'bebas-neue', 'Caveat': 'caveat', 'JetBrains Mono': 'jetbrains-mono' };
const FIXED = new Set(['DM Serif Display', 'Abril Fatface', 'Bebas Neue']);
const face = (k, src) => `@font-face{font-family:"${k}";src:url(${src}) format("woff2");font-weight:${FIXED.has(k) ? '400' : '100 900'};}`;
const fcache = {};
async function fontCssFor(n) {
  const used = new Set(); walk([n], k => { if (k.type === 'text') used.add(k.font); }); let s = '';
  for (const f of used) if (FONTS[f]) { fcache[f] = fcache[f] || await fetch('fonts/' + FONTS[f] + '.woff2').then(r => r.blob()).then(b => new Promise(ok => { const R = new FileReader(); R.onload = () => ok(R.result.replace(/^data:[^;]*/, 'data:font/woff2')); R.readAsDataURL(b); })); s += face(f, fcache[f]); } return s;
}
async function exportNode(n, fmt, scale = 1) {
  const css = await fontCssFor(n), o = soloSvg(n, { data: true, css }); if (fmt === 'svg') return { blob: new Blob([o.svg], { type: 'image/svg+xml' }), ...o };
  if (fmt === 'pdf') return { pdf: true, ...o };
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg); await im.decode(); if (css) await new Promise(r => setTimeout(r, 60));
  const k = Math.min(scale, 16000 / o.w, 16000 / o.h), cv = document.createElement('canvas'); cv.width = Math.round(o.w * k); cv.height = Math.round(o.h * k); const g = cv.getContext('2d');
  if (fmt === 'jpg') { g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); } g.drawImage(im, 0, 0, cv.width, cv.height);
  const blob = await new Promise(r => cv.toBlob(r, fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png', .93)); return { blob, ...o };
}

/* ---------- código ---------- */
const rgba = (h, o = 1) => o >= 1 ? h : `rgba(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)}, ${r2(o)})`;
function cssPaint(f) { const o = f.opacity ?? 1; if (f.type === 'solid') return rgba(f.color, o); if (f.type === 'image') return 'url("imagen.png")'; const st = f.stops.map(s => `${rgba(s.color, (s.op ?? 1) * o)} ${Math.round(s.pos * 100)}%`).join(', '); return f.type === 'radial' ? `radial-gradient(circle, ${st})` : `linear-gradient(${Math.round((f.angle ?? 90) + 90) % 360}deg, ${st})`; }
function cssOf(n, p, abs = true) {
  const o = {}, px = v => r2(v) + 'px', fl = p && p.layout && !n.abs, vis = (n.fills || []).filter(f => f.visible !== false);
  if (p && !fl && abs) { o.position = 'absolute'; o.left = px(n.x); o.top = px(n.y); } else if (n.children) o.position = 'relative';
  if (fl && n.sw === 'fill') o[p.layout.dir === 'h' ? 'flex' : 'align-self'] = p.layout.dir === 'h' ? '1' : 'stretch'; else if (n.sw !== 'hug' && !(n.type === 'text' && n.auto === 'w')) o.width = px(n.w);
  if (fl && n.sh === 'fill') o[p.layout.dir === 'v' ? 'flex' : 'align-self'] = p.layout.dir === 'v' ? '1' : 'stretch'; else if (n.sh !== 'hug' && n.type !== 'text') o.height = px(n.h);
  const L = n.layout; if (L) { o.display = 'flex'; if (L.dir === 'v') o['flex-direction'] = 'column'; const J = { start: 'flex-start', end: 'flex-end', center: 'center', between: 'space-between' }; o['justify-content'] = J[L.just] || J.start; o['align-items'] = J[L.align] || J.start; if (L.gap) o.gap = px(L.gap); if (L.pt || L.pr || L.pb || L.pl) o.padding = [L.pt, L.pr, L.pb, L.pl].map(px).join(' '); }
  if (n.type === 'text') { o['font-family'] = `"${n.font}", sans-serif`; o['font-size'] = px(n.size); o['font-weight'] = n.weight; o['line-height'] = n.lh; if (n.ls) o['letter-spacing'] = px(n.ls); if (n.align !== 'left') o['text-align'] = n.align; if (n.italic) o['font-style'] = 'italic'; if (n.deco) o['text-decoration'] = n.deco; if (n.tcase) o['text-transform'] = n.tcase === 'upper' ? 'uppercase' : 'lowercase'; if (n.auto === 'w') o['white-space'] = 'nowrap'; if (vis[0]) { if (vis[0].type === 'solid') o.color = cssPaint(vis[0]); else { o.background = cssPaint(vis[0]); o['background-clip'] = 'text'; o.color = 'transparent'; } } }
  else if (vis.length) o.background = [...vis].reverse().map((f, i, a) => f.type === 'solid' && i < a.length - 1 ? `linear-gradient(${cssPaint(f)}, ${cssPaint(f)})` : cssPaint(f)).join(', ');
  if (n.radius && n.radius.some(Boolean)) o['border-radius'] = new Set(n.radius).size === 1 ? px(n.radius[0]) : n.radius.map(px).join(' '); if (n.type === 'ellipse') o['border-radius'] = '50%';
  const st = (n.strokes || []).find(f => f.visible !== false); if (st && n.type !== 'text') o.border = `${px(n.strokeW)} ${n.dash ? 'dashed' : 'solid'} ${st.type === 'solid' ? cssPaint(st) : '#000'}`;
  const sh = (n.effects || []).filter(e => e.visible !== false && e.type !== 'blur').map(e => `${e.type === 'inner' ? 'inset ' : ''}${px(e.x)} ${px(e.y)} ${px(e.blur)} ${e.spread ? px(e.spread) + ' ' : ''}${rgba(e.color, e.opacity)}`); if (sh.length) o[n.type === 'text' ? 'text-shadow' : 'box-shadow'] = sh.join(', ');
  const b = (n.effects || []).find(e => e.type === 'blur' && e.visible !== false); if (b) o.filter = `blur(${px(b.blur / 2)})`;
  if (n.opacity < 1) o.opacity = r2(n.opacity); if (n.rot) o.transform = `rotate(${r2(n.rot)}deg)`; if (n.clip) o.overflow = 'hidden'; if (n.blend !== 'normal') o['mix-blend-mode'] = n.blend; return o;
}
const cssText = o => Object.entries(o).map(([k, v]) => `${k}: ${v};`).join('\n');
function htmlOf(n) {
  const css = [], cnt = {}; const cls = k => { const b = k.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/^(\d)/, 'n$1') || 'capa'; cnt[b] = (cnt[b] || 0) + 1; return cnt[b] > 1 ? b + '-' + cnt[b] : b; };
  const go = (k, p, ind) => { if (!k.visible) return ''; const c = cls(k), s = '  '.repeat(ind); if (['path', 'line', 'star', 'polygon'].includes(k.type)) { const q = soloSvg({ ...k, effects: [], rot: 0, opacity: 1 }, { data: true, bleed: false }).svg.replace('<svg ', `<svg class="${c}" overflow="visible" `); const st = cssOf({ ...k, fills: [], strokes: [], effects: [] }, p); css.push(`.${c} {\n  ${cssText(st).replace(/\n/g, '\n  ')}\n}`); return s + q + '\n'; }
    css.push(`.${c} {\n  ${cssText(cssOf(k, p)).replace(/\n/g, '\n  ')}\n}`); if (k.type === 'text') return `${s}<div class="${c}">${esc(k.text).replace(/\n/g, '<br>')}</div>\n`; if (!k.children) return `${s}<div class="${c}"></div>\n`; return `${s}<div class="${c}">\n${k.children.map(x => go(x, k, ind + 1)).join('')}${s}</div>\n`; };
  const body = go(n, null, 1); return `<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>${esc(n.name)}</title>\n<style>\n* { box-sizing: border-box; margin: 0; }\n${css.join('\n')}\n</style>\n<body>\n${body}</body>\n</html>\n`;
}
