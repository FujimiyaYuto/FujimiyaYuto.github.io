const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('header')) setMenu(false);
});
const art = document.querySelectorAll('.art');
const filters = document.querySelectorAll('[data-filter]');
for (const button of filters) {
  button.addEventListener('click', () => {
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter === button));
    for (const item of art) item.hidden = !!button.dataset.filter && item.dataset.category !== button.dataset.filter;
  });
}
const dialog = document.querySelector('dialog');
if (dialog) {
  for (const item of art) {
    item.addEventListener('click', () => {
      const img = dialog.querySelector('img');
      img.src = item.dataset.img;
      img.alt = item.dataset.alt;
      dialog.querySelector('p').textContent = item.querySelector('h3').textContent;
      dialog.showModal();
    });
  }
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    }
  });
}
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('appear');
        observer.unobserve(entry.target);
      }
    }
  });
  document.querySelectorAll('.tile').forEach(tile => observer.observe(tile));
}
