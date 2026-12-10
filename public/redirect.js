// The site lives on sarkari-sajha.com: send visitors of old/alternate hosts there.
// A file instead of an inline script so the Content-Security-Policy can forbid inline scripts.
(function (l) {
  if (/\.workers\.dev$/.test(l.hostname) || l.hostname === 'www.sarkari-sajha.com')
    l.replace('https://sarkari-sajha.com' + l.pathname + l.search + l.hash);
})(location);
