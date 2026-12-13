// Nota fiscal pelo QR code (NFC-e): lê a consulta pública da SEFAZ e guarda a nota em PDF no Drive.
// O acesso é protegido pelo código do celular (doPost).

const UF_NOTA_ = { '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO', '21': 'MA', '22': 'PI',
  '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ',
  '35': 'SP', '41': 'PR', '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF' };

// O que dá para tirar só do QR code, sem a SEFAZ: chave, CNPJ, número e, na nota em contingência, data e valor.
function qrNota_(url) {
  const m = String(url).match(/[?&]p=([^&#]+)/i);
  const partes = m ? decodeURIComponent(m[1]).split('|') : [];
  let chave = (partes[0] || '').replace(/\D/g, '');
  if (chave.length !== 44) { const c = String(url).replace(/\D/g, ' ').match(/\d{44}/); chave = c ? c[0] : ''; }
  if (chave.length !== 44) throw new Error('Esse QR code não parece ser de uma nota fiscal (NFC-e).');
  const o = { chave, uf: UF_NOTA_[chave.slice(0, 2)] || '', cnpj: chave.slice(6, 20), numero: String(Number(chave.slice(25, 34))),
    serie: String(Number(chave.slice(22, 25))), modelo: chave.slice(20, 22) };
  // QR em contingência (offline): p=chave|versão|ambiente|dia|valor|digest|...
  if (partes.length >= 6 && /^\d{1,2}$/.test(partes[3]) && /^\d+(\.\d{1,2})?$/.test(partes[4])) {
    o.valor = Number(partes[4]);
    o.data = '20' + chave.slice(2, 4) + '-' + chave.slice(4, 6) + '-' + ('0' + Number(partes[3])).slice(-2);
  }
  return o;
}

function limpaTexto_(s) {
  return String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d|table)>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
}
function reaisNota_(s) {
  const t = String(s || '').replace(/[^\d,.]/g, '');
  if (!t) return null;
  const v = /,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t.replace(/,/g, ''));
  return isFinite(v) ? Math.round(v * 100) / 100 : null;
}

// Lê a página de consulta (layout padrão do portal NFC-e, usado por MS e a maioria dos estados)
function paginaNota_(html) {
  const txt = limpaTexto_(html);
  const o = { texto: txt.slice(0, 20000) };
  const pega = (re) => { const m = html.match(re); return m ? limpaTexto_(m[1]) : ''; };
  o.emitente = pega(/class="[^"]*txtTopo[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const cnpj = txt.match(/CNPJ:?\s*([\d.\/-]{14,18})/i); if (cnpj) o.cnpjTexto = cnpj[1];
  let total = pega(/Valor a pagar[^<]*<\/label>\s*<span[^>]*>([\s\S]*?)<\/span>/i) || pega(/class="[^"]*totalNumb[^"]*txtMax[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
  if (!total) { const t = txt.match(/Valor a pagar\s*R?\$?:?\s*([\d.]+,\d{2})/i) || txt.match(/Valor total\s*R?\$?:?\s*([\d.]+,\d{2})/i); total = t ? t[1] : ''; }
  o.valor = reaisNota_(total);
  const em = txt.match(/Emiss[ãa]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  if (em) o.data = em[3] + '-' + em[2] + '-' + em[1];
  // itens: nome (txtTit), quantidade (Rqtd), unidade (RUN), valor (valor)
  const itens = [];
  const linhas = html.split(/<tr[^>]*id="Item/i).slice(1);
  linhas.forEach(function (l) {
    const nome = (l.match(/class="[^"]*txtTit[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1];
    const qtd = (l.match(/class="[^"]*Rqtd[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1];
    const un = (l.match(/class="[^"]*RUN[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1];
    const val = (l.match(/class="[^"]*valor[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1];
    if (!nome) return;
    itens.push({ nome: limpaTexto_(nome), qtd: limpaTexto_(qtd).replace(/^Qtde\.?:?\s*/i, ''), un: limpaTexto_(un).replace(/^UN:?\s*/i, ''), valor: reaisNota_(limpaTexto_(val)) });
  });
  o.itens = itens.slice(0, 300);
  return o;
}

function pastaNotas_() { return pastaNome_('PASTA_NOTAS', 'Contas da Casa – Notas fiscais'); }
function nomeArqNota_(chave) { return 'NFC-e ' + chave + '.pdf'; }

function govOk_(u) {
  const h = String(u).match(/^https?:\/\/([a-z0-9.-]+)(:\d+)?(\/|\?|$)/i);
  return !!(h && /\.gov\.br$/i.test(h[1]));
}
// abre a consulta seguindo no máximo 3 redirecionamentos, e só para endereços .gov.br
function buscarGov_(url) {
  for (let i = 0; i < 4; i++) {
    if (!govOk_(url)) throw new Error('A consulta mandou para fora da Secretaria da Fazenda.');
    const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: false,
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', 'Accept-Language': 'pt-BR' } });
    const c = r.getResponseCode();
    if (c < 300 || c >= 400) return r;
    const h = r.getAllHeaders(), loc = h.Location || h.location;
    if (!loc) return r;
    const base = url.match(/^https?:\/\/[^\/?#]+/i)[0];
    url = /^https?:\/\//i.test(loc) ? loc : (String(loc).charAt(0) === '/' ? base + loc : url.replace(/[^\/]*$/, '') + loc);
  }
  throw new Error('A consulta redirecionou vezes demais.');
}

// Chamado pelo celular depois de ler o QR code. Não grava nada na planilha.
function lerNota(pin, url) {
  url = String(url || '').trim();
  const h = url.match(/^https?:\/\/([a-z0-9.-]+)(\/|\?|$)/i);
  if (!h || !/\.gov\.br$/i.test(h[1])) throw new Error('Esse QR code não leva para a consulta da nota na Secretaria da Fazenda.');
  const nota = qrNota_(url);
  nota.url = url.slice(0, 1000);
  // nota já guardada antes?
  const ja = pastaNotas_().getFilesByName(nomeArqNota_(nota.chave));
  if (ja.hasNext()) nota.jaGuardada = ja.next().getUrl();
  let pag = null;
  try {
    const r = buscarGov_(url.replace(/\|/g, '%7C'));
    if (r.getResponseCode() === 200) pag = paginaNota_(r.getContentText('UTF-8'));
    else nota.aviso = 'A consulta da Secretaria da Fazenda respondeu com erro ' + r.getResponseCode() + '.';
  } catch (e) { nota.aviso = 'Não consegui abrir a consulta da Secretaria da Fazenda agora.'; }
  if (pag) {
    if (pag.emitente) nota.emitente = pag.emitente;
    if (pag.valor) nota.valor = pag.valor;
    if (pag.data) nota.data = pag.data;
    nota.itens = pag.itens;
    if (!pag.valor && !pag.emitente) nota.aviso = 'A consulta abriu, mas não mostrou os dados da nota. Ela pode levar alguns minutos para aparecer na Secretaria da Fazenda.';
    CacheService.getScriptCache().put('nota:' + nota.chave, JSON.stringify({ url: nota.url, emitente: nota.emitente || '', valor: nota.valor || null,
      data: nota.data || '', itens: nota.itens || [], texto: pag.valor ? '' : pag.texto.slice(0, 20000) }).slice(0, 95000), 21600);
  }
  nota.completa = !!(nota.valor && nota.emitente);
  return nota;
}

function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function brl_(v) { return v == null ? '' : 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

// Gera o PDF da nota no Drive (uma vez por chave) e devolve o link. Chamado ao salvar o lançamento.
function guardarNota_(chave, extra) {
  chave = String(chave || '').replace(/\D/g, '');
  if (chave.length !== 44) return '';
  const pasta = pastaNotas_(), nome = nomeArqNota_(chave);
  const ja = pasta.getFilesByName(nome);
  if (ja.hasNext()) return ja.next().getUrl();
  let d = {}; try { d = JSON.parse(CacheService.getScriptCache().get('nota:' + chave) || '{}'); } catch (e) { d = {}; }
  extra = extra || {};
  const q = qrNota_('p=' + chave);
  const emit = d.emitente || extra.descricao || '';
  const cnpj = q.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  const data = d.data || extra.data || '';
  const itens = (d.itens || []).map(function (i) {
    return '<tr><td>' + esc_(i.nome) + '</td><td class="n">' + esc_(i.qtd) + ' ' + esc_(i.un) + '</td><td class="n">' + brl_(i.valor) + '</td></tr>';
  }).join('');
  const html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11px;color:#111}h1{font-size:15px;margin:0 0 4px}' +
    'table{width:100%;border-collapse:collapse;margin:10px 0}td,th{border-bottom:1px solid #ccc;padding:4px;text-align:left}.n{text-align:right;white-space:nowrap}' +
    '.tot{font-size:14px;font-weight:bold}.k{font-family:monospace;font-size:10px;word-break:break-all}pre{white-space:pre-wrap;font-size:10px}</style></head><body>' +
    '<h1>' + esc_(emit || 'Nota fiscal de consumidor (NFC-e)') + '</h1>' +
    '<div>CNPJ ' + esc_(cnpj) + (q.uf ? ' · ' + q.uf : '') + ' · NFC-e nº ' + esc_(q.numero) + ' série ' + esc_(q.serie) + '</div>' +
    '<div>Emissão: ' + esc_(data ? data.split('-').reverse().join('/') : 'não informada') + '</div>' +
    (itens ? '<table><tr><th>Item</th><th class="n">Qtde</th><th class="n">Valor</th></tr>' + itens + '</table>' : '') +
    '<p class="tot">Valor a pagar: ' + brl_(d.valor || extra.valor) + '</p>' +
    (d.texto ? '<p>Texto da consulta:</p><pre>' + esc_(d.texto) + '</pre>' : '') +
    '<p>Chave de acesso:</p><p class="k">' + chave.replace(/(\d{4})(?=\d)/g, '$1 ') + '</p>' +
    (d.url || extra.url ? '<p>Consulta na Secretaria da Fazenda:</p><p class="k">' + esc_(d.url || extra.url) + '</p>' : '') +
    '<p style="color:#666">Cópia guardada pelo app Contas da Casa em ' + Utilities.formatDate(new Date(), fuso_(), 'dd/MM/yyyy HH:mm') + '.</p>' +
    '</body></html>';
  const pdf = Utilities.newBlob(html, 'text/html', 'nota.html').getAs('application/pdf').setName(nome);
  return pasta.createFile(pdf).getUrl();
}
