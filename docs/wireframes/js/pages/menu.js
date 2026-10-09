// menu.js — the navigation reference pages (menu-guest/-user/-admin.html) show the mobile
// drawer already open: whenever the viewport is at burger width (<= 1024px) the drawer is
// opened, including after resizing down from the desktop layout. Above that width it is
// closed again, as js/main.js expects, so body's scroll lock never sticks on desktop.
document.addEventListener('DOMContentLoaded', () => {
  const burger = document.querySelector('.nav-burger');
  const drawer = document.querySelector('.nav-drawer');
  if (!burger || !drawer) return;

  const mobile = window.matchMedia('(max-width: 1024px)');
  // Goes through the burger's own click handler, so the backdrop, body lock and
  // aria-expanded all change exactly as they do on a real tap.
  const sync = () => {
    if (mobile.matches !== drawer.classList.contains('open')) burger.click();
  };

  sync();
  mobile.addEventListener('change', sync);
});
