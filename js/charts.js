/* Gráficos em SVG puro (sem bibliotecas). */
const Charts = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  // Colunas (ano atual) + linha (ano anterior), com rótulos
  function barLine({labels, bars, line, fmt, th, compact}) {
    const W = compact ? 520 : 900, H = compact ? 460 : 400, pl = 8, pr = 8, pt = 34, pb = 30;
    const iw = W - pl - pr, ih = H - pt - pb, n = labels.length, slot = iw / n;
    const all = bars.concat(line).filter(v => v != null);
    const max = (Math.max(...all, 1)) * 1.08;
    const y = v => pt + ih - (v / max) * ih;
    const fs = compact ? 12.5 : 13;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Faturamento mensal">`;
    s += `<line x1="${pl}" x2="${W - pr}" y1="${pt + ih}" y2="${pt + ih}" stroke="#d9dde6"/>`;
    labels.forEach((l, i) => {
      const cx = pl + slot * i + slot / 2;
      s += `<text x="${cx}" y="${H - 9}" text-anchor="middle" font-size="${fs}" fill="#222">${esc(l)}</text>`;
      const b = bars[i];
      if (b != null) {
        const bw = slot * 0.82, top = y(b);
        s += `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${pt + ih - top}" fill="${th.c3}"/>`;
        s += `<text x="${cx}" y="${pt + ih - 7}" text-anchor="middle" font-size="${fs}" fill="#111">${fmt(b)}</text>`;
      }
    });
    const pts = line.map((v, i) => v == null ? null : [pl + slot * i + slot / 2, y(v), v]);
    const path = pts.filter(Boolean).map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    if (path) s += `<polyline points="${path}" fill="none" stroke="${th.c2}" stroke-width="3" stroke-linejoin="round"/>`;
    pts.forEach(p => { if (p) s += `<text x="${p[0]}" y="${p[1] - 9}" text-anchor="middle" font-size="${fs}" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${fmt(p[2])}</text>`; });
    return s + '</svg>';
  }

  // Rosca
  function donut(items, th) {
    const tot = items.reduce((a, i) => a + i.value, 0);
    if (!tot) return '<div class="muted">Sem dados</div>';
    const r = 62, sw = 32, C = 2 * Math.PI * r;
    let off = 0, arcs = '', labs = '';
    items.forEach(it => {
      const f = it.value / tot, len = f * C;
      arcs += `<circle r="${r}" cx="100" cy="100" fill="none" stroke="${it.color}" stroke-width="${sw}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)" stroke-linecap="butt"/>`;
      if (f >= 0.04) {
        const a = (off + len / 2) / C * 2 * Math.PI - Math.PI / 2;
        labs += `<text x="${100 + r * Math.cos(a)}" y="${100 + r * Math.sin(a) + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${Math.round(f * 100)}%</text>`;
      }
      off += len;
    });
    const svg = `<svg viewBox="0 0 200 200">${arcs}${labs}</svg>`;
    const lg = items.map(i => `<li><s style="background:${i.color}"></s>${esc(i.label)}</li>`).join('');
    return `<div class="donut">${svg}<ul>${lg}</ul></div>`;
  }

  // Área acumulada por dia, com 3 destaques (dia 10, 20 e último)
  function cumulative({days, series, th, fmt, compact}) {
    const W = compact ? 520 : 900, H = 300, pl = 14, pr = 14, pt = 70, pb = 26;
    const iw = W - pl - pr, ih = H - pt - pb;
    const last = series.lastDay;                 // último dia com dado
    const max = Math.max(series.cum[last - 1] || 1, 1);
    const x = d => pl + (d - 1) / (days - 1) * iw;
    const y = v => pt + ih - v / max * ih;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Acumulado no mês">`;
    s += `<defs><linearGradient id="gA" x1="0" x2="1"><stop offset="0" stop-color="${th.c4}"/><stop offset="1" stop-color="${th.c2}"/></linearGradient>
      <linearGradient id="gB" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${th.c4}"/><stop offset="1" stop-color="${th.c2}"/></linearGradient></defs>`;
    let p = `M${x(1)},${y(0)}`;
    for (let d = 1; d <= last; d++) p += ` L${x(d).toFixed(1)},${y(series.cum[d - 1]).toFixed(1)}`;
    p += ` L${x(last)},${y(0)} Z`;
    s += `<path d="${p}" fill="url(#gA)"/>`;
    for (let d = 1; d <= days; d++) {
      if (compact && d % 2 === 0 && d !== days) continue;
      s += `<text x="${x(d)}" y="${H - 7}" text-anchor="middle" font-size="${compact ? 13 : 12}" fill="#444">${d}</text>`;
    }
    const marks = [...new Set([Math.min(10, last), Math.min(20, last), last])].filter(d => d >= 1);
    marks.forEach(d => {
      const v = series.cum[d - 1], bx = Math.min(Math.max(x(d) - 62, 2), W - 126), by = Math.max(y(v) - 58, 4);
      s += `<rect x="${bx}" y="${by}" width="124" height="38" fill="url(#gB)" stroke="${th.c3}" opacity=".95"/>`;
      s += `<text x="${bx + 62}" y="${by + 25}" text-anchor="middle" font-size="${compact ? 18 : 16}" fill="#fff" font-family="Georgia,serif">${fmt(v)}</text>`;
    });
    return s + '</svg>';
  }

  return {barLine, donut, cumulative, esc};
})();
