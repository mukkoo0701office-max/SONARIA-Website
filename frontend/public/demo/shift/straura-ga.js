// GA4（サイト本体の components/analytics/GoogleAnalytics.tsx と同じ同意モード）。
// サイト本体は本番ビルドだけで計測するので、ここも本番のドメイン（straura.jp）でだけ読み込む。確認用ドメイン・手元のファイルでは計測しない
(function () {
  if (!/^(www\.)?straura\.jp$/.test(location.hostname)) return;
  var id = 'G-HJT4YXBKPR';
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500, region: ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IS","IE","IT","LV","LI","LT","LU","MT","NL","NO","PL","PT","RO","SK","SI","ES","SE","GB","CH"] });
  gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', id);
})();
