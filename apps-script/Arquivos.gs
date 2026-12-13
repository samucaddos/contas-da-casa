// Leitura de extrato em PDF, foto ou Excel e de boleto, pelo celular.
// Copiado do sistema da planilha; o acesso é protegido pelo código do celular (doPost).
function pastaNome_(chave, nome) {
const p = PropertiesService.getScriptProperties();
const id = p.getProperty(chave);
// se a pasta guardada foi apagada, procura ou cria outra
if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
const eu = DriveApp.getRootFolder().getOwner().getEmail();
const it = DriveApp.getFoldersByName(nome);
let pasta = null;
while (!pasta && it.hasNext()) { const f = it.next(); const o = f.getOwner(); if (o && o.getEmail() === eu) pasta = f; }
if (!pasta) pasta = DriveApp.createFolder(nome);
p.setProperty(chave, pasta.getId());
return pasta;
}
// PDF ou imagem vira texto: converte para Google Docs com OCR e joga o temporário no lixo
function ocr_(blob) {
const id = converter_(blob, 'application/vnd.google-apps.document');
try { return DocumentApp.openById(id).getBody().getText(); }
finally { DriveApp.getFileById(id).setTrashed(true); }
}
// Sobe o arquivo convertendo para Docs (com OCR) ou Planilhas; devolve o id do arquivo temporário
function converter_(blob, alvo) {
const b = 'contascasa' + Date.now();
const meta = JSON.stringify({ name: 'leitura-temporaria', mimeType: alvo });
const ini = Utilities.newBlob('--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta +
'\r\n--' + b + '\r\nContent-Type: ' + blob.getContentType() + '\r\n\r\n').getBytes();
const fim = Utilities.newBlob('\r\n--' + b + '--').getBytes();
const resp = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=pt', {
method: 'post', contentType: 'multipart/related; boundary=' + b, payload: ini.concat(blob.getBytes(), fim),
headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true,
});
if (resp.getResponseCode() !== 200) throw new Error('Não consegui ler o arquivo (código ' + resp.getResponseCode() + ').');
return JSON.parse(resp.getContentText()).id;
}
// Extrato sem OFX: planilha (Excel/ODS) volta como linhas; PDF ou foto volta como texto
function lerExtrato(pin, nome, tipo, base64) {
tipo = String(tipo || '').toLowerCase();
const planilha = /spreadsheet|excel|ms-excel|opendocument\.spreadsheet/.test(tipo) || /\.(xlsx?|ods)$/i.test(String(nome));
if (!planilha && !/^(application\/pdf|image\/(png|jpe?g|webp|heic|heif))$/.test(tipo)) throw new Error('Envie o extrato em OFX, Excel, CSV, PDF ou foto.');
const bytes = Utilities.base64Decode(String(base64));
if (bytes.length > 10 * 1024 * 1024) throw new Error('O arquivo passa de 10 MB.');
const mime = planilha && !/spreadsheet|excel/.test(tipo) ? (/\.ods$/i.test(nome) ? 'application/vnd.oasis.opendocument.spreadsheet' : /\.xls$/i.test(nome) ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') : tipo;
const blob = Utilities.newBlob(bytes, mime, TXT_(nome) || 'extrato');
if (!planilha) return { texto: ocr_(blob).slice(0, 200000) };
const id = converter_(blob, 'application/vnd.google-apps.spreadsheet');
try { return { linhas: SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getDisplayValues().slice(0, 3000).map(r => r.slice(0, 15)) }; }
finally { DriveApp.getFileById(id).setTrashed(true); }
}
// Boleto ou fatura: guarda o arquivo na pasta de boletos e tenta ler valor, vencimento e descrição
function lerBoleto(pin, nome, tipo, base64) {
if (!/^(application\/pdf|image\/(png|jpe?g|webp|heic|heif))$/i.test(String(tipo))) throw new Error('Envie um PDF ou uma foto (JPG ou PNG).');
const bytes = Utilities.base64Decode(String(base64));
if (bytes.length > 10 * 1024 * 1024) throw new Error('O arquivo passa de 10 MB.');
const blob = Utilities.newBlob(bytes, String(tipo), TXT_(nome) || 'boleto');
const arq = pastaNome_('PASTA_BOLETOS', 'Contas da Casa – Boletos e faturas').createFile(blob);
let dados = { valor: null, vencimento: null, descricao: '', fonte: '' }, erro = '';
try { dados = extrair_(ocr_(blob)); } catch (e) { erro = String(e.message || e); }
return { valor: dados.valor, vencimento: dados.vencimento, descricao: dados.descricao, fonte: dados.fonte, parcAtual: dados.parcAtual || null, parcTotal: dados.parcTotal || null, arquivo: arq.getUrl(), erro };
}
// Linha digitável de boleto bancário (47 dígitos): valor e vencimento vêm no próprio código
function lerLinhaBoleto_(d) {
const fator = Number(d.slice(33, 37)), centavos = Number(d.slice(37, 47));
let venc = null;
if (fator >= 1000) {
const dt = new Date(Date.UTC(2025, 1, 22) + (fator - 1000) * 864e5);
venc = Utilities.formatDate(dt, 'UTC', 'yyyy-MM-dd');
}
return { valor: centavos || null, vencimento: venc };
}
// Conta de consumo (48 dígitos, começa com 8): valor nas posições 5 a 15, sem vencimento no código
function lerLinhaConvenio_(d) {
const campo = d.slice(0, 11) + d.slice(12, 23) + d.slice(24, 35) + d.slice(36, 47);
const real = ['6', '8'].includes(campo[2]);
return { valor: real ? Number(campo.slice(4, 15)) || null : null, vencimento: null };
}
const reaisBol_ = s => Math.round(Number(String(s).replace(/\./g, '').replace(',', '.')) * 100);
const isoBol_ = s => { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
function extrair_(texto) {
const t = texto.replace(/\u00a0/g, ' ');
const out = { valor: null, vencimento: null, descricao: '', fonte: '' };
const bol = t.match(/\d{5}[.\s]?\d{5}\s+\d{5}[.\s]?\d{6}\s+\d{5}[.\s]?\d{6}\s+\d\s+\d{14}/);
const conv = t.match(/8\d{10}[\s-]?\d\s+\d{11}[\s-]?\d\s+\d{11}[\s-]?\d\s+\d{11}[\s-]?\d/);
if (bol) { Object.assign(out, lerLinhaBoleto_(bol[0].replace(/\D/g, ''))); out.fonte = 'linha digitável do boleto'; }
else if (conv) { Object.assign(out, lerLinhaConvenio_(conv[0].replace(/\D/g, ''))); out.fonte = 'código da conta de consumo'; }
if (!out.vencimento) {
const v = t.match(/vencimento[^\d\n]{0,40}(\d{2}\/\d{2}\/\d{4})/i) || t.match(/vence[^\d\n]{0,20}(\d{2}\/\d{2}\/\d{4})/i);
if (v) out.vencimento = isoBol_(v[1]);
}
if (!out.valor) {
const rotulos = /(total\s+(da\s+)?fatura|total\s+a\s+pagar|valor\s+(do\s+documento|a\s+pagar|cobrado|total)|pagamento\s+total|total\s+desta\s+fatura)[^\d\n]{0,40}(\d{1,3}(?:\.\d{3})*,\d{2})/i;
const v = t.match(rotulos);
if (v) { out.valor = reaisBol_(v[v.length - 1]); out.fonte = out.fonte || 'texto do arquivo'; }
}
const parc = t.match(/parcela\s*(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})/i) || t.match(/\b(\d{1,3})\s*[ªa]?\s*parcela\s*(?:de|\/)\s*(\d{1,3})/i);
if (parc && +parc[1] >= 1 && +parc[2] >= 2 && +parc[1] <= +parc[2] && +parc[2] <= 120) { out.parcAtual = +parc[1]; out.parcTotal = +parc[2]; }
const benef = t.match(/benefici[aá]rio[^\n:]*[:\s]+([^\n]{3,60})/i) || t.match(/cedente[^\n:]*[:\s]+([^\n]{3,60})/i);
const banco = t.match(/\b(nubank|ita[uú]|bradesco|santander|caixa|banco do brasil|inter|c6|sicredi|sicoob|mercado pago|picpay|original|btg|neon|next)\b/i);
if (/fatura/i.test(t) && banco) out.descricao = 'Fatura cartão ' + banco[1].replace(/^\w/, c => c.toUpperCase());
else if (benef) out.descricao = benef[1].trim().replace(/\s{2,}/g, ' ').slice(0, 60);
else if (banco) out.descricao = 'Boleto ' + banco[1];
return out;
}
// Rode uma vez no editor para o Google pedir a autorização do Drive
function autorizarDrive() {
ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/script.external_request']); return 'ok';
}
