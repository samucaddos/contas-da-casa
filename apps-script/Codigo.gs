/**
 * Contas da Casa: ponte entre o app do celular e a planilha.
 * Este script fica num projeto do Apps Script SEPARADO (script.google.com > Novo projeto),
 * para não mexer em nenhum código que já exista dentro da planilha.
 * Ele não guarda dados fora da planilha e só responde a quem tiver o código de conexão.
 * A tela do sistema completo vem do script da planilha (biblioteca ContasdaCasa, só a tela);
 * as funções que gravam estão copiadas no arquivo Sistema.gs.
 */

// O ID da planilha fica em Configurações do projeto > Propriedades do script,
// com o nome PLANILHA_ID (o trecho do endereço da planilha entre /d/ e /edit).

const ABAS_LEITURA = ['lancamentos', 'entradas', 'contas', 'ajustes', 'transferencias',
                      'repasses', 'categorias', 'conciliacao'];

let SS_ = null;
function planilha_() {
  if (SS_) return SS_;
  const id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  if (!id) throw new Error('falta PLANILHA_ID nas propriedades do script');
  SS_ = SpreadsheetApp.openById(id);
  return SS_;
}
function fuso_() { return planilha_().getSpreadsheetTimeZone(); }

function token_() {
  const props = PropertiesService.getScriptProperties();
  let t = props.getProperty('TOKEN');
  if (!t) {
    t = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('TOKEN', t);
  }
  return t;
}

// Depois de implantar como App da Web, rode esta função e copie o código do registro de execução.
function gerarCodigo() {
  planilha_().getName(); // confere o acesso à planilha
  // Rodando pelo editor, getUrl() devolve o link de teste (/dev). Use o link /exec da implantação.
  const url = PropertiesService.getScriptProperties().getProperty('URL_APP') || ScriptApp.getService().getUrl();
  if (!/\/exec$/.test(url)) throw new Error('coloque o link /exec da implantação na propriedade URL_APP');
  Logger.log('Link do App da Web: ' + url);
  Logger.log('Código de conexão: ' + Utilities.base64EncodeWebSafe(url + '|' + token_()));
}

// Corta o acesso do celular conectado e gera um código novo (pegue o novo na página de conexão).
function trocarCodigo() {
  PropertiesService.getScriptProperties().deleteProperty('TOKEN');
  token_();
  Logger.log('Código trocado. Abra a página de conexão no celular para conectar de novo.');
}

function doGet() {
  // A página de conexão só existe na versão da implantação "Somente eu" (veja Conectar.gs).
  if (PAGINA_CONECTAR_) return paginaConectar_();
  return ContentService.createTextOutput('Contas da Casa: ponte ativa.');
}

// Funções do sistema completo que o celular pode chamar (as mesmas da tela do computador).
// Montado na hora do pedido, porque elas ficam no arquivo Sistema.gs.
function funcoes_() {
  return { carregar, fazer, salvar, excluir, receber, gerarFixas, pagar, atualizar,
                   conciliarOfx, previaDesfazer, desfazerConciliacao, salvarParcelado, excluirParcelas,
                   lerExtrato, lerBoleto, lerNota, gerarArquivo };
}
// Estas continuam no computador por enquanto.
const SO_COMPUTADOR_ = {
  gerarEsposa: 'O relatório dela por e-mail é gerado no computador. Aqui no celular use "Texto para ela".',
  configEsposa: 'Ajustado no computador.', salvarEsposa: 'O agendamento do relatório dela é ajustado no computador.',
  configLembrete: 'Ajustado no computador.', salvarLembrete: 'Os lembretes por e-mail são ajustados no computador.',
  testarLembrete: 'Os lembretes por e-mail são ajustados no computador.',
};

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return resp_({ ok: false, erro: 'pedido inválido' }); }
  if (!req || req.token !== token_()) return resp_({ ok: false, erro: 'codigo' });
  try {
    if (req.fn !== undefined) {
      const fn = String(req.fn);
      if (Object.prototype.hasOwnProperty.call(SO_COMPUTADOR_, fn)) return resp_({ ok: false, erro: SO_COMPUTADOR_[fn] });
      const FUNCOES_ = funcoes_();
      if (!Object.prototype.hasOwnProperty.call(FUNCOES_, fn)) return resp_({ ok: false, erro: 'Operação inválida.' });
      const r = FUNCOES_[fn].apply(null, Array.isArray(req.args) ? req.args : []);
      return resp_({ ok: true, r: r === undefined ? null : r });
    }
    if (req.acao === 'tela') return resp_({ ok: true, html: ContasdaCasa.doGet().getContent() });
    if (req.acao === 'ler') return resp_({ ok: true, dados: lerExibicao_() });
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (req.acao === 'adicionar') return resp_({ ok: true, criados: adicionar_(req) });
      if (req.acao === 'apagar') return resp_({ ok: true, apagado: apagar_(req) });
    } finally { lock.releaseLock(); }
    return resp_({ ok: false, erro: 'ação desconhecida' });
  } catch (err) {
    return resp_({ ok: false, erro: String(err && err.message || err) });
  }
}

function resp_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function lerExibicao_() {
  const ss = planilha_();
  const out = {};
  ABAS_LEITURA.forEach(function (n) {
    const sh = ss.getSheetByName(n);
    out[n] = sh && sh.getLastRow() > 0 ? sh.getDataRange().getDisplayValues() : [];
  });
  return out;
}

function txt_(s) { return (s === '' || s == null) ? '' : "'" + String(s); }
function dataOk_(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || ''); }
function addMeses_(iso, k) {
  const p = iso.split('-').map(Number);
  const tm = (p[1] - 1) + k, ny = p[0] + Math.floor(tm / 12), nm = ((tm % 12) + 12) % 12;
  const ultimo = new Date(ny, nm + 1, 0).getDate();
  return ny + '-' + ('0' + (nm + 1)).slice(-2) + '-' + ('0' + Math.min(p[2], ultimo)).slice(-2);
}
function corta_(s, max) { return String(s == null ? '' : s).slice(0, max || 200); }

function adicionar_(req) {
  const ss = planilha_();
  const valor = Math.round(Number(req.valor) * 100) / 100;
  if (!(valor > 0) || valor > 10000000) throw new Error('valor inválido');
  if (!dataOk_(req.data)) throw new Error('data inválida');
  const agora = new Date().toISOString();
  const desc = corta_(req.descricao, 200);
  const conta = corta_(req.contaId, 60);
  let aba, linhas = [];
  if (req.tipo === 'gasto') {
    if (!desc) throw new Error('descrição vazia');
    const quem = req.quem === 'dela' ? 'dela' : 'meu';
    const cat = corta_(req.categoria, 80) || 'Outros';
    const n = Math.max(1, Math.min(48, parseInt(req.parcelas, 10) || 1));
    const grupo = n > 1 ? Utilities.getUuid() : '';
    // nota fiscal lida pelo QR code: o PDF fica no Drive e o link vai no lançamento (só na 1ª parcela)
    const arq = req.nota ? guardarNota_(req.nota, { descricao: desc, valor: valor, data: req.data, url: corta_(req.notaUrl, 1000) }) : '';
    aba = 'lancamentos';
    for (let i = 0; i < n; i++) {
      const d = addMeses_(req.data, i);
      linhas.push([txt_(Utilities.getUuid()), txt_(d), txt_(d.slice(0, 7)), txt_(desc), valor, quem, '', '',
                   txt_(agora), txt_(cat), txt_(conta), i === 0 ? arq : '', txt_(grupo), n > 1 ? txt_((i + 1) + '/' + n) : '']);
    }
  } else if (req.tipo === 'entrada') {
    if (!desc) throw new Error('descrição vazia');
    aba = 'entradas';
    linhas.push([txt_(Utilities.getUuid()), txt_(req.data), txt_(req.data.slice(0, 7)), txt_(desc), valor, txt_(conta), txt_(agora)]);
  } else if (req.tipo === 'repasse') {
    aba = 'repasses';
    linhas.push([txt_(Utilities.getUuid()), txt_(req.data), txt_(req.data.slice(0, 7)), valor, txt_(desc), txt_(agora), txt_(conta)]);
  } else throw new Error('tipo inválido');
  const sh = ss.getSheetByName(aba);
  sh.getRange(sh.getLastRow() + 1, 1, linhas.length, linhas[0].length).setValues(linhas);
  return linhas.length;
}

function apagar_(req) {
  const aba = req.aba;
  if (aba !== 'lancamentos' && aba !== 'entradas') throw new Error('aba não permitida');
  const id = String(req.id || '');
  if (!id) throw new Error('sem id');
  const ss = planilha_();
  const conc = ss.getSheetByName('conciliacao');
  if (conc && conc.getLastRow() > 1) {
    const v = conc.getDataRange().getDisplayValues();
    const col = v[0].indexOf('vinculo');
    if (col >= 0 && v.some(function (r) { return r[col] === aba + ':' + id; }))
      throw new Error('conciliado');
  }
  const sh = ss.getSheetByName(aba);
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; });
  const achados = [];
  ids.forEach(function (v, i) { if (v === id) achados.push(i + 1); });
  if (achados.length !== 1) throw new Error('não encontrado');
  const linha = achados[0];
  const dados = sh.getRange(linha, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  const lixo = ss.getSheetByName('lixeira');
  if (lixo) lixo.appendRow([txt_(new Date().toISOString()), txt_(aba), txt_(JSON.stringify(dados))]);
  sh.deleteRow(linha);
  return 1;
}
