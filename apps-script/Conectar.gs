// Página de conexão do celular: abre o app, cria ou troca usuário e senha e mostra os celulares conectados.
// Ela só aparece na implantação "Conectar celular (só eu)", que tem acesso "Somente eu":
// o Google pede a conta do dono antes de abrir. A implantação pública do app fica numa
// versão com PAGINA_CONECTAR_ = false, então lá o endereço não mostra nada.
// Para mudar a página: ponha true, crie uma versão só para a implantação "só eu",
// e volte para false antes de criar a próxima versão da implantação pública.
const PAGINA_CONECTAR_ = false;
const APP_CELULAR_ = 'https://samucaddos.github.io/contas-da-casa/';

// O endereço sozinho não dá acesso: o app ainda pede usuário e senha.
function enderecoApp_() {
  const url = PropertiesService.getScriptProperties().getProperty('URL_APP');
  if (!url || !/\/exec$/.test(url)) throw new Error('falta URL_APP nas propriedades do script');
  return Utilities.base64EncodeWebSafe(url);
}

function paginaConectar_() {
  const end = enderecoApp_();
  const link = APP_CELULAR_ + '#c=' + end;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font:16px system-ui,sans-serif;margin:0;padding:20px;background:#f4f6f8;color:#1b2430}' +
    '.card{max-width:440px;margin:0 auto 14px;background:#fff;border-radius:16px;padding:20px;box-shadow:0 2px 10px #0001}' +
    'h1{font-size:20px;margin:0 0 8px}h2{font-size:17px;margin:0 0 8px}p{line-height:1.45;margin:8px 0}' +
    'a.b,button{display:block;box-sizing:border-box;width:100%;text-align:center;margin-top:10px;padding:13px;border:0;border-radius:12px;' +
    'font:600 16px system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
    'a.b,button.p{background:#1f6feb;color:#fff}button{background:#e8eef7;color:#1b2430}button.x{background:#fdecec;color:#a12626}' +
    'label{display:block;font-size:14px;font-weight:600;margin:10px 0 4px}' +
    'input.t{width:100%;box-sizing:border-box;font:inherit;padding:11px;border:1px solid #d5dce4;border-radius:10px}' +
    'input.h{position:absolute;left:-9999px}.ok{color:#1a7f37;font-weight:600;min-height:1.2em}.er{color:#a12626;font-weight:600}' +
    '.s{color:#5b6573;font-size:14px}.ap{border-top:1px solid #e6eaef;padding:10px 0}.ap b{display:block}.ap button{margin-top:6px;padding:9px}</style></head><body>' +
    '<div class="card"><h1>Conectar o celular</h1>' +
    '<p>Toque no botão azul neste celular. O app abre e pede o usuário e a senha que você cria aqui embaixo.</p>' +
    '<a class="b" href="' + esc(link) + '" target="_top">Abrir o app</a>' +
    '<p class="s">Se o app instalado na tela inicial pedir o endereço, toque em Copiar endereço e depois em Colar endereço no app.</p>' +
    '<input class="h" id="c" readonly value="' + esc(end) + '">' +
    '<button id="bc" type="button">Copiar endereço</button><p class="ok" id="mc"></p></div>' +
    '<div class="card"><h2>Usuário e senha</h2><p class="s" id="sit">Carregando…</p>' +
    '<form id="fs" autocomplete="off"><label for="u">Usuário</label><input class="t" id="u" autocapitalize="off" spellcheck="false" autocomplete="username">' +
    '<label for="s1">Senha (pelo menos 8 caracteres)</label><input class="t" id="s1" type="password" autocomplete="new-password">' +
    '<label for="s2">Repita a senha</label><input class="t" id="s2" type="password" autocomplete="new-password">' +
    '<button class="p" type="submit" id="bs">Salvar usuário e senha</button></form><p id="ms"></p>' +
    '<p class="s">Trocar a senha desconecta todos os celulares. Não mande sua senha para ninguém.</p></div>' +
    '<div class="card"><h2>Celulares conectados</h2><div id="lista" class="s">Carregando…</div>' +
    '<button class="x" type="button" id="bt">Desconectar todos</button><p id="ml"></p></div>' +
    '<script>' +
    'var $=function(i){return document.getElementById(i)};' +
    'function msg(el,t,ok){el.className=ok?"ok":"er";el.textContent=t||""}' +
    'function falha(el){return function(e){msg(el,(e&&e.message)||"Algo falhou.",false)}}' +
    'function mostrar(r){$("sit").textContent=r.usuario?("Usuário atual: "+r.usuario+". Para trocar, preencha de novo."):"Nenhuma senha criada ainda. Crie a sua para usar o app.";' +
    'if(r.usuario&&!$("u").value)$("u").value=r.usuario;var l=$("lista");l.innerHTML="";' +
    'if(!r.aparelhos.length){l.textContent="Nenhum celular conectado agora.";$("bt").style.display="none";return}$("bt").style.display="";' +
    'r.aparelhos.forEach(function(a){var d=document.createElement("div");d.className="ap";var b=document.createElement("b");b.textContent=a.nome;' +
    'var t=document.createElement("span");t.textContent="Entrou em "+a.entrou+" · vence em "+a.vence;var x=document.createElement("button");x.type="button";x.className="x";x.textContent="Desconectar";' +
    'x.onclick=function(){x.disabled=true;google.script.run.withSuccessHandler(function(r){mostrar(r);msg($("ml"),"Celular desconectado.",true)}).withFailureHandler(falha($("ml"))).cortarAparelho(a.id)};' +
    'd.appendChild(b);d.appendChild(t);d.appendChild(x);l.appendChild(d)})}' +
    'google.script.run.withSuccessHandler(mostrar).withFailureHandler(falha($("ms"))).situacaoLogin();' +
    '$("fs").onsubmit=function(e){e.preventDefault();if($("s1").value!==$("s2").value){msg($("ms"),"As duas senhas não são iguais.",false);return}' +
    '$("bs").disabled=true;msg($("ms"),"Salvando…",true);google.script.run.withSuccessHandler(function(r){$("bs").disabled=false;$("s1").value="";$("s2").value="";mostrar(r);' +
    'msg($("ms"),"Senha salva. Agora toque em Abrir o app e entre com ela.",true)}).withFailureHandler(function(e){$("bs").disabled=false;falha($("ms"))(e)}).salvarLogin($("u").value,$("s1").value)};' +
    '$("bt").onclick=function(){if(!confirm("Desconectar todos os celulares?"))return;google.script.run.withSuccessHandler(function(r){mostrar(r);msg($("ml"),"Todos desconectados.",true)}).withFailureHandler(falha($("ml"))).cortarTodos()};' +
    '$("bc").onclick=function(){var c=$("c"),m=$("mc");function ok(){m.textContent="Endereço copiado. Agora toque em Colar endereço no app."}' +
    'function velho(){c.select();c.setSelectionRange(0,99999);try{document.execCommand("copy");ok()}catch(e){m.textContent="Não consegui copiar."}}' +
    'if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(c.value).then(ok,velho)}else{velho()}};' +
    '</script></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Conectar o celular')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
