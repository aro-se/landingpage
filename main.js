// the address is stored backwards and only turned around in the browser,
// so simple scrapers reading the raw HTML never see it
for (const link of document.querySelectorAll('.js-mail')) {
  const address = [...link.dataset.m].reverse().join('');
  link.href = `mailto:${address}`;
  link.textContent = address;
  link.removeAttribute('data-m');
}

// see boot.js; if the cloud cannot start after all, fall back to the still page
const page = document.documentElement;
if (page.classList.contains('cloud')) {
  const standStill = () => page.classList.remove('cloud');
  import('./cloud.js')
    .then(({ startCloud }) => { if (!startCloud(document.getElementById('cloud'))) standStill(); })
    .catch(standStill);
}
