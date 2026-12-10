/* Fyw · prévia do link no idioma certo (Twitter/X, WhatsApp, LinkedIn etc.).
   O site traduz os textos no navegador, e os robôs de prévia não esperam por isso: só leem o HTML em português.
   Aqui, quando um desses robôs abre ?lang=en ou ?lang=es, ele recebe uma página curta com título, texto e capa no idioma.
   Pessoas e buscadores (Google, Bing) seguem direto para o site, sem nenhuma mudança. */
export const config = { matcher: ['/', '/projetos.html'] };

const ROBOS = /Twitterbot|facebookexternalhit|Facebot|WhatsApp|LinkedInBot|Slackbot|Slack-ImgProxy|Discordbot|TelegramBot|Pinterest|SkypeUriPreview|redditbot|Embedly|vkShare|Cardyb|Mastodon/i;
const SITE = 'https://fyw.com.br';
const TEXTOS = {
  en: {
    locale: 'en_US', img: '/assets/img/og-fyw-en.jpg', alt: 'Fyw: your website should sell for you',
    '/': ['Fyw · Custom websites that turn visitors into clients', 'We build custom websites, fast and ready for Google, designed to turn visitors into quote requests and booked appointments. For clinics, practices and service businesses.'],
    '/projetos.html': ['Projects · Fyw', 'All Fyw projects: websites, brands, apps and systems built from scratch, tailored to each client.']
  },
  es: {
    locale: 'es_ES', img: '/assets/img/og-fyw-es.jpg', alt: 'Fyw: tu sitio debería vender por ti',
    '/': ['Fyw · Sitios a medida que convierten visitas en clientes', 'Creamos sitios a medida, rápidos y listos para Google, pensados para convertir visitas en pedidos de presupuesto y citas agendadas. Para clínicas, consultorios y empresas de servicios.'],
    '/projetos.html': ['Proyectos · Fyw', 'Todos los proyectos de Fyw: sitios, marcas, apps y sistemas hechos desde cero, a medida para cada cliente.']
  }
};

export default function middleware(request) {
  try {
    if (!ROBOS.test(request.headers.get('user-agent') || '')) return;
    const u = new URL(request.url), lang = (u.searchParams.get('lang') || '').toLowerCase();
    if (lang !== 'en' && lang !== 'es') return; // português: a própria página já está certa
    const t = TEXTOS[lang], p = t[u.pathname];
    if (!p) return;
    const url = SITE + u.pathname + '?lang=' + lang, img = SITE + t.img;
    const og = (k, v) => '<meta property="og:' + k + '" content="' + v + '">', tw = (k, v) => '<meta name="twitter:' + k + '" content="' + v + '">';
    const html = '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><title>' + p[0] + '</title><meta name="description" content="' + p[1] + '"><link rel="canonical" href="' + url + '">' +
      og('type', 'website') + og('site_name', 'Fyw') + og('title', p[0]) + og('description', p[1]) + og('url', url) + og('locale', t.locale) +
      og('image', img) + og('image:width', '1200') + og('image:height', '630') + og('image:alt', t.alt) +
      tw('card', 'summary_large_image') + tw('title', p[0]) + tw('description', p[1]) + tw('image', img) + tw('image:alt', t.alt) +
      '</head><body><h1>' + p[0] + '</h1><p>' + p[1] + '</p></body></html>';
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'vary': 'user-agent' } });
  } catch (e) { return; } // qualquer erro: segue para a página normal
}
