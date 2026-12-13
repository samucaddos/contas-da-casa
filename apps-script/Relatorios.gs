// ---------- relatórios PDF / Excel (copiado do sistema do computador) ----------
function pasta_() {
  return pastaNome_('PASTA_ID', 'Contas da Casa – Relatórios');
}
// texto que começa com = + - @ viraria fórmula
const seguro_ = v => { const s = String(v === undefined || v === null ? '' : v).slice(0, 200); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
function moeda_(v) {
  const n = Math.round(Number(v) * 100), a = Math.abs(n);
  return (n < 0 ? '-' : '') + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + String(a % 100).padStart(2, '0');
}
function celula_(v, col) {
  if (v === '' || v === null || v === undefined) return '';
  if (col && col.m && typeof v === 'number') return moeda_(v);
  if (col && col.p && typeof v === 'number') return (v * 100).toFixed(1).replace('.', ',') + '%';
  return String(v).slice(0, 200);
}
// rel: {titulo, sub:[..], blocos:[{titulo, cols:[{t, m?, p?, w?}], linhas:[[..]], fortes:[i], total:[..]}], notas:[..]}
function validarRel_(rel) {
  if (!rel || typeof rel !== 'object') throw new Error('Relatório inválido.');
  const r = { titulo: TXT_(rel.titulo) || 'Relatório', sub: (rel.sub || []).slice(0, 6).map(s => String(s).slice(0, 120)),
    notas: (rel.notas || []).slice(0, 6).map(s => String(s).slice(0, 300)), blocos: [] };
  (rel.blocos || []).slice(0, 20).forEach(b => {
    const cols = (b.cols || []).slice(0, 8).map(c => ({ t: String(c.t || '').slice(0, 40), m: !!c.m, p: !!c.p, w: Number(c.w) || 0 }));
    const n = cols.length;
    const lin = x => (x || []).slice(0, n).map(v => typeof v === 'number' && isFinite(v) ? v : String(v === undefined || v === null ? '' : v).slice(0, 200));
    r.blocos.push({ titulo: String(b.titulo || '').slice(0, 80), cols, linhas: (b.linhas || []).slice(0, 3000).map(lin),
      fortes: (b.fortes || []).filter(i => Number.isInteger(i)), total: b.total ? lin(b.total) : null });
  });
  return r;
}
function emitido_() { return Utilities.formatDate(new Date(), 'America/Campo_Grande', "dd/MM/yyyy 'às' HH:mm"); }
function estilo_(o) {
  const a = {}, A = DocumentApp.Attribute;
  a[A.FONT_FAMILY] = 'Arial'; a[A.FONT_SIZE] = o.size || 9; a[A.BOLD] = !!o.bold; a[A.FOREGROUND_COLOR] = o.color || '#15211C';
  return a;
}
function pdf_(rel, nome) {
  const doc = DocumentApp.create(nome), body = doc.getBody();
  body.setPageWidth(595.28).setPageHeight(841.89).setMarginTop(40).setMarginBottom(40).setMarginLeft(40).setMarginRight(40);
  const util = 595.28 - 80;
  const p0 = body.getParagraphs()[0];
  p0.setText('CONTAS DA CASA'); p0.setAttributes(estilo_({ size: 8, bold: true, color: '#0E6E55' }));
  body.appendParagraph(rel.titulo).setAttributes(estilo_({ size: 16, bold: true })).setSpacingBefore(2).setSpacingAfter(2);
  rel.sub.forEach(s => body.appendParagraph(s).setAttributes(estilo_({ size: 9, color: '#5E6E67' })).setSpacingAfter(0));
  body.appendParagraph('Emitido em ' + emitido_()).setAttributes(estilo_({ size: 8, color: '#5E6E67' })).setSpacingAfter(6);
  rel.blocos.forEach(b => {
    body.appendParagraph(b.titulo).setAttributes(estilo_({ size: 11, bold: true })).setSpacingBefore(12).setSpacingAfter(4);
    if (!b.linhas.length) { body.appendParagraph('Nenhum registro no período.').setAttributes(estilo_({ size: 9, color: '#5E6E67' })); return; }
    const linhas = [b.cols.map(c => c.t)].concat(b.linhas.map(l => l.map((v, i) => celula_(v, b.cols[i]))));
    if (b.total) linhas.push(b.total.map((v, i) => celula_(v, b.cols[i])));
    const t = body.appendTable(linhas);
    t.setBorderColor('#C9D6D0').setBorderWidth(0.5);
    // larguras: colunas com w fixo; o resto divide o espaço
    const fixo = b.cols.reduce((s, c) => s + (c.w || (c.m ? 72 : c.p ? 50 : 0)), 0);
    const livres = b.cols.filter(c => !c.w && !c.m && !c.p).length;
    const larg = b.cols.map(c => c.w || (c.m ? 72 : c.p ? 50 : Math.max(60, (util - fixo) / Math.max(1, livres))));
    larg.forEach((w, i) => t.setColumnWidth(i, w));
    const ultimo = linhas.length - 1;
    for (let r = 0; r < linhas.length; r++) {
      const row = t.getRow(r), cab = r === 0, tot = b.total && r === ultimo, forte = !cab && !tot && b.fortes.includes(r - 1);
      for (let c = 0; c < b.cols.length; c++) {
        const cel = row.getCell(c);
        cel.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(4).setPaddingRight(4);
        if (cab) cel.setBackgroundColor('#E3ECE8'); else if (tot) cel.setBackgroundColor('#F1F5F3');
        const par = cel.getChild(0).asParagraph();
        par.setAttributes(estilo_({ size: 8.5, bold: cab || tot || forte, color: cab ? '#3A4A43' : '#15211C' }));
        par.setSpacingBefore(0).setSpacingAfter(0);
        if (b.cols[c].m || b.cols[c].p) par.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
      }
    }
  });
  rel.notas.forEach(n => body.appendParagraph(n).setAttributes(estilo_({ size: 8, color: '#5E6E67' })).setSpacingBefore(8));
  doc.addFooter().appendParagraph('Contas da Casa · ' + rel.titulo + ' · emitido em ' + emitido_()).setAttributes(estilo_({ size: 7, color: '#5E6E67' }));
  doc.saveAndClose();
  const arq = DriveApp.getFileById(doc.getId());
  try { return pasta_().createFile(arq.getAs('application/pdf').setName(nome + '.pdf')); }
  finally { arq.setTrashed(true); }
}
function xlsx_(rel, nome) {
  const ss = SpreadsheetApp.create(nome), tmp = DriveApp.getFileById(ss.getId());
  try {
    const sh = ss.getSheets()[0].setName(rel.titulo.slice(0, 90));
    const w = Math.max(2, ...rel.blocos.map(b => b.cols.length));
    const linhas = [], fmt = [];
    const vazia = () => Array(w).fill('');
    const push = (arr, tipo) => { const l = vazia(); arr.forEach((v, i) => { l[i] = typeof v === 'number' ? v : seguro_(v); }); linhas.push(l); fmt.push(tipo); };
    push(['CONTAS DA CASA'], 'marca'); push([rel.titulo], 'titulo');
    rel.sub.forEach(s => push([s], 'sub')); push(['Emitido em ' + emitido_()], 'sub'); push([], '');
    const faixas = [];
    rel.blocos.forEach(b => {
      push([b.titulo], 'bloco');
      if (!b.linhas.length) { push(['Nenhum registro no período.'], 'sub'); push([], ''); return; }
      push(b.cols.map(c => c.t), 'cab');
      const ini = linhas.length + 1;
      b.linhas.forEach((l, i) => push(l, b.fortes.includes(i) ? 'forte' : ''));
      if (b.total) push(b.total, 'tot');
      faixas.push({ ini, fim: linhas.length, cols: b.cols });
      push([], '');
    });
    rel.notas.forEach(n => push([n], 'sub'));
    sh.getRange(1, 1, linhas.length, w).setValues(linhas);
    fmt.forEach((f, i) => {
      const rg = sh.getRange(i + 1, 1, 1, w);
      if (f === 'marca') rg.setFontWeight('bold').setFontColor('#0E6E55').setFontSize(9);
      if (f === 'titulo') rg.setFontWeight('bold').setFontSize(14);
      if (f === 'sub') rg.setFontColor('#5E6E67');
      if (f === 'bloco') rg.setFontWeight('bold').setFontSize(11);
      if (f === 'cab') rg.setFontWeight('bold').setBackground('#E3ECE8');
      if (f === 'tot') rg.setFontWeight('bold').setBackground('#F1F5F3');
      if (f === 'forte') rg.setFontWeight('bold');
    });
    faixas.forEach(fx => fx.cols.forEach((c, i) => {
      if (c.m) sh.getRange(fx.ini, i + 1, fx.fim - fx.ini + 1, 1).setNumberFormat('#,##0.00');
      if (c.p) sh.getRange(fx.ini, i + 1, fx.fim - fx.ini + 1, 1).setNumberFormat('0.0%');
    }));
    sh.setColumnWidth(1, 90);
    for (let c = 2; c <= w; c++) sh.setColumnWidth(c, 120);
    SpreadsheetApp.flush();
    const resp = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (resp.getResponseCode() !== 200) throw new Error('O Google não gerou o Excel (código ' + resp.getResponseCode() + '). Tente de novo.');
    return pasta_().createFile(resp.getBlob().setName(nome + '.xlsx')).getUrl();
  } finally {
    tmp.setTrashed(true);
  }
}
// o app do celular já confere o código de conexão antes de chegar aqui; o pin fica só pela assinatura antiga
function gerarArquivo(pin, formato, rel) {
  if (formato !== 'pdf' && formato !== 'xlsx') throw new Error('Formato inválido.');
  const r = validarRel_(rel);
  const nome = (r.titulo + (r.sub[0] ? ' - ' + r.sub[0].replace(/^Período:\s*/, '') : '')).replace(/[\\/:*?"<>|]/g, '-').slice(0, 120);
  return formato === 'pdf' ? pdf_(r, nome).getUrl() : xlsx_(r, nome);
}
