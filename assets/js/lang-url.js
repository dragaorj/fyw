/* Idioma no endereço: ao escolher PT/EN/ES no menu, a URL passa a ter ?lang=pt|en|es (sem recarregar),
   e os links internos do site levam o idioma atual junto. Não muda nada visual. */
(function () {
  var OK = { pt: 1, en: 1, es: 1 };
  // páginas públicas do site que recebem o idioma (painel, propostas, assinatura e sites de clientes ficam de fora)
  var PAGE = /^\/(index\.html|projetos\.html|privacidade\.html|black-friday\.html|projetos\/[a-z0-9-]+\.html)?$/;
  function cur() {
    var l = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
    if (OK[l]) return l;
    try { var q = new URLSearchParams(location.search).get('lang'); if (OK[q]) return q; } catch (e) {}
    return null;
  }
  function tag(a, l) {
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(h)) return;
    var u; try { u = new URL(h, location.href); } catch (e) { return; }
    if (u.origin !== location.origin || !PAGE.test(u.pathname)) return;
    if (u.searchParams.get('lang') === l) return;
    u.searchParams.set('lang', l);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  }
  function tagAll(l) { if (!l) return; var as = document.querySelectorAll('a[href]'); for (var i = 0; i < as.length; i++) tag(as[i], l); }
  function setUrl(l) {
    try { var u = new URL(location.href); if (u.searchParams.get('lang') === l) return; u.searchParams.set('lang', l); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) {}
  }
  // troca no menu: grava ?lang no endereço e atualiza os links
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.lang button[data-lang]'); if (!b) return;
    var l = b.getAttribute('data-lang'); if (!OK[l]) return;
    setUrl(l); tagAll(l);
  });
  // links criados depois (cards, próximo projeto): marca na hora em que a pessoa vai usar
  ['pointerdown', 'mouseover', 'focusin', 'contextmenu', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { var a = e.target.closest && e.target.closest('a[href]'); var l = a && cur(); if (l) tag(a, l); }, true);
  });
  function init() { tagAll(cur()); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  addEventListener('load', init);
  // a tradução recria blocos de texto (com links dentro): remarca logo depois de cada mudança
  var queued = false;
  try {
    new MutationObserver(function () { if (queued) return; queued = true; setTimeout(function () { queued = false; init(); }, 30); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang', 'href'] });
  } catch (e) {}
})();
