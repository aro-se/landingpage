document.querySelectorAll('.keyword-toggle').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var item = btn.closest('.keyword-item');
    var expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!expanded));
    item.classList.toggle('is-open', !expanded);
  });
});

document.querySelectorAll('.timeline-toggle').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var item = btn.closest('.timeline-item');
    var expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!expanded));
    item.classList.toggle('is-open', !expanded);

    var logo = btn.querySelector('.timeline-logo');
    logo.classList.remove('pop');
    void logo.offsetWidth;
    logo.classList.add('pop');
  });
});

// the address is stored reversed and only assembled in the browser,
// so simple scrapers reading the raw HTML never see it
document.querySelectorAll('.js-mail').forEach(function (link) {
  var addr = link.getAttribute('data-m').split('').reverse().join('');
  link.href = 'mailto:' + addr;
  link.title = addr;
  link.removeAttribute('data-m');
});
