// ======================================================================
// Sistema completo: as mesmas funções do script da planilha, copiadas para cá
// para o celular usar. O acesso é controlado pelo código de conexão em doPost.
// ======================================================================

const ABAS = {
lancamentos: ['id', 'data', 'mes', 'descricao', 'valor', 'tipo', 'pct', 'fixaId', 'criadoEm', 'categoria', 'contaId', 'arquivo', 'grupo', 'parcela'],
repasses: ['id', 'data', 'mes', 'valor', 'obs', 'criadoEm', 'contaId'],
fixas: ['id', 'descricao', 'valor', 'tipo', 'pct', 'dia', 'criadoEm', 'categoria', 'contaId'],
contas: ['id', 'nome', 'tipoConta', 'valor', 'criadoEm', 'ofxId'], // valor = saldo inicial; ofxId = conta no arquivo OFX do banco
entradas: ['id', 'data', 'mes', 'descricao', 'valor', 'contaId', 'criadoEm'],
transferencias: ['id', 'data', 'mes', 'valor', 'deId', 'paraId', 'obs', 'criadoEm'],
ajustes: ['id', 'data', 'mes', 'valor', 'contaId', 'obs', 'criadoEm'], // valor com sinal
receber: ['id', 'descricao', 'pessoa', 'valor', 'vencimento', 'status', 'recebidoEm', 'contaId', 'criadoEm', 'grupo', 'parcela'],
categorias: ['id', 'nome', 'criadoEm'],
conciliacao: ['id', 'contaId', 'fitid', 'data', 'valor', 'memo', 'vinculo', 'criadoEm'], // valor com sinal; vinculo = colecao:id[:lado] ou 'ignorado'
pagar: ['id', 'descricao', 'valor', 'vencimento', 'categoria', 'tipo', 'pct', 'status', 'pagoEm', 'contaId', 'lancId', 'arquivo', 'criadoEm', 'grupo', 'parcela'],
orcamento: ['id', 'categoria', 'valor', 'criadoEm'], // meta mensal de gasto por categoria (uma por categoria)
};
// chave usada pela tela para cada aba
const CHAVES = { lancamentos: 'lanc', repasses: 'rep', fixas: 'fix', contas: 'contas', entradas: 'ent',
transferencias: 'transf', ajustes: 'aj', receber: 'rec', categorias: 'cat', pagar: 'pag', conciliacao: 'conc', orcamento: 'orc' };
const NUM = ['valor', 'pct', 'dia'];
const TIPOS = ['meu', 'dela', 'dividido'];
// Categorias padrão — mesma lista do Index.html; as novas ficam na aba "categorias"
const CATS = ['Mercado', 'Moradia', 'Contas da casa', 'Saúde', 'Transporte', 'Educação', 'Lazer', 'Pessoal', 'Outros'];


let FILA_ = null, TOCADAS_ = null, CATS_ = null;
function comLock_(fn) {
const lock = LockService.getScriptLock();
lock.waitLock(20000);
FILA_ = {}; TOCADAS_ = new Set(); CATS_ = null;
try { const r = fn(); gravarFila_(); SpreadsheetApp.flush(); return r; }
finally { FILA_ = null; TOCADAS_ = null; CATS_ = null; lock.releaseLock(); }
}

function gravarFila_() {
Object.keys(FILA_).forEach(nome => {
const lista = FILA_[nome]; if (!lista.length) return;
const sh = aba_(nome), cols = ABAS[nome];
const rg = sh.getRange(sh.getLastRow() + 1, 1, lista.length, cols.length);
rg.setNumberFormats(lista.map(() => formatos_(cols))); // texto antes do valor: o Sheets não converte data/mes em Date
rg.setValues(lista.map(o => cols.map(c => (o[c] === undefined || o[c] === null) ? '' : o[c])));
});
FILA_ = {};
}


function aba_(nome) {
if (TOCADAS_) TOCADAS_.add(nome);
const ss = planilha_();
const cols = ABAS[nome];
let sh = ss.getSheetByName(nome);
if (!sh) {
sh = ss.insertSheet(nome);
sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
sh.setFrozenRows(1);
} else if (sh.getLastColumn() < cols.length) {
// coluna nova acrescentada no fim: completa o cabeçalho
sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
}
return sh;
}

function formatos_(cols) {
return cols.map(c => c === 'valor' ? '#,##0.00' : NUM.includes(c) ? '0' : '@');
}

function anexar_(nome, o) {
if (nome === 'categorias') CATS_ = null;
if (FILA_) { (FILA_[nome] = FILA_[nome] || []).push(o); TOCADAS_.add(nome); return; }
const sh = aba_(nome), cols = ABAS[nome];
const rg = sh.getRange(sh.getLastRow() + 1, 1, 1, cols.length);
rg.setNumberFormats([formatos_(cols)]); // texto antes do valor: o Sheets não converte data/mes em Date
rg.setValues([cols.map(c => (o[c] === undefined || o[c] === null) ? '' : o[c])]);
}

function linha_(sh, id) {
const ids = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues();
for (let i = ids.length - 1; i >= 1; i--) if (String(ids[i][0]) === String(id)) return i + 1;
return 0;
}

function texto_(v) {
if (v instanceof Date) return Utilities.formatDate(v, fuso_(), 'yyyy-MM-dd');
return String(v);
}

function ler_(nome) {
const cols = ABAS[nome];
const vals = aba_(nome).getDataRange().getValues().slice(1);
return vals.filter(r => r[0] !== '').map(r => {
const o = {};
cols.forEach((c, i) => {
const v = r[i];
if (v === undefined || v === '') return;
if (c === 'valor') o[c] = Math.round(Number(v) * 100);
else if (NUM.includes(c)) o[c] = Number(v);
else o[c] = texto_(v);
});
if (o.mes && o.mes.length > 7) o.mes = o.mes.slice(0, 7);
return o;
});
}

function categorias_() {
if (CATS_ && FILA_) return CATS_;
const r = CATS.concat(ler_('categorias').map(c => c.nome));
if (FILA_) CATS_ = r;
return r;
}

// ---------- validação ----------
const TXT_ = s => String(s === undefined || s === null ? '' : s).trim().slice(0, 80);

function centavos_(v, opc) {
opc = opc || {};
const c = Math.round(Number(v));
if (!Number.isFinite(c) || Math.abs(c) >= 1e9 || (!opc.neg && c < 0) || (!opc.zero && c === 0)) throw new Error('Valor inválido.');
return c;
}

function data_(d) {
if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) throw new Error('Data inválida.');
return String(d);
}

function limpar_(nome, e) {
const o = { id: Utilities.getUuid(), criadoEm: new Date().toISOString() };
const comData = () => { o.data = data_(e.data); o.mes = o.data.slice(0, 7); };
const conta = (k, obrig) => {
const v = TXT_(e[k]);
if (!v && obrig) throw new Error('Escolha a conta.');
if (v) o[k] = v;
};
switch (nome) {
case 'lancamentos':
case 'fixas': {
o.valor = centavos_(e.valor) / 100;
o.descricao = TXT_(e.descricao);
if (!o.descricao) throw new Error('Informe a descrição.');
if (!TIPOS.includes(e.tipo)) throw new Error('Tipo inválido.');
o.tipo = e.tipo;
o.categoria = categorias_().includes(e.categoria) ? e.categoria : 'Outros';
if (e.tipo === 'dividido') {
const pct = Math.round(Number(e.pct));
if (!(pct >= 1 && pct <= 99)) throw new Error('A parte dela deve ficar entre 1% e 99%.');
o.pct = pct;
}
conta('contaId', false);
if (nome === 'fixas') {
const dia = Math.round(Number(e.dia));
if (!(dia >= 1 && dia <= 31)) throw new Error('Dia inválido.');
o.dia = dia;
} else comData();
return o;
}
case 'repasses':
o.valor = centavos_(e.valor) / 100; comData(); o.obs = TXT_(e.obs); conta('contaId', false);
return o;
case 'entradas':
o.valor = centavos_(e.valor) / 100; comData(); o.descricao = TXT_(e.descricao) || 'Entrada'; conta('contaId', true);
return o;
case 'contas':
o.nome = TXT_(e.nome).slice(0, 40);
if (!o.nome) throw new Error('Informe o nome da conta.');
o.tipoConta = e.tipoConta === 'dinheiro' ? 'dinheiro' : 'banco';
o.valor = centavos_(e.valor, { zero: true, neg: true }) / 100;
return o;
case 'transferencias':
o.valor = centavos_(e.valor) / 100; comData(); conta('deId', true); conta('paraId', true);
if (o.deId === o.paraId) throw new Error('Escolha contas diferentes.');
o.obs = TXT_(e.obs);
return o;
case 'ajustes':
o.valor = centavos_(e.valor, { neg: true }) / 100; comData(); conta('contaId', true);
o.obs = TXT_(e.obs) || 'Ajuste de conferência';
return o;
case 'receber':
o.valor = centavos_(e.valor) / 100;
o.descricao = TXT_(e.descricao);
if (!o.descricao) throw new Error('Informe a descrição.');
o.pessoa = TXT_(e.pessoa);
o.vencimento = data_(e.vencimento);
o.status = 'pendente';
return o;
case 'pagar': {
o.valor = centavos_(e.valor) / 100;
o.descricao = TXT_(e.descricao);
if (!o.descricao) throw new Error('Informe a descrição.');
o.vencimento = data_(e.vencimento);
o.categoria = categorias_().includes(e.categoria) ? e.categoria : 'Outros';
o.tipo = TIPOS.includes(e.tipo) ? e.tipo : 'meu';
if (o.tipo === 'dividido') {
const pct = Math.round(Number(e.pct));
if (!(pct >= 1 && pct <= 99)) throw new Error('A parte dela deve ficar entre 1% e 99%.');
o.pct = pct;
}
o.status = 'pendente';
const arq = TXT_(e.arquivo).slice(0, 300);
if (/^https:\/\/drive\.google\.com\//.test(arq)) o.arquivo = arq;
return o;
}
case 'orcamento':
o.categoria = TXT_(e.categoria);
if (!categorias_().includes(o.categoria)) throw new Error('Categoria inválida.');
o.valor = centavos_(e.valor) / 100;
return o;
case 'categorias':
o.nome = TXT_(e.nome).slice(0, 30);
if (!o.nome) throw new Error('Informe o nome da categoria.');
if (categorias_().some(c => c.toLowerCase() === o.nome.toLowerCase())) throw new Error('Essa categoria já existe.');
return o;
}
throw new Error('Coleção inválida.');
}


function carregar(pin, forcar) {
const out = {};
Object.keys(ABAS).forEach(n => { out[CHAVES[n]] = ler_(n); });
return out;
}

// Grava e já devolve os dados atualizados: uma ida ao servidor em vez de duas
const ESCRITA_ = { salvar, excluir, atualizar, receber, pagar, gerarFixas, conciliarOfx, salvarParcelado, excluirParcelas, desfazerConciliacao };
function fazer(pin, fn, args) {
if (!Object.prototype.hasOwnProperty.call(ESCRITA_, fn)) throw new Error('Operação inválida.');
const r = ESCRITA_[fn].apply(null, [pin].concat(Array.isArray(args) ? args : []));
return { r, dados: carregar(pin) };
}



function salvar(pin, nome, entrada) {
  if (!ABAS[nome]) throw new Error('Coleção inválida.');
  return comLock_(() => {
    const o = limpar_(nome, entrada || {});
    if (nome === 'orcamento') {
      const sh = aba_(nome), ant = ler_(nome).filter(x => x.categoria === o.categoria);
      ant.forEach(x => { const r = linha_(sh, x.id); if (r) sh.deleteRow(r); });
    }
    anexar_(nome, o);
    return o.id;
  });
}
function excluir(pin, nome, id) {
  if (!ABAS[nome]) throw new Error('Coleção inválida.');
  return comLock_(() => {
    const sh = aba_(nome), r = linha_(sh, id);
    if (r) sh.deleteRow(r);
    return !!r;
  });
}
function receber(pin, id, contaId, data) {
  data_(data);
  if (!TXT_(contaId)) throw new Error('Escolha a conta onde o dinheiro entrou.');
  return comLock_(() => {
    const sh = aba_('receber'), cols = ABAS.receber, r = linha_(sh, id);
    if (!r) throw new Error('Conta a receber não encontrada.');
    const por = (c, v) => sh.getRange(r, cols.indexOf(c) + 1).setNumberFormat('@').setValue(v);
    por('status', 'recebido'); por('recebidoEm', String(data)); por('contaId', TXT_(contaId));
    return true;
  });
}
function gerarFixas(pin, mes) {
  if (!/^\d{4}-\d{2}$/.test(String(mes))) throw new Error('Mês inválido.');
  return comLock_(() => {
    const ja = new Set(ler_('lancamentos').filter(l => l.mes === mes && l.fixaId).map(l => l.fixaId));
    const [a, m] = mes.split('-').map(Number);
    const ultimo = new Date(a, m, 0).getDate();
    let n = 0;
    ler_('fixas').filter(f => !ja.has(f.id)).forEach(f => {
      anexar_('lancamentos', {
        id: Utilities.getUuid(), data: mes + '-' + String(Math.min(f.dia, ultimo)).padStart(2, '0'), mes,
        descricao: f.descricao, valor: f.valor / 100, tipo: f.tipo, pct: f.pct, fixaId: f.id,
        criadoEm: new Date().toISOString(), categoria: f.categoria || 'Outros', contaId: f.contaId,
      });
      n++;
    });
    return n;
  });
}
function pagar(pin, id, contaId, data) {
  data_(data);
  if (!TXT_(contaId)) throw new Error('Escolha a conta que pagou.');
  return comLock_(() => {
    const sh = aba_('pagar'), cols = ABAS.pagar, r = linha_(sh, id);
    if (!r) throw new Error('Conta a pagar não encontrada.');
    const v = sh.getRange(r, 1, 1, cols.length).getValues()[0], p = {};
    cols.forEach((c, i) => { p[c] = v[i]; });
    if (String(p.status) === 'pago') throw new Error('Esta conta já foi paga.');
    const lanc = {
      id: Utilities.getUuid(), data: String(data), mes: String(data).slice(0, 7), descricao: String(p.descricao),
      valor: Number(p.valor), tipo: TIPOS.includes(String(p.tipo)) ? String(p.tipo) : 'meu', pct: p.pct === '' ? '' : Number(p.pct),
      criadoEm: new Date().toISOString(), categoria: String(p.categoria || 'Outros'), contaId: TXT_(contaId), arquivo: String(p.arquivo || ''),
    };
    anexar_('lancamentos', lanc);
    const por = (c, val) => sh.getRange(r, cols.indexOf(c) + 1).setNumberFormat('@').setValue(val);
    por('status', 'pago'); por('pagoEm', String(data)); por('contaId', TXT_(contaId)); por('lancId', lanc.id);
    return lanc.id;
  });
}
function atualizar(pin, nome, id, entrada) {
  if (nome !== 'lancamentos') throw new Error('A edição está disponível só para lançamentos.');
  return comLock_(() => {
    const sh = aba_(nome), cols = ABAS[nome], r = linha_(sh, id);
    if (!r) throw new Error('Lançamento não encontrado. Ele pode ter sido excluído.');
    const atual = sh.getRange(r, 1, 1, cols.length).getValues()[0];
    const o = limpar_(nome, entrada || {});
    o.id = String(id);
    ['fixaId', 'criadoEm', 'arquivo', 'grupo', 'parcela'].forEach(c => { const v = atual[cols.indexOf(c)]; o[c] = v === '' || v === undefined ? '' : texto_(v); });
    const rg = sh.getRange(r, 1, 1, cols.length);
    rg.setNumberFormats([formatos_(cols)]);
    rg.setValues([cols.map(c => (o[c] === undefined || o[c] === null) ? '' : o[c])]);
    return o.id;
  });
}
function conciliarOfx(pin, contaId, ofxId, itens) {
  contaId = TXT_(contaId);
  if (!contaId) throw new Error('Escolha a conta do extrato.');
  return comLock_(() => {
    const contas = aba_('contas'), rc = linha_(contas, contaId);
    if (!rc) throw new Error('Conta não encontrada.');
    const col = ABAS.contas.indexOf('ofxId') + 1, oid = TXT_(ofxId);
    if (oid && !String(contas.getRange(rc, col).getValue())) contas.getRange(rc, col).setNumberFormat('@').setValue(oid);
    const ja = new Set(ler_('conciliacao').filter(c => c.contaId === contaId).map(c => c.fitid));
    const cont = { vinculados: 0, lancados: 0, ignorados: 0, repetidos: 0 };
    (itens || []).slice(0, 2000).forEach(it => {
      const fitid = TXT_(it.fitid);
      if (!fitid) return;
      if (ja.has(fitid)) { cont.repetidos++; return; }
      if (!Math.round(Number(it.valor))) { cont.ignorados++; return; }
      const data = data_(it.data), centavos = centavos_(it.valor, { neg: true });
      const memo = TXT_(it.memo);
      let vinculo = '';
      if (it.acao === 'vincular' && /^(lancamentos|entradas|repasses|receber|transferencias|ajustes):[\w-]+(:(de|para))?$/.test(String(it.vinculo))) {
        vinculo = String(it.vinculo); cont.vinculados++;
      } else if (it.acao === 'lancar') {
        const descricao = TXT_(it.descricao) || memo || 'Movimento do banco';
        if (centavos < 0) {
          const o = limpar_('lancamentos', { data, descricao, valor: -centavos, tipo: 'meu', categoria: it.categoria, contaId });
          anexar_('lancamentos', o); vinculo = 'lancamentos:' + o.id;
        } else {
          const o = limpar_('entradas', { data, descricao, valor: centavos, contaId });
          anexar_('entradas', o); vinculo = 'entradas:' + o.id;
        }
        cont.lancados++;
      } else { vinculo = 'ignorado'; cont.ignorados++; }
      anexar_('conciliacao', { id: Utilities.getUuid(), contaId, fitid, data, valor: centavos / 100, memo, vinculo, criadoEm: new Date().toISOString() });
      ja.add(fitid);
    });
    return cont;
  });
}
function previaDesfazer(pin, contaId) {
  const l = loteConc_(TXT_(contaId));
  return l && { movimentos: l.conc.length, lancamentos: l.lanc.length, entradas: l.ent.length, ajustes: l.aj.length, em: l.ate };
}
function desfazerConciliacao(pin, contaId) {
  contaId = TXT_(contaId);
  return comLock_(() => {
    const l = loteConc_(contaId);
    if (!l) throw new Error('Esta conta não tem conciliação para desfazer.');
    const ss = planilha_();
    const lix = ss.getSheetByName('lixeira') || (() => { const sh = ss.insertSheet('lixeira'); sh.getRange(1, 1, 1, 3).setValues([['quando', 'aba', 'linha']]).setFontWeight('bold'); return sh; })();
    const quando = new Date().toISOString(), guardar = [];
    // reescreve cada aba sem as linhas removidas: uma gravação por aba em vez de uma exclusão por linha
    [['conciliacao', l.conc], ['lancamentos', l.lanc], ['entradas', l.ent], ['ajustes', l.aj]].forEach(([nome, lista]) => {
      if (!lista.length) return;
      const tira = new Set(lista), sh = aba_(nome), cols = ABAS[nome], n = sh.getLastRow() - 1;
      if (n < 1) return;
      const vals = sh.getRange(2, 1, n, cols.length).getValues();
      const fica = vals.filter(r => !tira.has(String(r[0])));
      vals.filter(r => tira.has(String(r[0]))).forEach(r => guardar.push([quando, nome, JSON.stringify(r)]));
      sh.getRange(2, 1, n, cols.length).clearContent();
      if (fica.length) { const rg = sh.getRange(2, 1, fica.length, cols.length); rg.setNumberFormats(fica.map(() => formatos_(cols))); rg.setValues(fica); }
    });
    if (guardar.length) lix.getRange(lix.getLastRow() + 1, 1, guardar.length, 3).setValues(guardar);
    return { movimentos: l.conc.length, lancamentos: l.lanc.length, entradas: l.ent.length, ajustes: l.aj.length };
  });
}
function salvarParcelado(pin, nome, entrada, total, atual, valorEhTotal) {
  if (!['pagar', 'receber', 'lancamentos'].includes(nome)) throw new Error('Parcelamento só em lançamentos, contas a pagar ou a receber.');
  const campoData = nome === 'lancamentos' ? 'data' : 'vencimento';
  total = Math.round(Number(total)); atual = Math.round(Number(atual) || 1);
  if (!(total >= 2 && total <= 120)) throw new Error('Informe de 2 a 120 parcelas.');
  if (!(atual >= 1 && atual <= total)) throw new Error('A parcela inicial deve ficar entre 1 e ' + total + '.');
  const e = entrada || {}, qtd = total - atual + 1, base = centavos_(e.valor);
  data_(e[campoData]);
  if (valorEhTotal && base < qtd) throw new Error('Valor total pequeno demais para ' + qtd + ' parcelas.');
  const valores = valorEhTotal ? dividir_(base, qtd) : Array(qtd).fill(base);
  const desc = TXT_(e.descricao).replace(/\s*\(\d+\/\d+\)\s*$/, '').slice(0, 68);
  const grupo = Utilities.getUuid();
  return comLock_(() => {
    for (let i = 0; i < qtd; i++) {
      const num = atual + i;
      const campos = { valor: valores[i], descricao: desc + ' (' + num + '/' + total + ')' };
      campos[campoData] = addMes_(e[campoData], i);
      const o = limpar_(nome, Object.assign({}, e, campos));
      o.grupo = grupo; o.parcela = num + '/' + total;
      if (i > 0) delete o.arquivo; // o arquivo lido fica só na parcela do documento
      anexar_(nome, o);
    }
    return qtd;
  });
}
function excluirParcelas(pin, nome, grupo, aPartirDe) {
  if (!['pagar', 'receber', 'lancamentos'].includes(nome)) throw new Error('Coleção inválida.');
  const feito = nome === 'pagar' ? 'pago' : nome === 'receber' ? 'recebido' : null;
  return comLock_(() => {
    const sh = aba_(nome), cols = ABAS[nome];
    const vals = sh.getDataRange().getValues();
    const iG = cols.indexOf('grupo'), iV = cols.indexOf(nome === 'lancamentos' ? 'data' : 'vencimento'), iS = cols.indexOf('status');
    let n = 0;
    for (let r = vals.length - 1; r >= 1; r--) {
      if (String(vals[r][iG]) === String(grupo) && texto_(vals[r][iV]) >= String(aPartirDe) && (!feito || String(vals[r][iS]) !== feito)) { sh.deleteRow(r + 1); n++; }
    }
    return n;
  });
}

// ---------- desfazer a última conciliação de uma conta ----------
// O lote é a sequência mais recente de linhas da conciliação dessa conta (intervalos de até 10 min entre elas).
// Saem: as linhas do lote, os lançamentos/entradas que ele CRIOU (não os que já existiam e só foram vinculados)
// e o ajuste de saldo feito logo depois. Tudo vai antes para a aba "lixeira".
function loteConc_(contaId) {
  const conc = ler_('conciliacao').filter(c => c.contaId === contaId && c.criadoEm).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  if (!conc.length) return null;
  const lote = [conc[0]];
  for (let i = 1; i < conc.length; i++) { if (Date.parse(lote[lote.length - 1].criadoEm) - Date.parse(conc[i].criadoEm) > 600000) break; lote.push(conc[i]); }
  const ini = Date.parse(lote[lote.length - 1].criadoEm), fim = Date.parse(lote[0].criadoEm);
  const criado = x => x.criadoEm && Date.parse(x.criadoEm) >= ini - 10000;
  const ids = col => new Set(lote.map(c => String(c.vinculo || '').split(':')).filter(v => v[0] === col).map(v => v[1]));
  const lid = ids('lancamentos'), eid = ids('entradas');
  return {
    conc: lote.map(c => c.id),
    lanc: ler_('lancamentos').filter(l => lid.has(l.id) && criado(l)).map(l => l.id),
    ent: ler_('entradas').filter(e => eid.has(e.id) && criado(e)).map(e => e.id),
    aj: ler_('ajustes').filter(a => a.contaId === contaId && /conciliação/i.test(a.obs || '') && a.criadoEm && Date.parse(a.criadoEm) >= ini && Date.parse(a.criadoEm) <= fim + 3600000).map(a => a.id),
    de: lote[lote.length - 1].criadoEm, ate: lote[0].criadoEm,
  };
}
// Mesmo dia nos meses seguintes; em mês mais curto, vai para o último dia
function addMes_(d, n) {
  const [a, m, dia] = String(d).split('-').map(Number);
  const ult = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return Utilities.formatDate(new Date(Date.UTC(a, m - 1 + n, Math.min(dia, ult), 12)), 'UTC', 'yyyy-MM-dd');
}
// Divide o total em qtd parcelas; o centavo que sobra fica na primeira
function dividir_(centavos, qtd) {
  const v = Math.floor(centavos / qtd);
  return Array.from({ length: qtd }, (_, i) => i === 0 ? centavos - v * (qtd - 1) : v);
}
