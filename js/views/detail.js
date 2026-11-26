import { api } from '../api.js';
import { img } from '../config.js';
import { mk, Loader, Card, Empty } from '../components.js';
import { icon } from '../icons.js';
import { openMoviePlayer, openEpisodePlayer } from '../player.js';
import { watchlist, progress } from '../storage.js';

const wikiCache = new Map();

function getLogoUrl(images) {
  const logos = images?.logos || [];
  const en = logos.find((l) => l.iso_639_1 === 'en') || logos[0];
  return en ? img(en.file_path, 'w500') : null;
}

async function wikiPhoto(name) {
  if (wikiCache.has(name)) return wikiCache.get(name);
  try {
    const u = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(name)}&prop=pageimages&format=json&pithumbsize=120&origin=*`;
    const d = await fetch(u).then((r) => r.json());
    const pages = d.query?.pages || {};
    const page = Object.values(pages)[0];
    const src = page?.thumbnail?.source || null;
    wikiCache.set(name, src);
    return src;
  } catch {
    wikiCache.set(name, null);
    return null;
  }
}

// onBack: go back one step, onCard: open another title's detail page
export async function DetailView(item, type, onBack, onCard) {
  const root = mk('div', 'detail-view');
  root.appendChild(Loader());

  try {
    const d = await api.detail(type, item.id);
    const title = d.title || d.name;
    const year = (d.release_date || d.first_air_date || '').slice(0, 4);
    const rating = d.vote_average?.toFixed(1);
    const runtime = d.runtime
      ? `${Math.floor(d.runtime / 60)}h ${d.runtime % 60}m`
      : d.number_of_seasons
        ? `${d.number_of_seasons} Season${d.number_of_seasons > 1 ? 's' : ''}`
        : '';
    const genres = (d.genres || [])
      .slice(0, 4)
      .map((g) => g.name)
      .join(' · ');
    const cast = (d.credits?.cast || []).slice(0, 12);
    const similar = (d.similar?.results || [])
      .filter((x) => x.poster_path)
      .slice(0, 18);
    const backdrop = img(d.backdrop_path, 'original');
    const logoUrl = getLogoUrl(d.images);
    const inWl = watchlist.has(item.id, type);
    const last = type === 'tv' ? progress.latestTv(d.id) : null;

    root.innerHTML = '';

    const back = mk('button', 'back-btn detail-back');
    back.setAttribute('aria-label', 'Go back');
    back.innerHTML = icon('chevronLeft', 20);
    back.addEventListener('click', onBack);
    root.appendChild(back);

    const hero = mk('div', 'detail-hero');
    if (backdrop) hero.style.backgroundImage = `url(${backdrop})`;
    root.appendChild(hero);

    const content = mk('div', 'detail-content');
    hero.innerHTML = '<div class="detail-hero-overlay"></div>';
    hero.appendChild(content);

    if (logoUrl) {
      content.appendChild(
        mk(
          'div',
          'detail-logo-wrap',
          `<img class="detail-logo" src="${logoUrl}" alt="${title}" decoding="async">`
        )
      );
    } else {
      content.appendChild(mk('h1', 'detail-title', title));
    }

    const metaParts = [
      rating
        ? `<span class="dc-chip gold">${icon('star', 11, { fill: 'currentColor' })} ${rating}</span>`
        : '',
      year ? `<span class="dc-chip">${year}</span>` : '',
      runtime ? `<span class="dc-chip">${runtime}</span>` : '',
      genres ? `<span class="dc-chip">${genres}</span>` : '',
    ]
      .filter(Boolean)
      .join('<span class="dc-sep">·</span>');
    if (metaParts) content.appendChild(mk('div', 'detail-chips', metaParts));

    if (d.overview) {
      const ov = mk('p', 'detail-overview');
      ov.textContent =
        d.overview.slice(0, 300) + (d.overview.length > 300 ? '…' : '');
      content.appendChild(ov);
    }

    const acts = mk('div', 'detail-actions');
    const playBtn = mk('button', 'action-btn primary');
    const playLabel = last ? `Resume S${last.s} E${last.e}` : 'Play';
    playBtn.innerHTML = `${icon('play', 16, { fill: 'currentColor', stroke: 'none' })} ${playLabel}`;
    acts.appendChild(playBtn);

    const wlBtn = mk('button', `action-btn ghost${inWl ? ' saved' : ''}`);
    wlBtn.setAttribute('aria-pressed', String(inWl));
    wlBtn.innerHTML = `${icon('bookmark', 15, { fill: inWl ? 'currentColor' : 'none' })} ${inWl ? 'Saved' : 'Watchlist'}`;
    acts.appendChild(wlBtn);

    const trailer = d.videos?.results?.find(
      (v) => v.type === 'Trailer' && v.site === 'YouTube'
    );
    if (trailer) {
      const trBtn = mk('a', 'action-btn ghost');
      trBtn.href = `https://www.youtube.com/watch?v=${trailer.key}`;
      trBtn.target = '_blank';
      trBtn.rel = 'noopener';
      trBtn.innerHTML = `${icon('play', 15)} Trailer`;
      acts.appendChild(trBtn);
    }

    if (type === 'movie') {
      const dlBtn = mk('a', 'action-btn ghost action-dl');
      dlBtn.href = `https://vidvault.ru/movie/${item.id}`;
      dlBtn.target = '_blank';
      dlBtn.rel = 'noopener';
      dlBtn.innerHTML = `${icon('download', 15)} Download`;
      acts.appendChild(dlBtn);
    }

    const imdbId = d.imdb_id || d.external_ids?.imdb_id;
    if (imdbId) {
      const imdbBtn = mk('a', 'action-btn ghost');
      imdbBtn.href = `https://www.imdb.com/title/${imdbId}/`;
      imdbBtn.target = '_blank';
      imdbBtn.rel = 'noopener';
      imdbBtn.innerHTML = `${icon('externalLink', 15)} IMDb`;
      acts.appendChild(imdbBtn);
    }

    content.appendChild(acts);

    if (type === 'movie') {
      playBtn.addEventListener('click', () => openMoviePlayer(d));
    }

    if (type === 'tv') {
      const validSeasons = (d.seasons || []).filter((s) => s.season_number > 0);
      playBtn.addEventListener('click', () =>
        openEpisodePlayer(d.id, last?.s || 1, last?.e || 1, d)
      );

      if (validSeasons.length) {
        const startS = validSeasons.some((s) => s.season_number === last?.s)
          ? last.s
          : validSeasons[0].season_number;

        const epSection = mk('div', 'detail-episodes');
        epSection.appendChild(mk('h3', 'section-heading', 'Episodes'));
        const seasonRow = mk('div', 'season-row');
        validSeasons.forEach((s) => {
          const b = mk(
            'button',
            `s-btn${s.season_number === startS ? ' active' : ''}`,
            `Season ${s.season_number}`
          );
          b.dataset.s = s.season_number;
          b.addEventListener('click', () => loadSeason(s.season_number));
          seasonRow.appendChild(b);
        });
        epSection.appendChild(seasonRow);
        const epGrid = mk('div', 'ep-grid');
        epSection.appendChild(epGrid);
        root.appendChild(epSection);

        async function loadSeason(n) {
          epSection
            .querySelectorAll('.s-btn')
            .forEach((b) => b.classList.toggle('active', +b.dataset.s === n));
          epGrid.innerHTML = '';
          epGrid.appendChild(Loader());
          try {
            const sd = await api.season(item.id, n);
            epGrid.innerHTML = '';
            (sd.episodes || []).forEach((ep) => {
              const epKey = progress.getKey(item.id, 'tv', n, ep.episode_number);
              const prog = progress.get(epKey);
              const epTitle = ep.name || `Episode ${ep.episode_number}`;
              const thumb = ep.still_path
                ? `<img src="${img(ep.still_path, 'w300')}" alt="${epTitle}" width="300" height="169" loading="lazy" decoding="async">`
                : `<div class="ep-thumb-ph">${icon('play', 18, { stroke: 'var(--muted)' })}</div>`;
              const overviewTxt =
                (ep.overview || '').slice(0, 160) +
                (ep.overview?.length > 160 ? '…' : '');
              const card = mk('div', 'ep-card ep-btn');
              card.innerHTML = `
                <div class="ep-thumb">${thumb}
                  ${prog ? `<div class="ep-prog-bar"><div style="width:${prog.p}%"></div></div>` : ''}
                  <div class="ep-play-overlay">${icon('play', 22, { fill: 'currentColor', stroke: 'none' })}</div>
                </div>
                <div class="ep-info">
                  <div class="ep-header">
                    <span class="ep-num">E${ep.episode_number}</span>
                    ${ep.runtime ? `<span class="ep-runtime">${ep.runtime}m</span>` : ''}
                    <a class="ep-download" href="https://vidvault.ru/tv/${item.id}/${n}/${ep.episode_number}" target="_blank" rel="noopener" title="Download" onclick="event.stopPropagation()">
                      ${icon('download', 13)}
                    </a>
                  </div>
                  <div class="ep-name">${ep.name || ''}</div>
                  ${overviewTxt ? `<div class="ep-overview">${overviewTxt}</div>` : ''}
                  ${prog ? `<span class="ep-time">${progress.label(epKey) || ''}</span>` : ''}
                </div>`;
              card.addEventListener('click', () =>
                openEpisodePlayer(item.id, n, ep.episode_number, d)
              );
              epGrid.appendChild(card);
            });
          } catch {
            epGrid.innerHTML = '';
            epGrid.appendChild(Empty('Failed to load episodes'));
          }
        }
        await loadSeason(startS);
      }
    }

    wlBtn.addEventListener('click', () => {
      const added = watchlist.toggle(d, type);
      wlBtn.classList.toggle('saved', added);
      wlBtn.setAttribute('aria-pressed', String(added));
      wlBtn.innerHTML = `${icon('bookmark', 15, { fill: added ? 'currentColor' : 'none' })} ${added ? 'Saved' : 'Watchlist'}`;
    });

    if (cast.length) {
      const castSection = mk('div', 'cast-section');
      castSection.appendChild(mk('h3', 'section-heading', 'Cast'));
      const castGrid = mk('div', 'cast-grid');
      castSection.appendChild(castGrid);
      root.appendChild(castSection);

      cast.forEach((c) => {
        const card = mk('div', 'cast-card');
        card.dataset.name = c.name;
        card.innerHTML = `
          <div class="cast-avatar">
            ${
              c.profile_path
                ? `<img src="${img(c.profile_path, 'w185')}" alt="${c.name}" width="185" height="278" loading="lazy" decoding="async">`
                : `<div class="cast-avatar-ph">${icon('play', 16, { stroke: 'var(--muted)' })}</div>`
            }
          </div>
          <div class="cast-info">
            <span class="cast-name">${c.name}</span>
            <span class="cast-char">${c.character || ''}</span>
          </div>`;
        castGrid.appendChild(card);
      });

      cast.forEach(async (c) => {
        if (c.profile_path) return;
        const wikiUrl = await wikiPhoto(c.name);
        if (!wikiUrl) return;
        const card = castGrid.querySelector(`[data-name="${CSS.escape(c.name)}"]`);
        if (!card) return;
        const ph = card.querySelector('.cast-avatar-ph');
        if (ph) {
          ph.outerHTML = `<img src="${wikiUrl}" alt="${c.name}" width="120" height="120" loading="lazy" decoding="async">`;
        }
      });
    }

    if (similar.length) {
      const sim = mk('div', 'similar-section');
      sim.appendChild(mk('h3', 'section-heading', 'More Like This'));
      const grid = mk('div', 'card-grid');
      similar.forEach((s) =>
        grid.appendChild(Card({ item: s, type, onClick: onCard }))
      );
      sim.appendChild(grid);
      root.appendChild(sim);
    }
  } catch (e) {
    root.innerHTML = '';
    root.appendChild(Empty('Failed to load', e.message));
  }
  return root;
}