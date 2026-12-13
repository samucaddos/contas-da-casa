// Entrada do app com usuário e senha.
// A senha fica nas propriedades do script só como resumo embaralhado (com sal), nunca legível.
// Cada celular que entra recebe um acesso próprio, que vence em DIAS_SESSAO_ dias e pode ser
// cortado sozinho na página de conexão. Depois de MAX_ERROS_ senhas erradas, a entrada trava
// por MIN_TRAVA_ minutos.
const DIAS_SESSAO_ = 30, MAX_ERROS_ = 5, MIN_TRAVA_ = 10, VOLTAS_ = 1000;

function hex_(b) { return b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''); }
function sha_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function resumoSenha_(sal, senha) {
  let h = sha_(sal + '|' + senha);
  for (let i = 0; i < VOLTAS_; i++) h = sha_(sal + h);
  return h;
}
function iguais_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function aleatorio_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function lerJson_(props, nome) { try { return JSON.parse(props.getProperty(nome) || '{}'); } catch (e) { return {}; } }

function sessoes_(props) {
  const s = lerJson_(props, 'SESSOES'), agora = Date.now();
  Object.keys(s).forEach(id => { if (!s[id] || s[id].e < agora) delete s[id]; });
  return s;
}

// Pedido de entrada vindo do app: { acao: 'login', usuario, senha, aparelho }
function entrar_(req) {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const usuario = props.getProperty('LOGIN_USUARIO'), sal = props.getProperty('LOGIN_SAL'), hash = props.getProperty('LOGIN_HASH');
    if (!usuario || !sal || !hash) return { ok: false, erro: 'semsenha' };
    const trava = lerJson_(props, 'TRAVA'), agora = Date.now();
    if (trava.ate && trava.ate > agora) return { ok: false, erro: 'travado', min: Math.ceil((trava.ate - agora) / 60000) };
    const u = String(req.usuario || '').trim().toLowerCase();
    const certo = iguais_(u, usuario) & iguais_(resumoSenha_(sal, String(req.senha || '')), hash);
    if (!certo) {
      const n = (trava.ate && trava.ate <= agora ? 0 : (trava.n || 0)) + 1;
      if (n >= MAX_ERROS_) props.setProperty('TRAVA', JSON.stringify({ n: 0, ate: agora + MIN_TRAVA_ * 60000 }));
      else props.setProperty('TRAVA', JSON.stringify({ n: n }));
      return { ok: false, erro: 'senha', restam: Math.max(0, MAX_ERROS_ - n) };
    }
    props.deleteProperty('TRAVA');
    const s = sessoes_(props), id = aleatorio_().slice(0, 16), segredo = aleatorio_();
    const exp = agora + DIAS_SESSAO_ * 86400000;
    s[id] = { h: sha_(segredo), n: String(req.aparelho || 'Celular').slice(0, 40), c: agora, e: exp };
    props.setProperty('SESSOES', JSON.stringify(s));
    return { ok: true, token: id + '.' + segredo, exp: exp };
  } finally { lock.releaseLock(); }
}

function sessaoValida_(token) {
  const m = /^([0-9a-f]{16})\.([0-9a-f]{64})$/.exec(String(token || ''));
  if (!m) return false;
  const s = lerJson_(PropertiesService.getScriptProperties(), 'SESSOES')[m[1]];
  return !!(s && s.e > Date.now() && iguais_(sha_(m[2]), s.h));
}

// O app pede para sair: corta só o acesso deste celular.
function sair_(token) {
  const m = /^([0-9a-f]{16})\./.exec(String(token || ''));
  if (!m) return;
  cortarSessao_(m[1]);
}
function cortarSessao_(id) {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { const s = sessoes_(props); delete s[id]; props.setProperty('SESSOES', JSON.stringify(s)); }
  finally { lock.releaseLock(); }
}

// ---- Chamadas da página de conexão (só existe na implantação "Somente eu") ----
function exigirPagina_() {
  // só abre na implantação "Conectar celular (só eu)", cujo acesso o Google já limita ao dono
  if (!PAGINA_CONECTAR_) throw new Error('Indisponível aqui.');
}

function situacaoLogin() {
  exigirPagina_();
  const props = PropertiesService.getScriptProperties(), fuso = fuso_();
  const s = sessoes_(props);
  const fmt = t => Utilities.formatDate(new Date(t), fuso, 'dd/MM/yyyy HH:mm');
  return {
    usuario: props.getProperty('LOGIN_USUARIO') || '',
    aparelhos: Object.keys(s).sort((a, b) => s[b].c - s[a].c)
      .map(id => ({ id: id, nome: s[id].n, entrou: fmt(s[id].c), vence: fmt(s[id].e) }))
  };
}

// Cria ou troca usuário e senha. Trocar a senha desconecta todos os celulares.
function salvarLogin(usuario, senha) {
  exigirPagina_();
  usuario = String(usuario || '').trim().toLowerCase();
  senha = String(senha || '');
  if (!/^[a-z0-9._@-]{3,40}$/.test(usuario)) throw new Error('O usuário precisa ter de 3 a 40 letras ou números, sem espaço.');
  if (senha.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
  if (senha.length > 200) throw new Error('Senha comprida demais.');
  const props = PropertiesService.getScriptProperties(), sal = aleatorio_();
  props.setProperties({ LOGIN_USUARIO: usuario, LOGIN_SAL: sal, LOGIN_HASH: resumoSenha_(sal, senha) });
  ['SESSOES', 'TRAVA', 'TOKEN'].forEach(k => props.deleteProperty(k));
  return situacaoLogin();
}

function cortarAparelho(id) { exigirPagina_(); cortarSessao_(String(id)); return situacaoLogin(); }
function cortarTodos() { exigirPagina_(); PropertiesService.getScriptProperties().deleteProperty('SESSOES'); return situacaoLogin(); }
