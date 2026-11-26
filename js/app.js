import { HomeView } from './views/home.js';
import { DetailView } from './views/detail.js';
import { SearchView } from './views/search.js';
import { LibraryView } from './views/library.js';
import { LiveView } from './views/live.js';
import { Empty } from './components.js';
import { icon } from './icons.js';
import {
  openMoviePlayer,
  openEpisodePlayer,
  closeExistingPlayer,
} from './player.js';

const app = document.getElementById('app');
const nav = document.getElementById('mainNav');

let lastY = 0;
let ticking = false;
const THRESHOLD = 80;

window.addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const down = y > lastY;
      if (y < THRESHOLD) {
        nav.classList.remove('nav-hidden');
      } else if (down && Math.abs(y - lastY) > 5) {
        nav.classList.add('nav-hidden');
        closeBrowse();
      } else if (!down && Math.abs(y - lastY) > 5) {
        nav.classList.remove('nav-hidden');
      }
      lastY = y;
      ticking = false;
    });
    ticking = true;
  },
  { passive: true }
);

const NAV_PAGES = new Set(['home', 'library', 'search', 'browse']);
function setNav(page) {
  const show = NAV_PAGES.has(page);
  nav.classList.add('nav-overlay');
  nav.classList.toggle('nav-force-hide', !show);
  nav.classList.remove('nav-hidden');
  lastY = 0;
  document
    .querySelectorAll('.nav-link[id]')
    .forEach((el) =>
      el.classList.toggle(
        'active',
        el.id === `nav${page.charAt(0).toUpperCase() + page.slice(1)}`
      )
    );
}

let currentViewel = null;
let mountedKey = '';
function mount(el, key = '') {
  if (currentViewel && currentViewel._stop) currentViewel._stop();
  if (currentViewel) currentViewel.remove();
  currentViewel = el;
  mountedKey = key;
  app.innerHTML = '';
  app.appendChild(el);
  window.scrollTo(0, 0);
}

const browseWrap = document.getElementById('browseWrap');
const browseBtn = document.getElementById('navBrowse');

function closeBrowse() {
  browseWrap?.classList.remove('open');
}
function toggleBrowse() {
  browseWrap?.classList.toggle('open');
}

browseBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleBrowse();
});
document.addEventListener('click', (e) => {
  if (browseWrap && !browseWrap.contains(e.target)) closeBrowse();
});

document.querySelectorAll('.browse-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    closeBrowse();
    const target = btn.dataset.go;
    if (target === 'live') go('live');
    else if (target === 'movies') go('browse', { type: 'movie' });
    else if (target === 'series') go('browse', { type: 'tv' });
  });
});

const itemCache = new Map();
const back = () =>
  window.history.length > 1 ? window.history.back() : go('home');

function go(page, payload = {}) {
  let hash = '#/';
  if (page === 'detail') {
    itemCache.set(`${payload.type}_${payload.item.id}`, payload.item);
    hash = `#/${payload.type}/${payload.item.id}`;
  } else if (page === 'browse') hash = `#/browse/${payload.type}`;
  else if (page === 'search')
    hash = `#/search/${encodeURIComponent(payload.query)}`;
  else if (page === 'library') hash = '#/library';
  else if (page === 'live') hash = '#/live';

  const cur = window.location.hash || '#/';
  if (cur === hash) return route();

  if (cur.startsWith('#/search') && (page === 'search' || page === 'home')) {
    window.location.replace(hash);
  } else {
    window.location.hash = hash;
  }
}

async function mountDetail(item, type) {
  const el = await DetailView(item, type, back, (i, t) =>
    go('detail', { item: i, type: t })
  );
  mount(el, `${type}_${item.id}`);
}

async function render(page, p = {}) {
  app.dataset.page = page;
  setNav(page);
  try {
    switch (page) {
      case 'home':
        mount(
          await HomeView(
            (item, type, playNow) => {
              if (!playNow) return go('detail', { item, type });
              if (type === 'movie') openMoviePlayer(item);
              else openEpisodePlayer(item.id, 1, 1, item);
            },
            () => go('live')
          )
        );
        break;

      case 'detail':
        if (mountedKey === `${p.type}_${p.item.id}`) break;
        await mountDetail(p.item, p.type);
        break;

      case 'watch':
        if (!currentViewel) await mountDetail({ id: +p.id }, p.type);
        if (p.type === 'movie') openMoviePlayer({ id: +p.id });
        else openEpisodePlayer(+p.id, +p.s || 1, +p.e || 1);
        break;

      case 'browse': {
        const { BrowseView } = await import('./views/browse.js');
        mount(
          await BrowseView(p.type, (item, t) => go('detail', { item, type: t }))
        );
        break;
      }

      case 'search':
        mount(
          await SearchView(p.query, (item, type) =>
            go('detail', { item, type })
          )
        );
        break;

      case 'library':
        mount(LibraryView((item, type) => go('detail', { item, type })));
        break;

      case 'live':
        mount(await LiveView(back));
        break;
    }
  } catch (err) {
    mount(Empty('Something went wrong', err.message));
  }
}

function route() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/');
  const [a, b, c, d, e] = parts;

  if (a !== 'watch') closeExistingPlayer(true);

  if (!a) return render('home');
  if (a === 'live') return render('live');
  if (a === 'library') return render('library');
  if (a === 'browse' && b) return render('browse', { type: b });
  if (a === 'search') {
    const query = decodeURIComponent(parts.slice(1).join('/')).trim();
    return query ? render('search', { query }) : render('home');
  }
  if (a === 'watch' && b === 'movie' && c)
    return render('watch', { type: 'movie', id: c });
  if (a === 'watch' && b === 'tv' && c && d && e)
    return render('watch', { type: 'tv', id: c, s: d, e });
  if ((a === 'movie' || a === 'tv') && b)
    return render('detail', {
      item: itemCache.get(`${a}_${b}`) || { id: +b },
      type: a,
    });
  render('home');
}

window.addEventListener('hashchange', route);
document.getElementById('navHome')?.addEventListener('click', () => go('home'));
document
  .getElementById('navLibrary')
  ?.addEventListener('click', () => go('library'));
document.querySelector('.logo')?.addEventListener('click', (e) => {
  e.preventDefault();
  go('home');
});

let debounce;
const searchInput = document.getElementById('searchInput');
const searchForm = document.getElementById('searchForm');
const searchClear = document.getElementById('searchClear');
const searchIcon = document.getElementById('searchIcon');

document.querySelectorAll('[data-icon]').forEach((el) => {
  const name = el.dataset.icon;
  const size = +el.dataset.size || 15;
  el.innerHTML = icon(name, size);
});

if (searchClear) searchClear.innerHTML = icon('x', 14);
if (searchIcon) searchIcon.innerHTML = icon('search', 15);

searchForm?.addEventListener('click', () => {
  if (window.innerWidth <= 768) searchInput?.focus();
});

searchInput?.addEventListener('focus', () => {
  nav.classList.add('nav-searching');
});

searchInput?.addEventListener('blur', () => {
  setTimeout(() => {
    if (!searchInput.value.trim()) nav.classList.remove('nav-searching');
  }, 200);
});

searchClear?.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (searchInput) {
    searchInput.value = '';
    searchInput.focus();
  }
  searchClear.classList.remove('visible');
  if (window.location.hash.includes('search')) go('home');
});

searchInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    searchInput.value = '';
    searchInput.blur();
    nav.classList.remove('nav-searching');
    searchClear?.classList.remove('visible');
    if (window.location.hash.includes('search')) go('home');
  }
});

searchInput?.addEventListener('input', (e) => {
  clearTimeout(debounce);
  const q = e.target.value.trim();
  searchClear?.classList.toggle('visible', !!q);
  if (!q) {
    if (window.location.hash.includes('search')) go('home');
    return;
  }
  debounce = setTimeout(() => go('search', { query: q }), 300);
});

searchForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = searchInput?.value.trim();
  if (q) {
    go('search', { query: q });
  } else {
    searchClear?.classList.remove('visible');
    go('home');
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (document.querySelector('.player-overlay')) return;
  if (window.location.hash !== '#/' && window.location.hash !== '') back();
});

try {
  if (!sessionStorage.getItem('zentro-seeded')) {
    sessionStorage.setItem('zentro-seeded', '1');
    const target = window.location.hash;
    if (target && target !== '#/') {
      window.history.replaceState(null, '', '#/');
      window.history.pushState(null, '', target);
    }
  }
} catch {}

route();
