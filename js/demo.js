/* Dados FICTÍCIOS de demonstração (totais mensais baseados nos prints; clientes/valores são simulados). */
const Demo = (() => {
  const T25 = [8266573,11575553,10693060,11734100,11845326,9597224,11802599,13142742,10599998,13170822,10125056,9683085];
  const T26 = [10466185,11588243,12014694,12093878,10947163,12189603,10428562,10660083,11762855,11006487,11459611];
  const IND = [ // cliente, UF, peso, produto, un, preço
    ['TERMOPOT TERMOFORMAGENS','GO',15,'PS BOB RESINA','KG',7.0,'PA BOB'],
    ['SOLAR EMBALAGENS','SP',7,'GRAN PLAST PP PRETO','KG',6.0,'PA PP'],
    ['RENOVE PLASTICOS','SP',7,'GRAN PLAST PEMD CORES','KG',5.8,'PA PE'],
    ['BRITANIA IND','PR',6,'GRAN PLAST PP MI','KG',5.7,'PA PP'],
    ['MODENA PLASTICOS','SC',5,'GRAN PLAST PSAI BRANCO','KG',6.5,'PA PS'],
    ['POLIM INDUSTRIA','SP',9,'GRAN PLAST PET PREFORMA MOIDO VERDE','KG',6.0,'PA PET'],
    ['LUME PLAST','CE',6,'GRAN PLAST PP NATURAL (C)','KG',6.5,'PA PP'],
    ['RECICLA BEM','PA',5,'GRAN PLAST PEMD CORES','KG',5.8,'PA PE'],
    ['OTX INDUSTRIAL','AM',4,'GRAN PLAST PP PRETO','KG',6.0,'PA PP'],
    ['KLABIN I','AM',3,'SUCATA DE PALETE DE MADEIRA (UN)','UN',9.33,'PALETE DE MADEIRA'],
  ];
  const SRV = [
    ['AMCOR','AM',5,'SERVIÇO DE GERENCIAMENTO','UN',1],
    ['KLABIN II - FILIAL','AM',3,'SERV COL INC - LIXO DIVERSOS','KG',1.7],
    ['PARENTE ANDRADE','AM',4,'SERV COL INC - REJEITO DOMÉSTICO','KG',1.06],
    ['COELMATIC LTDA','AM',1,'SERV COL DESTINAÇÃO - SUCATA ELETRONICA','KG',1.6],
  ];
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (r, list) => { const tot = list.reduce((a, x) => a + x[2], 0); let v = r() * tot; for (const x of list) { if ((v -= x[2]) <= 0) return x; } return list[0]; };

  function month(emp, scale, y, m, total, r, nota) {
    const dim = new Date(y, m, 0).getDate();
    const srvShare = 0.17 + r() * 0.05, srvT = total * srvShare, indT = total - srvT;
    const rows = [];
    const mk = (list, n, tgt, tipo) => {
      const items = Array.from({length: n}, () => { const c = pick(r, list); return {c, w: 0.4 + r(), d: 1 + Math.floor(r() * dim)}; });
      const sw = items.reduce((a, i) => a + i.w, 0);
      let acc = 0;
      items.forEach((it, i) => {
        const val = i === n - 1 ? Math.round((tgt - acc) * 100) / 100 : Math.round(tgt * it.w / sw * 100) / 100;
        acc += val;
        const c = it.c;
        rows.push({d: `${y}-${String(m).padStart(2,'0')}-${String(it.d).padStart(2,'0')}`, nota: nota.n++, cli: emp.pre + c[0], uf: c[1],
          grupo: tipo === 'srv' ? 'SERVIÇOS PRESTADOS' : c[6], cod: '', prod: c[3], un: c[4], qtd: Math.round(val / c[5]), vu: c[5], val,
          top: tipo === 'srv' ? 'PRESTAÇÃO DE SERVIÇOS NFS-E - MANUAL' : 'VENDA NF-E GRANULOS'});
      });
    };
    mk(IND, 22, indT, 'ind'); mk(SRV, 14, srvT, 'srv');
    return rows;
  }

  function build(emp, scale, seed) {
    const r = rng(seed), nota = {n: 1000}, out = [];
    T25.forEach((t, i) => out.push(...month(emp, scale, 2025, i + 1, t * scale, r, nota)));
    T26.forEach((t, i) => out.push(...month(emp, scale, 2026, i + 1, t * scale, r, nota)));
    return out.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  }
  return {build};
})();
