// Página para conectar o celular sem digitar o código.
// Ela só aparece na implantação "Conectar celular (só eu)", que tem acesso "Somente eu":
// o Google pede a conta do dono antes de abrir. A implantação pública do app fica numa
// versão com PAGINA_CONECTAR_ = false, então lá o endereço não mostra nada.
// Para mudar a página: ponha true, crie uma versão só para a implantação "só eu",
// e volte para false antes de criar a próxima versão da implantação pública.
const PAGINA_CONECTAR_ = false;
const APP_CELULAR_ = 'https://samucaddos.github.io/contas-da-casa/';

function codigoConexao_() {
  const url = PropertiesService.getScriptProperties().getProperty('URL_APP');
  if (!url || !/\/exec$/.test(url)) throw new Error('falta URL_APP nas propriedades do script');
  return Utilities.base64EncodeWebSafe(url + '|' + token_());
}

function paginaConectar_() {
  const codigo = codigoConexao_();
  const link = APP_CELULAR_ + '#c=' + codigo;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font:16px system-ui,sans-serif;margin:0;padding:24px;background:#f4f6f8;color:#1b2430}' +
    '.card{max-width:440px;margin:0 auto;background:#fff;border-radius:16px;padding:22px;box-shadow:0 2px 10px #0001}' +
    'h1{font-size:20px;margin:0 0 8px}p{line-height:1.45;margin:10px 0}' +
    'a.b,button{display:block;box-sizing:border-box;width:100%;text-align:center;margin-top:12px;padding:14px;border:0;border-radius:12px;' +
    'font:600 16px system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
    'a.b{background:#1f6feb;color:#fff}button{background:#e8eef7;color:#1b2430}' +
    'input{position:absolute;left:-9999px}.ok{color:#1a7f37;font-weight:600;min-height:1.4em}.s{color:#5b6573;font-size:14px}</style></head><body>' +
    '<div class="card"><h1>Conectar o celular</h1>' +
    '<p>Toque no botão azul para abrir as Contas da Casa já conectadas neste celular.</p>' +
    '<a class="b" href="' + esc(link) + '" target="_top">Abrir o app conectado</a>' +
    '<p class="s">Se o app instalado na tela inicial ainda pedir o código, toque em Copiar código aqui e depois em Colar código no app.</p>' +
    '<input id="c" readonly value="' + esc(codigo) + '">' +
    '<button id="bc" type="button">Copiar código</button><p class="ok" id="m"></p>' +
    '<p class="s">Não mande este código para ninguém: ele dá acesso às suas contas.</p></div>' +
    '<script>document.getElementById("bc").onclick=function(){var c=document.getElementById("c"),m=document.getElementById("m");' +
    'function ok(){m.textContent="Código copiado. Agora toque em Colar código no app.";}' +
    'function velho(){c.select();c.setSelectionRange(0,99999);try{document.execCommand("copy");ok();}catch(e){m.textContent="Não consegui copiar.";}}' +
    'if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(c.value).then(ok,velho);}else{velho();}};</script>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Conectar o celular')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
