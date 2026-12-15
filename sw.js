// Guarda só os arquivos do app para abrir rápido e sem internet. Os dados vêm sempre da planilha.
const CACHE = "contas-casa-v11";
const ARQUIVOS = ["./", "./index.html", "./rapido.html", "./manifest.webmanifest", "./vendor/jsQR.js", "./vendor/zxing.min.js", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== "contas-casa-compartilhado").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return; // planilha: sempre pela rede
  // extrato compartilhado pelo app do banco (Android): guarda o arquivo e abre a aba Contas
  if (e.request.method === "POST" && u.pathname.endsWith("/compartilhar")) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const f = fd.getAll("arquivo").find((x) => x && typeof x === "object");
        if (f) {
          const c = await caches.open("contas-casa-compartilhado");
          await c.put("./compartilhado", new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Nome": encodeURIComponent(f.name || "extrato.ofx") } }));
        }
      } catch (_) {}
      return Response.redirect("./?compartilhado=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET") return;
  // Rede primeiro (pega atualizações do app). Telas pedem versão nova ao servidor.
  // Com internet fraca, depois de 4 segundos abre o que está guardado no celular.
  const pagina = e.request.mode === "navigate" || /(\/|\.html)$/.test(u.pathname);
  const guardado = () => caches.match(e.request, { ignoreSearch: true });
  const rede = (pagina ? fetch(u.href, { cache: "no-cache", credentials: "same-origin" }) : fetch(e.request)).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
    return r;
  });
  e.respondWith(new Promise((responder) => {
    let feito = false;
    const fim = (r) => { if (!feito) { feito = true; responder(r); } };
    const t = setTimeout(() => { guardado().then((r) => { if (r) fim(r); }); }, 4000);
    rede.then((r) => { clearTimeout(t); fim(r); }, () => {
      clearTimeout(t);
      guardado().then((r) => fim(r || caches.match("./index.html")));
    });
  }));
});
