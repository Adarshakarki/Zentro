import { player as provider } from './config.js';
import { mk } from './components.js';
import { icon } from './icons.js';
import { progress, history } from './storage.js';

const VIDY_ORIGIN = /^https:\/\/(www\.)?vidy\.st$/;

function trackProgress(key, itemId, type) {
  const handler = (e) => {
    if (!VIDY_ORIGIN.test(e.origin)) return;
    let d = e.data;
    if (typeof d === 'string') {
      try {
        d = JSON.parse(d);
      } catch {
        return;
      }
    }
    if (!d || typeof d !== 'object') return;
    if (d.data && typeof d.data === 'object') d = { ...d, ...d.data };
    const { event, currentTime, duration, season, episode } = d;
    if (!event) return;

    if (type === 'tv' && season && episode) {
      const h = `#/watch/tv/${itemId}/${season}/${episode}`;
      if (window.location.hash !== h) {
        window.history.replaceState(null, '', h);
        key = `tv_${itemId}_s${season}_e${episode}`;
      }
    }

    if (
      ['play', 'pause', 'ended', 'seeked', 'timeupdate'].includes(event) &&
      currentTime > 5
    ) {
      progress.set(key, {
        t: Math.floor(currentTime),
        d: Math.floor(duration || 0),
        p: duration ? +((currentTime / duration) * 100).toFixed(1) : 0,
      });
    }
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}

export function closeExistingPlayer(skipHistory = false) {
  const existing = document.querySelector('.player-overlay');
  if (existing && existing._close) existing._close(null, skipHistory);
  else existing?.remove();
}

export function openPlayer(src, progressKey, itemId, type) {
  closeExistingPlayer(true);

  const overlay = mk('div', 'player-overlay');
  const closeBtn = mk('button', 'player-close', icon('x', 20));
  closeBtn.setAttribute('aria-label', 'Close player');
  const iframe = document.createElement('iframe');

  iframe.style.border = 'none';
  iframe.allowFullscreen = true;
  iframe.setAttribute(
    'allow',
    'encrypted-media; autoplay *; fullscreen *; picture-in-picture *'
  );
  iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');

  iframe.onload = () => setTimeout(() => iframe.focus(), 100);

  const onFsChange = () => {
    if (!document.fullscreenElement) window.focus();
  };
  document.addEventListener('fullscreenchange', onFsChange);

  overlay.addEventListener('mousedown', (e) => {
    if (e.target !== closeBtn) setTimeout(() => iframe.focus(), 0);
  });

  iframe.src = src;
  overlay.append(iframe, closeBtn);
  document.body.appendChild(overlay);

  const cleanupProgress = progressKey
    ? trackProgress(progressKey, itemId, type)
    : () => {};

  const close = (e, skipHistory = false) => {
    if (e && e.stopPropagation) e.stopPropagation();
    cleanupProgress();
    iframe.src = '';
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('fullscreenchange', onFsChange);
    if (skipHistory) return;
    if (overlay._pushed) {
      window.history.back();
    } else if (itemId && type) {
      window.location.replace(`#/${type}/${itemId}`);
    }
  };
  overlay._close = close;

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        close();
      }
      return;
    }

    const playerKeys = [
      ' ',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'f',
      'm',
    ];
    if (playerKeys.includes(e.key.toLowerCase()) || e.key.startsWith('Arrow')) {
      if (document.activeElement !== iframe) iframe.focus();
      if (
        [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      )
        e.preventDefault();
    } else if (e.key !== 'Tab' && document.activeElement !== iframe) {
      iframe.focus();
    }
  };

  closeBtn.onclick = (e) => close(e);
  document.addEventListener('keydown', onKey);
  return overlay;
}

export function openMoviePlayer(item) {
  if (!item?.id) return;

  const key = `movie_${item.id}`;
  const hash = `#/watch/movie/${item.id}`;
  const pushed = window.location.hash !== hash;
  if (pushed) window.location.hash = hash;
  if (document.querySelector('.player-overlay')?._id === key) return;

  history.add(item, 'movie');
  const saved = progress.get(key);
  const opts = saved?.t > 10 ? { progress: saved.t } : {};
  const ov = openPlayer(provider.movie(item.id, opts), key, item.id, 'movie');
  ov._id = key;
  ov._pushed = pushed;
}

export function openEpisodePlayer(itemId, s, e, item) {
  if (!itemId) return;

  const key = `tv_${itemId}_s${s}_e${e}`;
  const hash = `#/watch/tv/${itemId}/${s}/${e}`;
  const pushed = window.location.hash !== hash;
  if (pushed) window.location.hash = hash;
  if (document.querySelector('.player-overlay')?._id === key) return;

  if (item) history.add(item, 'tv', { season_number: s, episode_number: e });
  const saved = progress.get(key);
  const opts = saved?.t > 10 ? { progress: saved.t } : {};
  const ov = openPlayer(provider.tv(itemId, s, e, opts), key, itemId, 'tv');
  ov._id = key;
  ov._pushed = pushed;
}

export function openLivePlayer(url, title) {
  closeExistingPlayer(true);

  const overlay = mk('div', 'player-overlay');
  const closeBtn = mk('button', 'player-close', icon('x', 20));
  closeBtn.setAttribute('aria-label', 'Close player');
  const video = document.createElement('video');
  const loading = mk(
    'div',
    'live-fs-loading',
    `<div class="spin-ring"><div></div><div></div><div></div><div></div></div><span>Connecting...</span>`
  );
  const info = mk('div', 'live-fs-info');
  const titleEl = mk('span', 'live-fs-title');
  titleEl.textContent = title || '';
  info.appendChild(titleEl);
  const hideInfo = setTimeout(() => info.classList.add('hide'), 3000);

  video.controls = true;
  video.autoplay = true;
  video.playsInline = true;

  overlay.append(video, closeBtn, loading, info);
  document.body.appendChild(overlay);

  const onFsChange = () => {
    if (!document.fullscreenElement) window.focus();
  };
  document.addEventListener('fullscreenchange', onFsChange);
  window.history.pushState({ livePlayer: true }, '');
  overlay._pushed = true;
  const onPop = () => close(null, true);
  window.addEventListener('popstate', onPop);

  const close = (e, skipHistory = false) => {
    if (e && e.stopPropagation) e.stopPropagation();
    window.removeEventListener('popstate', onPop);
    clearTimeout(hideInfo);
    if (video._hls) video._hls.destroy();
    video.pause();
    video.src = '';
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('fullscreenchange', onFsChange);
    // closed with X / Esc: remove the entry we added
    if (!skipHistory && overlay._pushed) window.history.back();
  };

  overlay._close = close;

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        close();
      }
      return;
    }
    if (
      [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
    ) {
      e.preventDefault();
    }
  };

  closeBtn.onclick = close;
  document.addEventListener('keydown', onKey);

  const showError = (msg = 'Stream unavailable. Try another channel.') => {
    loading.innerHTML = `<span>${msg}</span>`;
    if (!loading.isConnected) overlay.appendChild(loading);
  };

  const initHls = () => {
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      video.oncanplay = () => loading.remove();
      video.onerror = () => showError();
    } else if (window.Hls?.isSupported()) {
      const hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        loading.remove();
        video.play().catch(() => {});
      });
      hls.on(window.Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          hls.destroy();
          video._hls = null;
          showError();
        }
      });
      video._hls = hls;
    } else {
      showError('HLS not supported in this browser');
    }
  };

  if (window.Hls) {
    initHls();
  } else {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.7/hls.min.js';
    s.onload = initHls;
    document.head.appendChild(s);
  }
}
