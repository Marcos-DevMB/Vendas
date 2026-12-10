/* Indicadores de Faturamento – PWA multiempresa */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = Charts.esc;
const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESES_L = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const UFS = {AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
const DEFAULT_RULES = 'MOIDO=Moído\nBOB=Bobina\nSUCATA=Sucata\nGRAN=Grânulos';
const DEFAULT_CFG = () => ({ativa: 'coplast', empresas: [
  {id: 'coplast', nome: 'Coplast Industria', sub: 'Indicadores de Faturamento', cor: '#2F5597', logo: 'assets/coplast.png', uf: 'AM', regras: DEFAULT_RULES, rel: '2922'},
  {id: 'riolimpo', nome: 'Riolimpo', sub: 'Indicadores de Faturamento', cor: '#2E8B3E', logo: 'assets/riolimpo.jpg', uf: 'AM', regras: DEFAULT_RULES, rel: '2925'},
]});

const S = {cfg: null, rows: {}, view: 'ano', ano: null, mes: null, pending: null,
  tab: {from: '', to: '', tipo: 'todos', dims: ['cli'], liq: false, q: '', nf: '', sort: {k: 'val', dir: -1}}};

/* ---------- formatação ---------- */
const nf0 = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 0});
const nf2 = new Intl.NumberFormat('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const mi = (v, d = 1) => (v / 1e6).toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const brl = v => 'R$ ' + nf2.format(v);
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const title = s => String(s).toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const emp = () => S.cfg.empresas.find(e => e.id === S.cfg.ativa);
const rowsOf = () => S.rows[S.cfg.ativa] || [];
const cloud = () => Nuvem.on();
const conn = () => { const c = S.cfg.conector || {}, k = window.CONFIG || {}; return {url: c.url || k.conectorLocal || '', min: Math.max(5, +c.min || +k.atualizarMin || 30)}; };
const pad2 = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const fmtDT = v => v ? new Date(v).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '';
const fresh = e => cloud() ? e.nuvemHb : e.sync;
function toast(msg, ms = 3200) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }

/* ---------- tema por empresa ---------- */
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hexRgb(a).map((v, i) => Math.round(v + (hexRgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const themeOf = hex => ({c1: mix(hex, '#000000', .45), c2: hex, c3: mix(hex, '#ffffff', .4), c4: mix(hex, '#ffffff', .62), c5: mix(hex, '#ffffff', .88)});
function applyTheme() {
  const e = emp(), th = themeOf(e.cor), r = document.documentElement.style;
  ['c1', 'c2', 'c3', 'c4', 'c5'].forEach(k => r.setProperty('--' + k, th[k]));
  document.querySelector('meta[name=theme-color]').content = e.cor;
  const lg = $('#logo');
  if (e.logo) { lg.src = e.logo; lg.hidden = false; } else lg.hidden = true;
  $('#ttl').textContent = e.nome;
  document.title = e.nome + ' – Indicadores';
  return th;
}

/* ---------- classificação ---------- */
function decorate(rows, e) {
  const rules = (e.regras || DEFAULT_RULES).split('\n').map(l => l.split('=')).filter(p => p.length >= 2 && p[0].trim())
    .map(p => [norm(p[0].trim()), p.slice(1).join('=').trim()]);
  rows.forEach(r => {
    r.t = /SERVIC/.test(norm(r.grupo) + ' ' + norm(r.top)) ? 'S' : 'I';
    const p = norm(r.prod), hit = rules.find(x => p.includes(x[0]));
    r.cat = hit ? hit[1] : 'Outros';
  });
  return rows;
}

/* ---------- importação ---------- */
const nk = s => norm(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const COLS = {
  d: ['dtnegoc', 'data', 'dtnegociacao'], nota: ['nronota', 'nota', 'numnota'], cli: ['nomedoparceiro', 'parceiro', 'cliente'],
  uf: ['ufparceiro', 'uf'], grupo: ['descricaodogrupo', 'grupo'], cod: ['codproduto'], prod: ['descprodutos', 'produto', 'descproduto'],
  un: ['un'], qtd: ['qtdenegoc', 'qtde', 'quantidade'], vu: ['valorunitario'], val: ['valoritens', 'valor', 'valortotal'],
  top: ['descricaodatop', 'top'], cr: ['nomecr', 'centroderesultado', 'centroderesultado'],
};
function parseDate(v) {
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
  if (typeof v === 'string') {
    const t = v.trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
    m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}
function num(v) {
  if (typeof v === 'number') return v;
  let t = String(v == null ? '' : v).replace(/[^\d,.\-]/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t); return isNaN(n) ? 0 : n;
}
/** aoa = matriz de linhas (como sai do Excel). Procura a linha de cabeçalho automaticamente. */
function normalize(aoa) {
  let hi = -1, map = {};
  for (let i = 0; i < Math.min(aoa.length, 30) && hi < 0; i++) {
    const keys = aoa[i].map(nk);
    if (keys.some(k => COLS.d.includes(k)) && keys.some(k => COLS.val.includes(k))) {
      hi = i; Object.keys(COLS).forEach(f => { const j = keys.findIndex(k => COLS[f].includes(k)); if (j >= 0) map[f] = j; });
    }
  }
  if (hi < 0) throw new Error('Não encontrei o cabeçalho. A planilha precisa ter as colunas "Dt.Negoc.", "Nome do Parceiro", "Desc.Produtos" e "Valor Itens" (modelo do relatório 2922).');
  const miss = ['d', 'cli', 'val'].filter(f => map[f] == null);
  if (miss.length) throw new Error('Faltam colunas obrigatórias: ' + miss.join(', '));
  const rows = []; let skipped = 0;
  for (let i = hi + 1; i < aoa.length; i++) {
    const a = aoa[i], g = f => map[f] == null ? '' : a[map[f]];
    const d = parseDate(g('d')), cli = String(g('cli')).trim();
    if (!d || !cli) { if (a.some(c => c !== '' && c != null)) skipped++; continue; }
    rows.push({d, nota: String(g('nota')).replace(/\.0$/, ''), cli, uf: String(g('uf')).trim().toUpperCase(), grupo: String(g('grupo')).trim(),
      cod: String(g('cod')).replace(/\.0$/, ''), prod: String(g('prod')).trim(), un: String(g('un')).trim(), qtd: num(g('qtd')), vu: num(g('vu')),
      val: num(g('val')), top: String(g('top')).trim(), cr: String(g('cr')).trim()});
  }
  return {rows, skipped};
}
let xp;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve();
  if (xp) return xp;
  xp = new Promise((res, rej) => {
    const urls = ['lib/xlsx.full.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'];
    let i = 0;
    const next = () => {
      if (i >= urls.length) { xp = null; return rej(new Error('Não foi possível carregar a biblioteca de planilhas (precisa de internet na 1ª vez).')); }
      const s = document.createElement('script'); s.src = urls[i++];
      s.onload = () => window.XLSX ? res() : next(); s.onerror = next; document.head.appendChild(s);
    };
    next();
  });
  return xp;
}
async function readFile(file) {
  await loadXLSX();
  const wb = XLSX.read(await file.arrayBuffer(), {type: 'array'});
  const ws = wb.Sheets[wb.SheetNames[0]];
  return normalize(XLSX.utils.sheet_to_json(ws, {header: 1, raw: true, defval: ''}));
}
async function saveRows(id) { await Store.set('rows:' + id, S.rows[id]); }
async function saveCfg() { await Store.set('cfg', S.cfg); }
function summarize(rows) {
  const dates = rows.map(r => r.d).sort();
  return {n: rows.length, from: dates[0], to: dates[dates.length - 1], tot: rows.reduce((a, r) => a + r.val, 0)};
}
const dBR = iso => iso ? iso.split('-').reverse().join('/') : '';

/* ---------- agregações ---------- */
function monthly(rows, y) {
  const a = Array.from({length: 12}, () => ({t: 0, i: 0, s: 0, n: 0}));
  rows.forEach(r => { if (+r.d.slice(0, 4) !== y) return; const o = a[+r.d.slice(5, 7) - 1]; o.t += r.val; if (r.t === 'S') o.s += r.val; else o.i += r.val; o.n++; });
  return a;
}
const years = rows => [...new Set(rows.map(r => +r.d.slice(0, 4)))].sort((a, b) => a - b);
function ensurePeriod() {
  const rows = rowsOf(); if (!rows.length) return;
  const ys = years(rows);
  if (!ys.includes(S.ano)) S.ano = ys[ys.length - 1];
  const m = monthly(rows, S.ano).map((x, i) => x.n ? i : -1).filter(i => i >= 0);
  if (S.mes == null || !m.length || (S.mes != null && !monthly(rows, S.ano)[S.mes].n)) S.mes = m.length ? m[m.length - 1] : 0;
}

/* ---------- telas ---------- */
const kpi = (l, v, u) => `<div class="kpi"><small>${l}</small><b>${v}</b><span>${u}</span></div>`;
const emptyView = () => cloud() ? `<div class="card empty"><h2>Nenhum dado ainda</h2><p class="muted">Os dados chegam da base online assim que o conector enviar do Sankhya.</p><div class="row" style="justify-content:center"><button class="btn" data-act="syncnow">Atualizar agora</button></div></div>` : `<div class="card empty"><h2>Nenhum dado ainda</h2><p class="muted">Importe a planilha de faturamento (relatório 2922) em <b>Ajustes → Importar planilha</b>, ou veja o app com dados de exemplo.</p>
  <div class="row" style="justify-content:center"><button class="btn" data-act="view" data-v="cfg">Importar planilha</button><button class="btn sec" data-act="demo">Carregar dados de exemplo</button></div></div>`;

function selects(withMonth) {
  const rows = rowsOf(), ys = years(rows);
  return `<div class="bar"><label>Ano <select data-chg="ano">${ys.map(y => `<option ${y === S.ano ? 'selected' : ''}>${y}</option>`).join('')}</select></label>` +
    (withMonth ? `<label>Mês <select data-chg="mes">${MESES_L.map((m, i) => `<option value="${i}" ${i === S.mes ? 'selected' : ''}>${m}</option>`).join('')}</select></label>` : '') + '</div>';
}

function viewAno(th) {
  const rows = rowsOf(); if (!rows.length) return emptyView();
  const y = S.ano, cur = monthly(rows, y), prev = monthly(rows, y - 1), compact = innerWidth < 600;
  const sum = (a, k) => a.reduce((x, m) => x + m[k], 0);
  const tc = sum(cur, 't'), tp = sum(prev, 't'), nm = cur.filter(m => m.n).length || 1, media = tc / nm, proj = media * 12;
  const mx = Math.max(tc, tp, 1), up = proj >= tp;
  const fmt = compact ? (v => mi(v, 1)) : (v => nf0.format(v));
  const bars = cur.map(m => m.n ? m.t : null), line = prev.map(m => m.n ? m.t : null);
  const pct = tp ? (tc / tp * 100) : 0;
  return selects(false) + `<div class="grid g-top">
    <div class="card"><div class="hb"><span class="lbl">${y}</span><i style="width:${tc / mx * 62}%;background:${th.c4}"></i><em>${mi(tc, 0)}Mi</em></div>
      <div class="hb"><span class="lbl">${y - 1}</span><i style="width:${tp / mx * 62}%;background:${th.c2}"></i><em>${mi(tp, 0)}Mi</em></div>
      <div class="muted" style="margin-left:52px">${tp ? nf2.format(pct).replace(',00', '') + '% de ' + (y - 1) : 'sem ' + (y - 1) + ' para comparar'}</div></div>
    ${kpi('Indústria', mi(sum(cur, 'i'), 0), 'Mi')}${kpi('Prest. Serviços', mi(sum(cur, 's'), 0), 'Mi')}</div>
  <div class="card chart"><div class="proj">
    <div><span class="arrow ${up ? 'up' : 'down'}">${up ? '⬆' : '⬇'}</span><div>${mi(media, 3)}Mi<small>Média</small></div></div>
    <div><span class="arrow ${up ? 'up' : 'down'}">${up ? '⬆' : '⬇'}</span><div>${mi(proj, 3)}Mi<small>Projetado</small></div></div></div>
    <div class="legend" style="justify-content:flex-end"><span><s style="background:${th.c3}"></s>${y}</span><span><s style="background:${th.c2};height:3px;margin-bottom:3px"></s>${y - 1}</span></div>
    ${Charts.barLine({labels: MESES, bars, line, fmt, th, compact})}</div>`;
}

function viewMes(th) {
  const all = rowsOf(); if (!all.length) return emptyView();
  const y = S.ano, m = S.mes, ym = `${y}-${String(m + 1).padStart(2, '0')}`, e = emp();
  const rows = all.filter(r => r.d.startsWith(ym));
  if (!rows.length) return selects(true) + '<div class="card empty muted">Sem lançamentos neste mês.</div>';
  const tot = rows.reduce((a, r) => a + r.val, 0), ind = rows.filter(r => r.t === 'I').reduce((a, r) => a + r.val, 0), srv = tot - ind;
  const pI = tot ? ind / tot * 100 : 0, pS = 100 - pI;
  const by = (list, f) => { const o = {}; list.forEach(r => { const k = f(r); o[k] = (o[k] || 0) + r.val; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const cli = by(rows, r => r.cli), top = cli.slice(0, 5), topSum = top.reduce((a, x) => a + x[1], 0), outros = tot - topSum;
  const topMax = top.length ? top[0][1] : 1;
  const sede = e.uf || 'AM', dentro = rows.filter(r => r.uf === sede).reduce((a, r) => a + r.val, 0);
  const cats = by(rows.filter(r => r.t === 'I'), r => r.cat);
  const cols = [th.c1, th.c2, th.c3, th.c4, th.c5];
  const dim = new Date(y, m + 1, 0).getDate(), perDay = Array(dim).fill(0); let lastDay = 1;
  rows.forEach(r => { const d = +r.d.slice(8, 10); perDay[d - 1] += r.val; if (d > lastDay) lastDay = d; });
  let acc = 0; const cum = perDay.map(v => acc += v);
  const hb = (c, p, lab) => `<div class="hb"><i style="width:${Math.max(p, 1) * 0.7}%;background:${c}"></i><em>${lab}</em></div>`;
  return selects(true) + `<div class="grid g-top3">
    <div class="card"><div class="legend"><span><s style="background:${th.c1}"></s>Indústria</span><span><s style="background:${th.c3}"></s>Prest. Serv.</span></div>
      ${hb(th.c3, pS, nf2.format(pS).replace(/,?0+$/, '') + '%')}${hb(th.c1, pI, nf2.format(pI).replace(/,?0+$/, '') + '%')}</div>
    ${kpi('Geral', mi(tot, 1), 'Mi (R$)')}${kpi('Indústria', mi(ind, 1), 'Mi (R$)')}${kpi('Prest. Serviços', mi(srv, 1), 'Mi (R$)')}</div>
  <div class="grid g-mid">
    <div class="card top5">${top.map(([n, v]) => `<div class="r"><span class="n" title="${esc(n)}">${esc(title(n))}</span><span class="t"><i style="width:${v / topMax * 100}%">${Math.round(v / tot * 100)}%</i></span></div>`).join('')}
      <div class="note">*Outros: R$ ${mi(outros, 0)}M (${Math.round(outros / tot * 100)}%)</div></div>
    <div class="card">${Charts.donut([{label: UFS[sede] || sede, value: dentro, color: th.c2}, {label: 'Fora do Estado', value: tot - dentro, color: th.c3}], th)}</div>
    <div class="card">${Charts.donut(cats.map(([l, v], i) => ({label: l, value: v, color: cols[i % 5]})), th)}</div></div>
  <div class="card chart">${Charts.cumulative({days: dim, series: {cum, lastDay}, th, compact: innerWidth < 600, fmt: v => nf0.format(v)})}</div>`;
}

/* ----- tabela ----- */
function tabRows() {
  const t = S.tab, q = norm(t.q), nfq = String(t.nf || '').trim(), dims = t.dims && t.dims.length ? t.dims : ['cli'], dc = dims.includes('cli'), dp = dims.includes('prod'), dn = dims.includes('nf'), dr = dims.includes('cr');
  const rows = rowsOf().filter(r => (!t.from || r.d >= t.from) && (!t.to || r.d <= t.to) &&
    (t.tipo === 'todos' || (t.tipo === 'ind' ? r.t === 'I' : r.t === 'S')) && (!q || norm(r.cli + ' ' + r.prod + ' ' + (r.cr || '')).includes(q)) && (!nfq || String(r.nota).includes(nfq)));
  const g = {};
  rows.forEach(r => {
    const k = [dn ? r.nota : '', dc ? r.cli : '', dp ? r.prod : '', dr ? (r.cr || '(sem CR)') : ''].join('\u0001');
    const o = g[k] || (g[k] = {cli: r.cli, prod: r.prod, cr: r.cr || '(sem CR)', uf: r.uf, un: r.un, nf: r.nota, d: r.d, itens: 0, qtd: 0, val: 0, liq: 0, notas: new Set(), clis: new Set()});
    o.itens++; if (r.d < o.d) o.d = r.d; o.qtd += r.qtd; o.val += r.val; o.liq += (r.liq != null ? r.liq : r.val); o.notas.add(r.nota); o.clis.add(r.cli);
  });
  const list = Object.values(g), tot = list.reduce((a, o) => a + o.val, 0), totL = list.reduce((a, o) => a + o.liq, 0);
  const cols = [dn && ['d', 'Data'], dn && ['nf', 'NF'], (dc || dn) && ['cli', 'Cliente'], dp && ['prod', 'Produto'], dr && ['cr', 'Centro de Resultado'], (dc || dn) && ['uf', 'UF'], dp && ['un', 'Un.'],
    dp && ['qtd', 'Qtde', 1], dn && ['itens', 'Itens', 1], dc && !dn && ['notas', 'Notas', 1], dp && !dc && !dn && ['nc', 'Clientes', 1], ['val', 'Valor (R$)', 1], t.liq && ['liq', 'Vlr líquido (R$)', 1], ['pct', '%', 1]].filter(Boolean);
  list.forEach(o => { o.notas = o.notas.size; o.nc = o.clis.size; o.pct = tot ? o.val / tot * 100 : 0; });
  const {k, dir} = t.sort, ok = cols.some(c => c[0] === k) ? k : 'val';
  list.sort((a, b) => (typeof a[ok] === 'number' ? a[ok] - b[ok] : String(a[ok]).localeCompare(String(b[ok]), 'pt-BR')) * dir);
  return {list, cols, tot, totL, n: rows.length};
}
const cell = (o, k) => k === 'liq' ? nf2.format(o.liq) : k === 'd' ? dBR(o.d) : k === 'itens' ? o.itens : k === 'val' ? nf2.format(o.val) : k === 'qtd' ? nf0.format(o.qtd) : k === 'pct' ? nf2.format(o.pct) + '%' : k === 'notas' || k === 'nc' ? o[k] : esc(o[k]);
function renderTable() {
  const box = $('#tblwrap'); if (!box) return;
  const {list, cols, tot, totL, n} = tabRows();
  const arrow = k => S.tab.sort.k === k ? (S.tab.sort.dir < 0 ? ' ▼' : ' ▲') : '';
  box.innerHTML = `<div class="tw"><table><thead><tr>${cols.map(c => `<th class="${c[2] ? 'n' : ''}" data-act="sort" data-k="${c[0]}">${c[1]}${arrow(c[0])}</th>`).join('')}</tr></thead>
    <tbody>${list.map(o => `<tr>${cols.map(c => `<td class="${c[2] ? 'n' : ''}">${cell(o, c[0])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="muted">Nada encontrado.</td></tr>`}</tbody>
    <tfoot><tr><td colspan="${cols.findIndex(c => c[0] === 'val')}">Total — ${list.length} linhas (${n} itens)</td><td class="n">${nf2.format(tot)}</td>${S.tab.liq ? `<td class="n">${nf2.format(totL)}</td>` : ''}<td class="n">100%</td></tr></tfoot></table></div>`;
}
function hojeCards() {
  const e = emp(), all = rowsOf(), td = todayISO(), ym = td.slice(0, 7);
  const sum = list => { const t = list.reduce((a, r) => a + r.val, 0), i = list.filter(r => r.t === 'I').reduce((a, r) => a + r.val, 0); return {t, i, s: t - i, n: list.length}; };
  const day = sum(all.filter(r => r.d === td)), mon = sum(all.filter(r => r.d.slice(0, 7) === ym && r.d <= td));
  const last = all.reduce((a, r) => r.d <= td && r.d > a ? r.d : a, '');
  const sub = x => `Indústria ${brl(x.i)} · Serviços ${brl(x.s)}`;
  const f = fresh(e);
  return `<div class="grid g-hoje">
    <div class="card kp"><small>Faturado hoje · ${dBR(td)}</small><b>${brl(day.t)}</b><span>${day.n ? sub(day) + ` · ${nf0.format(day.n)} ${day.n === 1 ? 'item' : 'itens'}` : 'Nada lançado hoje até agora' + (last ? ` (último dia com lançamento: ${dBR(last)})` : '')}</span></div>
    <div class="card kp"><small>Acumulado do mês · ${MESES_L[+ym.slice(5) - 1]}/${ym.slice(0, 4)}</small><b>${brl(mon.t)}</b><span>${sub(mon)}</span></div>
  </div>${f ? `<div class="muted" style="margin:-4px 0 10px;text-align:right">Base verificada em ${fmtDT(f)}</div>` : ''}`;
}
function viewTab() {
  const rows = rowsOf(); if (!rows.length) return emptyView();
  const t = S.tab;
  if (!t.from) { const mx = rows.reduce((a, r) => r.d > a ? r.d : a, ''); t.to = mx; t.from = mx.slice(0, 8) + '01'; }
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="seg" data-k="${k}" data-v="${v}" aria-pressed="${t[k] === v}">${l}</button>`).join('')}</div>`;
  const MD = {cli: 'Cliente', prod: 'Produto', nf: 'NF', cr: 'Centro de Resultado'}, TP = {todos: 'Todos', ind: 'Indústria', srv: 'Serviços'};
  const fmtD = d => d.split('-').reverse().join('/');
  const resumo = `${t.hoje ? 'Hoje' : fmtD(t.from) + ' a ' + fmtD(t.to)} · ${['cli', 'prod', 'nf', 'cr'].filter(d => t.dims.includes(d)).map(d => MD[d]).join(' + ')} · ${TP[t.tipo]}${t.q ? ' · “' + esc(t.q) + '”' : ''}${t.nf ? ' · NF ' + esc(t.nf) : ''}`;
  return (t.hoje ? hojeCards() : '') + `<div class="fl">
    <button class="btn hoje ${t.hoje ? '' : 'sec'}" data-act="preset" data-p="hoje">Hoje</button>
    ${cloud() ? '<button class="btn sec" data-act="pedir" title="Pede ao conector para buscar no Sankhya agora">⟳ Buscar no Sankhya</button>' : ''}
    <button class="btn sec" data-act="fopen" aria-expanded="${!!t.fopen}">⚙ Filtros ${t.fopen ? '▴' : '▾'}</button>
    ${t.fopen ? '' : `<span class="muted">${resumo}</span>`}
    <button class="btn" data-act="export" style="margin-left:auto">⬇ Exportar Excel</button></div>
  ${t.fopen ? `<div class="card fpanel"><div class="fl">
    <label>De <input type="date" data-chg="from" value="${t.from}"></label><label>Até <input type="date" data-chg="to" value="${t.to}"></label>
    <div class="seg"><button data-act="preset" data-p="mes">Mês</button><button data-act="preset" data-p="ano">Ano</button><button data-act="preset" data-p="tudo">Tudo</button></div>
    <label>Buscar <input type="search" data-chg="q" placeholder="cliente ou produto" value="${esc(t.q)}"></label>
    <label>NF <input type="search" data-chg="nf" inputmode="numeric" placeholder="nº da nota" value="${esc(t.nf || '')}" style="width:120px"></label></div>
  <div class="fl" style="margin:0"><span class="muted">Agrupar por:</span><div class="seg">${[['cli', 'Cliente'], ['prod', 'Produto'], ['nf', 'NF'], ['cr', 'Centro de Resultado']].map(([v, l]) => `<button data-act="dim" data-v="${v}" aria-pressed="${t.dims.includes(v)}">${l}</button>`).join('')}</div>
    ${seg('tipo', [['todos', 'Todos'], ['ind', 'Indústria'], ['srv', 'Serviços']])}
    <div class="seg"><button data-act="liqtoggle" aria-pressed="${!!t.liq}">Vlr líquido</button></div></div>
  ${t.liq && t.dims.includes('prod') ? '<div class="muted" style="margin-top:8px">O líquido é por nota; por produto ele é rateado pela quantidade de cada item.</div>' : ''}</div>` : ''}
  <div id="tblwrap"></div>`;
}
async function exportTable() {
  const {list, cols} = tabRows(); const t = S.tab;
  const head = cols.map(c => c[1]), body = list.map(o => cols.map(c => c[0] === 'pct' ? +(o.pct / 100).toFixed(6) : c[0] === 'd' ? dBR(o.d) : o[c[0]]));
  const tot = list.reduce((a, o) => a + o.val, 0);
  const totL = list.reduce((a, o) => a + o.liq, 0);
  const foot = cols.map((c, i) => i === 0 ? 'TOTAL' : c[0] === 'val' ? tot : c[0] === 'liq' ? totL : c[0] === 'pct' ? 1 : '');
  const name = `Faturamento_${emp().nome.replace(/[^\w\-]+/g, '_')}_${t.from}_a_${t.to}_${['cli', 'prod', 'nf', 'cr'].filter(d => t.dims.includes(d)).map(d => ({cli: 'cliente', prod: 'produto', nf: 'NF', cr: 'CR'})[d]).join('_')}`;
  try {
    await loadXLSX();
    const ws = XLSX.utils.aoa_to_sheet([head, ...body, foot]);
    cols.forEach((c, ci) => { for (let r = 1; r <= body.length + 1; r++) { const a = XLSX.utils.encode_cell({r, c: ci}); if (ws[a] && typeof ws[a].v === 'number') ws[a].z = c[0] === 'pct' ? '0.00%' : c[0] === 'val' || c[0] === 'liq' ? '#,##0.00' : '#,##0'; } });
    ws['!cols'] = cols.map(c => ({wch: c[0] === 'cli' || c[0] === 'prod' || c[0] === 'cr' ? 40 : 14}));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Faturamento');
    XLSX.writeFile(wb, name + '.xlsx');
  } catch (err) { // sem biblioteca: CSV (abre no Excel)
    const csv = '﻿' + [head, ...body, foot].map(r => r.map(v => `"${String(typeof v === 'number' ? String(v).replace('.', ',') : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'})); a.download = name + '.csv'; a.click();
    toast('Exportei em CSV (a biblioteca do Excel não carregou).');
  }
}

/* ----- ajustes ----- */
function viewCfg() {
  const e = emp(), E = S.cfg.empresas, cl = cloud(), c = conn();
  const aparencia = `<div class="card sect"><h2>Empresa: aparência</h2>
    ${cl ? '<p class="muted" style="margin-top:0">Nome, cores e logo valem só neste aparelho.</p>' : ''}
    <div class="form">
      <label>Nome<input type="text" data-cf="nome" value="${esc(e.nome)}"></label>
      <label>Subtítulo<input type="text" data-cf="sub" value="${esc(e.sub)}"></label>
      <label>Cor do tema<input type="color" data-cf="cor" value="${e.cor}"></label>
      <label>Estado sede (para o gráfico "Fora do Estado")<select data-cf="uf">${Object.keys(UFS).map(u => `<option ${u === e.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label>Nº do relatório no Sankhya<input type="text" data-cf="rel" placeholder="2922" value="${esc(e.rel || '')}"></label>
      <label>Logo<div class="lg">${e.logo ? `<img src="${e.logo}" alt="">` : ''}<input type="file" accept="image/*" data-chg="logo"></div></label>
    </div>
    <label class="muted" style="display:block;margin-top:10px">Regras de categoria de produto (uma por linha: <b>PALAVRA=Categoria</b>; vale a 1ª que aparecer na descrição; o resto vira "Outros")
      <textarea data-cf="regras">${esc(e.regras || DEFAULT_RULES)}</textarea></label>
    <div class="row" style="margin-top:10px">${e.logo ? '<button class="btn sec" data-act="rmlogo">Remover logo</button>' : ''}
      ${E.length > 1 ? '<button class="btn warn" data-act="delemp">Excluir esta empresa</button>' : ''}</div></div>
  <div class="card sect"><h2>Nova empresa</h2><div class="row"><input type="text" id="newemp" placeholder="Nome da empresa"><button class="btn" data-act="addemp">Adicionar</button></div></div>`;
  if (cl) {
    return aparencia + `<div class="card sect"><h2>Conta e dados</h2>
      <p class="muted" style="margin-top:0">Conectado como <b>${esc(Nuvem.email())}</b>. Os dados vêm da base online e se atualizam sozinhos (o computador com o conector envia do Sankhya).</p>
      <p class="muted">${rowsOf().length ? `${nf0.format(rowsOf().length)} linhas de ${dBR(summarize(rowsOf()).from)} a ${dBR(summarize(rowsOf()).to)}` : 'Nenhum dado carregado para esta empresa.'}${fresh(e) ? ` · base verificada em ${fmtDT(fresh(e))}` : ''}</p>
      <div class="row"><button class="btn" data-act="syncnow">Atualizar agora</button><button class="btn sec" data-act="pedir">⟳ Buscar no Sankhya</button><button class="btn sec" data-act="logout">Sair</button></div></div>`;
  }
  return aparencia + `
  <div class="card sect"><h2>Sankhya (atualização automática)</h2>
    <p class="muted" style="margin-top:0">Funciona no computador onde o <b>conector</b> está rodando. Já vem preenchido com o padrão do site (<code>js/config.js</code>); só mude se precisar.</p>
    <div class="form">
      <label>Endereço do conector<input type="text" data-gf="url" placeholder="http://localhost:8787" value="${esc(c.url)}"></label>
      <label>Atualizar a cada (min)<input type="text" data-gf="min" placeholder="30" value="${esc(c.min)}"></label>
    </div>
    <p class="muted">${e.sync ? 'Última sincronização: ' + new Date(e.sync).toLocaleString('pt-BR') : 'Ainda não sincronizou.'}</p>
    <div class="row"><button class="btn" data-act="syncnow">Sincronizar agora</button></div></div>
  <div class="card sect"><h2>Importar planilha</h2>
    <p class="muted" style="margin-top:0">Use o mesmo modelo do relatório <b>2922 – Faturamento Geral</b> (.xls, .xlsx ou .csv). O cabeçalho é localizado automaticamente.</p>
    <div class="form"><label>Importar para a empresa<select id="impemp">${E.map(x => `<option value="${x.id}" ${x.id === e.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
      <label>Como atualizar<select id="impmode"><option value="replace">Substituir o período da planilha (recomendado)</option><option value="add">Apenas adicionar linhas</option></select></label>
      <label>Arquivo<input type="file" id="impfile" accept=".xls,.xlsx,.csv" data-chg="impfile"></label></div>
    <div id="impprev"></div></div>
  <div class="card sect"><h2>Dados desta empresa</h2><p class="muted" style="margin-top:0">${rowsOf().length ? `${nf0.format(rowsOf().length)} linhas — ${dBR(summarize(rowsOf()).from)} a ${dBR(summarize(rowsOf()).to)}` : 'Nenhum dado.'}</p>
    <div class="row"><button class="btn sec" data-act="demo">Carregar dados de exemplo</button><button class="btn warn" data-act="clear">Apagar dados desta empresa</button></div></div>
  <div class="card sect"><h2>Backup</h2><p class="muted" style="margin-top:0">Os dados ficam guardados neste aparelho/navegador. Use o backup para levar a base para outro aparelho.</p>
    <div class="row"><button class="btn sec" data-act="bkp">⬇ Baixar backup (.json)</button><label class="btn sec" style="cursor:pointer">⬆ Restaurar backup<input type="file" accept=".json" data-chg="restore" hidden></label></div></div>`;
}

/* ---------- render ---------- */
const BANNER = {ano: () => S.ano == null ? 'Faturamento' : `${S.ano - 1} x ${S.ano}`, mes: () => 'Desempenho no mês', tab: () => 'Faturamento detalhado', cfg: () => 'Ajustes'};
function visibleEmps() { // na nuvem, quem só tem acesso a uma empresa não vê as outras
  const E = S.cfg.empresas;
  if (!cloud()) return E;
  const com = E.filter(e => (S.rows[e.id] || []).length);
  return com.length ? com : E;
}
function render() {
  const th = applyTheme(); ensurePeriod();
  const vis = visibleEmps();
  $('#emps').innerHTML = vis.length > 1 ? vis.map(e => `<button class="emp" data-act="emp" data-id="${e.id}" aria-pressed="${e.id === S.cfg.ativa}">${e.logo ? `<img src="${e.logo}" alt="">` : `<span class="dot" style="background:${e.cor}"></span>`}${esc(e.nome.split(' ')[0])}</button>`).join('') : '';
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === S.view));
  $('#banner').textContent = BANNER[S.view]();
  $('#sub').textContent = emp().sub + (S.view === 'mes' && S.ano != null ? ` | ${MESES[S.mes] ? MESES[S.mes][0].toUpperCase() + MESES[S.mes].slice(1) : ''}/${S.ano}` : '');
  $('#main').innerHTML = {ano: viewAno, mes: viewMes, tab: viewTab, cfg: viewCfg}[S.view](th);
  if (S.view === 'tab') renderTable();
}

/* ---------- sincronização ---------- */
const byDate = (x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0;
// (A) base online: lê só os meses que mudaram
let pedindo = false;
async function pedirSankhya() {
  if (pedindo) return;
  if (!cloud() || !Nuvem.logado()) return toast('Esse botão precisa da base online (faça login).');
  pedindo = true;
  const btns = [...document.querySelectorAll('[data-act="pedir"]')], rot = btns.map(b => b.textContent);
  const set = t => btns.forEach(b => { b.disabled = !!t; b.textContent = t || '⟳ Buscar no Sankhya'; });
  try {
    set('Pedido enviado…');
    const st = await Nuvem.send('/rest/v1/pedidos', {quem: Nuvem.email()});
    if (st !== 201 && st !== 409) throw new Error('A base online recusou o pedido (' + st + '). Rode o arquivo atualizar-agora.sql no Supabase.');
    toast(st === 409 ? 'Já há uma atualização em andamento. Aguardando…' : 'Pedido enviado. O conector busca no Sankhya em instantes…', 6000);
    set('Buscando no Sankhya…');
    const fim = Date.now() + 5 * 60000;
    while (Date.now() < fim) {
      await new Promise(r => setTimeout(r, 5000));
      const pend = await Nuvem.get('/rest/v1/pedidos?atendido=is.null&select=id');
      if (!pend.length) { await syncAll(true); render(); return toast('Atualizado com o Sankhya.'); }
    }
    toast('O conector não respondeu. Veja se o computador do INICIAR.bat está ligado com a janela aberta.', 12000);
  } catch (err) {
    if (err.code === 'login') showLogin(err.message === 'login' ? '' : err.message);
    else toast(err.message === 'Failed to fetch' ? 'Sem conexão com a internet.' : err.message, 10000);
  } finally { pedindo = false; btns.forEach((b, i) => { b.disabled = false; b.textContent = rot[i]; }); }
}
async function syncCloud(e) {
  if (!e.rel) return false;
  const q = encodeURIComponent, R = '/rest/v1/base_mensal?';
  let meta = await Nuvem.get(`${R}select=mes,atualizado&rel=eq.${q(e.rel)}&order=mes`);
  const hb = meta.find(m => m.mes === '0000-00');
  meta = meta.filter(m => m.mes !== '0000-00');
  const prev = e.nuvem || {}, stamp = Object.fromEntries(meta.map(m => [m.mes, m.atualizado]));
  const want = meta.filter(m => prev[m.mes] !== m.atualizado).map(m => m.mes);
  const gone = Object.keys(prev).filter(m => !(m in stamp));
  const hbChanged = (hb && hb.atualizado) !== e.nuvemHb;
  e.nuvemHb = hb ? hb.atualizado : e.nuvemHb;
  if (!want.length && !gone.length) { if (hbChanged) await saveCfg(); return false; }
  let rows = e.nuvem ? (S.rows[e.id] || []).filter(r => !want.includes(r.d.slice(0, 7)) && !gone.includes(r.d.slice(0, 7))) : [];
  if (want.length) {
    const data = await Nuvem.get(`${R}select=mes,dados&rel=eq.${q(e.rel)}&mes=in.(${want.join(',')})`);
    data.forEach(x => { rows = rows.concat(x.dados || []); });
  }
  S.rows[e.id] = decorate(rows, e).sort(byDate);
  e.nuvem = stamp; e.sync = new Date().toISOString();
  await saveRows(e.id); await saveCfg();
  return true;
}
// (B) conector local (sem base online)
async function diagnose(base) {
  try { await fetch(base + '/status', {mode: 'no-cors', targetAddressSpace: 'loopback'}); }
  catch (_) { return 'não consegui falar com o conector. Confirme que a janela preta do INICIAR.bat está aberta e, se o Chrome perguntar, PERMITA o acesso a dispositivos na rede local (cadeado ao lado do endereço > Configurações do site).'; }
  return 'o conector está de pé, mas o navegador bloqueou a resposta. Confira "origens_permitidas" no conector.ini (deve ser o endereço do site, sem barra no final) e reinicie o conector.';
}
async function syncLocal(e) {
  const c = conn();
  if (!c.url || !e.rel) return false;
  const base = c.url.replace(/\/dados\.json.*$/, '').replace(/\/+$/, '');
  let r;
  try { r = await fetch(base + '/dados.json?rel=' + encodeURIComponent(e.rel), {targetAddressSpace: 'loopback'}); }
  catch (_) { throw new Error(await diagnose(base)); }
  const d = await r.json();
  if (!r.ok) throw new Error(d.erro || 'HTTP ' + r.status);
  if (!Array.isArray(d.rows) || !d.rows.length) throw new Error(d.erro || 'O conector ainda não tem dados.');
  const sm = summarize(d.rows), keep = (S.rows[e.id] || []).filter(x => x.d < sm.from || x.d > sm.to);
  S.rows[e.id] = decorate(keep.concat(d.rows), e).sort(byDate);
  e.sync = d.atualizado || new Date().toISOString();
  await saveRows(e.id); await saveCfg();
  return true;
}
let syncing = false, syncErr = false;
async function syncAll(quiet) {
  if (syncing) return false;
  syncing = true;
  let any = false; syncErr = false;
  try {
    if (cloud() && !Nuvem.logado()) { showLogin(); return false; }
    for (const e of S.cfg.empresas) {
      try { if (await (cloud() ? syncCloud(e) : syncLocal(e))) any = true; }
      catch (err) {
        if (err.code === 'login') { showLogin(err.message === 'login' ? '' : err.message); return any; }
        syncErr = true;
        if (!quiet) toast((cloud() ? 'Base online: ' : 'Conector: ') + (err.message === 'Failed to fetch' ? 'sem conexão com a internet.' : err.message), 12000);
      }
    }
  } finally { syncing = false; }
  if (cloud()) { // quem só tem acesso a uma empresa vai direto para ela
    const vis = visibleEmps();
    if (!vis.some(e => e.id === S.cfg.ativa)) { S.cfg.ativa = vis[0].id; S.ano = null; S.mes = null; S.tab.from = ''; await saveCfg(); any = true; }
  }
  if (any || (!quiet && (S.view === 'cfg' || S.view === 'tab'))) render();
  if (any && !quiet) toast(cloud() ? 'Dados atualizados.' : 'Atualizado com o Sankhya.');
  return any;
}
let syncT;
function startAuto() {
  clearInterval(syncT);
  if (cloud() || conn().url) syncT = setInterval(() => syncAll(true), conn().min * 60000);
}
// login
function showLogin(msg) {
  let el = $('#login');
  if (!el) { el = document.createElement('div'); el.id = 'login'; el.className = 'login'; document.body.appendChild(el); }
  el.hidden = false;
  const e = emp();
  el.innerHTML = `<form class="card" id="loginform">${e.logo ? `<img src="${e.logo}" alt="">` : ''}<h2>Indicadores de Faturamento</h2>
    <p class="muted" style="margin:0;text-align:center">Entre com seu e-mail e senha.</p>
    <label>E-mail<input type="email" name="email" autocomplete="username" required></label>
    <label>Senha<input type="password" name="senha" autocomplete="current-password" required></label>
    <div class="err" id="loginerr">${esc(msg || '')}</div><button class="btn" type="submit">Entrar</button></form>`;
}
document.addEventListener('submit', async ev => {
  if (ev.target.id !== 'loginform') return;
  ev.preventDefault();
  const f = ev.target, err = $('#loginerr'), btn = f.querySelector('button');
  btn.disabled = true; err.textContent = '';
  try {
    await Nuvem.login(f.email.value, f.senha.value);
    $('#login').hidden = true;
    await syncAll(false); render();
  } catch (e) {
    err.textContent = /invalid login|credentials/i.test(e.message) || e.status === 400 ? 'E-mail ou senha incorretos.' : (e.message === 'Failed to fetch' ? 'Sem conexão com a internet.' : e.message);
  } finally { btn.disabled = false; }
});

/* ---------- eventos ---------- */
async function setDemo() {
  const id = S.cfg.ativa, scale = id === 'riolimpo' ? 0.55 : 1;
  S.rows[id] = decorate(Demo.build({pre: ''}, scale, id === 'riolimpo' ? 77 : 11), emp());
  await saveRows(id); S.ano = null; S.mes = null; S.tab.from = ''; S.view = 'ano'; render(); toast('Dados de exemplo carregados (fictícios).');
}
const acts = {
  view: b => { S.view = b.dataset.v; document.body.classList.remove('side-open'); render(); scrollTo(0, 0); },
  side: () => {
    const cl = document.body.classList;
    if (innerWidth <= 820) cl.toggle('side-open');
    else { cl.toggle('side-collapsed'); try { localStorage.setItem('side', cl.contains('side-collapsed') ? '0' : '1'); } catch (_) {} }
  },
  emp: async b => { S.cfg.ativa = b.dataset.id; S.ano = null; S.mes = null; S.tab.from = ''; S.pending = null; await saveCfg(); render(); },
  demo: setDemo,
  syncnow: async () => { const ok = await syncAll(false), lg = $('#login'); if (!ok && !syncErr && !(lg && !lg.hidden)) toast('Já está tudo atualizado.'); },
  logout: async () => {
    Nuvem.logout(); S.rows = {};
    for (const e of S.cfg.empresas) { await Store.del('rows:' + e.id); e.nuvem = undefined; e.sync = undefined; S.rows[e.id] = []; }
    await saveCfg(); S.ano = null; S.mes = null; S.tab.from = ''; render(); showLogin();
  },
  dim: b => { const d = S.tab.dims, v = b.dataset.v, i = d.indexOf(v); if (i >= 0) { if (d.length > 1) d.splice(i, 1); } else d.push(v); S.tab.sort = {k: 'val', dir: -1}; render(); },
  seg: b => { S.tab[b.dataset.k] = b.dataset.v; render(); },
  sort: b => { const s = S.tab.sort, k = b.dataset.k; S.tab.sort = {k, dir: s.k === k ? -s.dir : (k === 'cli' || k === 'prod' || k === 'uf' || k === 'un' ? 1 : -1)}; renderTable(); },
  preset: b => {
    S.tab.hoje = b.dataset.p === 'hoje';
    if (S.tab.hoje) { S.tab.from = S.tab.to = todayISO(); render(); return; }
    const rows = rowsOf(), mx = rows.reduce((a, r) => r.d > a ? r.d : a, ''), mn = rows.reduce((a, r) => r.d < a ? r.d : a, '9');
    const p = b.dataset.p; S.tab.to = mx; S.tab.from = p === 'mes' ? mx.slice(0, 8) + '01' : p === 'ano' ? mx.slice(0, 4) + '-01-01' : mn; render();
  },
  pedir: pedirSankhya,
  liqtoggle: () => { S.tab.liq = !S.tab.liq; render(); },
  fopen: () => { S.tab.fopen = !S.tab.fopen; render(); },
  export: exportTable,
  rmlogo: async () => { emp().logo = ''; await saveCfg(); render(); },
  addemp: async () => {
    const nome = $('#newemp').value.trim(); if (!nome) return toast('Digite o nome da empresa.');
    const cores = ['#C0392B', '#8E44AD', '#E67E22', '#16A085', '#2C3E50'], id = 'e' + Date.now().toString(36);
    S.cfg.empresas.push({id, nome, sub: 'Indicadores de Faturamento', cor: cores[S.cfg.empresas.length % cores.length], logo: '', uf: 'AM', regras: DEFAULT_RULES});
    S.cfg.ativa = id; S.rows[id] = []; await saveCfg(); render(); toast('Empresa criada. Ajuste cor e logo acima.');
  },
  delemp: async () => {
    const e = emp(); if (!confirm(`Excluir "${e.nome}" e todos os seus dados?`)) return;
    S.cfg.empresas = S.cfg.empresas.filter(x => x.id !== e.id); delete S.rows[e.id]; await Store.del('rows:' + e.id);
    S.cfg.ativa = S.cfg.empresas[0].id; S.ano = null; await saveCfg(); render();
  },
  clear: async () => { if (!confirm('Apagar todos os dados desta empresa?')) return; S.rows[S.cfg.ativa] = []; await saveRows(S.cfg.ativa); render(); toast('Dados apagados.'); },
  bkp: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({versao: 1, cfg: S.cfg, rows: S.rows})], {type: 'application/json'}));
    a.download = 'backup-indicadores-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  },
  confirmimp: async () => {
    const p = S.pending; if (!p) return;
    let cur = S.rows[p.emp] || [];
    if (p.mode === 'replace') cur = cur.filter(r => r.d < p.sum.from || r.d > p.sum.to);
    const e = S.cfg.empresas.find(x => x.id === p.emp);
    S.rows[p.emp] = decorate(cur.concat(p.rows), e).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    await saveRows(p.emp); S.pending = null; S.cfg.ativa = p.emp; S.ano = null; S.mes = null; S.tab.from = ''; await saveCfg();
    S.view = 'ano'; render(); toast(`Importação concluída: ${nf0.format(p.rows.length)} linhas.`);
  },
};
const chg = {
  ano: el => { S.ano = +el.value; S.mes = null; render(); },
  mes: el => { S.mes = +el.value; render(); },
  from: el => { S.tab.from = el.value; S.tab.hoje = false; renderTable(); },
  to: el => { S.tab.to = el.value; S.tab.hoje = false; renderTable(); },
  q: el => { S.tab.q = el.value; renderTable(); },
  nf: el => { S.tab.nf = el.value; renderTable(); },
  logo: el => {
    const f = el.files[0]; if (!f) return;
    const img = new Image(); img.onload = async () => {
      const k = Math.min(1, 360 / img.width), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); emp().logo = c.toDataURL('image/png'); await saveCfg(); render();
    }; img.src = URL.createObjectURL(f);
  },
  restore: async el => {
    try {
      const d = JSON.parse(await el.files[0].text()); if (!d.cfg || !d.rows) throw 0;
      if (!confirm('Substituir TODOS os dados deste aparelho pelo backup?')) return;
      S.cfg = d.cfg; S.rows = d.rows; await saveCfg(); for (const id in S.rows) await saveRows(id);
      S.ano = null; S.mes = null; render(); toast('Backup restaurado.');
    } catch (_) { toast('Arquivo de backup inválido.'); }
  },
  impfile: async el => {
    const f = el.files[0], box = $('#impprev'); if (!f) return;
    box.innerHTML = '<div class="pv">Lendo planilha…</div>';
    try {
      const {rows, skipped} = await readFile(f);
      if (!rows.length) throw new Error('Nenhuma linha válida encontrada na planilha.');
      const id = $('#impemp').value, mode = $('#impmode').value, e = S.cfg.empresas.find(x => x.id === id);
      decorate(rows, e); const sm = summarize(rows);
      const ind = rows.filter(r => r.t === 'I').reduce((a, r) => a + r.val, 0);
      const repl = mode === 'replace' ? (S.rows[id] || []).filter(r => r.d >= sm.from && r.d <= sm.to).length : 0;
      S.pending = {emp: id, rows, mode, sum: sm};
      box.innerHTML = `<div class="pv"><b>${nf0.format(sm.n)}</b> linhas · período <b>${dBR(sm.from)}</b> a <b>${dBR(sm.to)}</b> · total <b>${brl(sm.tot)}</b><br>
        Indústria ${brl(ind)} · Serviços ${brl(sm.tot - ind)}${skipped ? ` · ${skipped} linhas ignoradas` : ''}<br>
        Empresa: <b>${esc(e.nome)}</b> · ${mode === 'replace' ? `substitui ${nf0.format(repl)} linhas existentes no período` : 'adiciona sem apagar nada'}
        <div class="row" style="margin-top:10px"><button class="btn" data-act="confirmimp">Confirmar importação</button></div></div>`;
    } catch (err) { S.pending = null; box.innerHTML = `<div class="pv" style="color:var(--down)">${esc(err.message)}</div>`; }
  },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && acts[b.dataset.act]) acts[b.dataset.act](b); });
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.chg && el.dataset.chg !== 'q' && el.dataset.chg !== 'nf') chg[el.dataset.chg](el);
  else if (el.dataset.gf) { (S.cfg.conector || (S.cfg.conector = {}))[el.dataset.gf] = el.value.trim(); saveCfg(); startAuto(); }
  else if (el.dataset.cf) { emp()[el.dataset.cf] = el.value; if (el.dataset.cf === 'regras') decorate(rowsOf(), emp()); saveCfg(); if (el.dataset.cf === 'regras' || el.dataset.cf === 'uf') toast('Salvo.'); applyTheme(); }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.chg === 'q' || el.dataset.chg === 'nf') chg[el.dataset.chg](el);
  else if (el.dataset.cf === 'cor' || el.dataset.cf === 'nome') { emp()[el.dataset.cf] = el.value; applyTheme(); }
});
['impemp', 'impmode'].forEach(id => document.addEventListener('change', e => { if (e.target.id === id) { const f = $('#impfile'); if (f && f.files[0]) chg.impfile(f); } }));
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.view === 'ano' || S.view === 'mes') render(); }, 200); });

/* ---------- início ---------- */
async function init() {
  try { if (localStorage.getItem('side') === '0') document.body.classList.add('side-collapsed'); } catch (_) {}
  try { S.cfg = (await Store.get('cfg')) || DEFAULT_CFG(); } catch (_) { S.cfg = DEFAULT_CFG(); }
  for (const e of S.cfg.empresas) { try { S.rows[e.id] = decorate((await Store.get('rows:' + e.id)) || [], e); } catch (_) { S.rows[e.id] = []; } }
  S.cfg.empresas.forEach(e => { if (!e.rel) e.rel = {coplast: '2922', riolimpo: '2925'}[e.id] || ''; });
  if (!S.cfg.empresas.some(e => e.id === S.cfg.ativa)) S.cfg.ativa = S.cfg.empresas[0].id;
  render();
  if (cloud() && !Nuvem.logado()) showLogin(); else syncAll(true);
  startAuto();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.App = {normalize, decorate, S};
init();
})();
