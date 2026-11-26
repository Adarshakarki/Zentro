import { mk, Loader, Empty } from '../components.js';
import { icon } from '../icons.js';
import { openLivePlayer } from '../player.js';

const API = 'https://iptv-org.github.io/api';

/* Curated channels (20 per tab). Each pick is ['channelId@feed', 'Label'].
   The ids/feeds were checked against the iptv-org data. The feed part is optional
   and picks the right version of a channel (e.g. English vs Arabic Al Jazeera). */
const CATEGORIES = [
  {
    id: 'sports',
    label: 'Sports',
    picks: [
      ['RedBullTV.at@US', 'Red Bull TV'],
      ['CBSSportsHQ.us@SD', 'CBS Sports HQ'],
      ['CBSSportsGolazoNetwork.us@SD', 'CBS Sports Golazo'],
      ['beINSPORTSXTRA.us@SD', 'beIN Sports Xtra'],
      ['SportsGrid.us@SD', 'SportsGrid'],
      ['FightNetwork.ca@SD', 'Fight Network'],
      ['TennisChannel.us@SD', 'Tennis Channel'],
      ['FIFAPlus.uk@English', 'FIFA+'],
      ['Stadium.us@SD', 'Stadium'],
      ['FuboSportsNetwork.us@SD', 'Fubo Sports'],
      ['WorldPokerTour.us@US', 'World Poker Tour'],
      ['PGATour.us@SD', 'PGA Tour'],
      ['MonsterJam.us@SD', 'Monster Jam'],
      ['RallyTV.us@SD', 'Rally TV'],
      ['PFLMMA.us@SD', 'PFL MMA'],
      ['NBCSportsNOW.us@SD', 'NBC Sports NOW'],
      ['RacerNetwork.us@SD', 'Racer Network'],
      ['CricketGold.au@SD', 'Cricket Gold'],
      ['WillowSports.us@SD', 'Willow Sports'],
      ['NHRATV.us@SD', 'NHRA TV'],
    ],
  },
  {
    id: 'news',
    label: 'News',
    picks: [
      ['AlJazeera.qa@English', 'Al Jazeera English'],
      ['DW.de@English', 'DW News'],
      ['France24.fr@English', 'France 24'],
      ['EuronewsEnglish.fr@SD', 'Euronews'],
      ['BloombergTV.us@US', 'Bloomberg TV'],
      ['CBSNews247.us@SD', 'CBS News 24/7'],
      ['ABCNewsLive.us@SD', 'ABC News Live'],
      ['NBCNewsNOW.us@SD', 'NBC News NOW'],
      ['SkyNews.ie@SD', 'Sky News'],
      ['BBCNews.uk@NorthAmerica', 'BBC News'],
      ['CGTN.cn@SD', 'CGTN'],
      ['ReutersTV.us@SD', 'Reuters Now'],
      ['NewsmaxTV.us@SD', 'Newsmax'],
      ['ScrippsNews.us@SD', 'Scripps News'],
      ['LiveNOWfromFOX.us@SD', 'LiveNOW from FOX'],
      ['USATODAY.us@SD', 'USA TODAY'],
      ['CBCNewsNetwork.ca@SD', 'CBC News Network'],
      ['Newsy.us@SD', 'Newsy'],
      ['CheddarNews.us@SD', 'Cheddar News'],
      ['TRTWorld.tr@SD', 'TRT World'],
    ],
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    picks: [
      ['Tastemade.us@US', 'Tastemade'],
      ['Docurama.us@SD', 'Docurama'],
      ['FailArmy.us@US', 'FailArmy'],
      ['FunnyAF.us@SD', 'Funny AF'],
      ['Baywatch.us@US', 'Baywatch'],
      ['PlutoTVComedy.us@US', 'Pluto TV Comedy'],
      ['PlutoTVGameShows.us@SD', 'Pluto TV Game Shows'],
      ['ComedyCentralPlutoTV.us@US', 'Comedy Central'],
      ['MTVPlutoTV.us@US', 'MTV'],
      ['NickelodeonPlutoTV.us', 'Nickelodeon'],
      ['PeopleAreAwesome.us@SD', 'People Are Awesome'],
      ['XploreTV.us@SD', 'Xplore TV'],
      ['WipeoutXtra.us@SD', 'Wipeout Xtra'],
      ['BounceXL.us@SD', 'Bounce XL'],
      ['BestofDrPhil.us@SD', 'Best of Dr. Phil'],
      ['GameShowCentral.us@SD', 'Game Show Central'],
      ['Buzzr.us@SD', 'Buzzr'],
      ['EntertainmentTonight.us@SD', 'Entertainment Tonight'],
      ['TMZ.us@SD', 'TMZ'],
      ['ThePriceIsRightTheBarkerEra.us@SD', 'The Price Is Right'],
    ],
  },
  {
    id: 'movies',
    label: 'Movies',
    picks: [
      ['MovieSphere.us@US', 'MovieSphere'],
      ['MidnightPulp.us@SD', 'Midnight Pulp'],
      ['MaverickBlackCinema.us@SD', 'Maverick Black Cinema'],
      ['Cinevault80s.us@SD', 'Cinevault 80s'],
      ['CinevaultWesterns.us@SD', 'Cinevault Westerns'],
      ['FilmRiseWestern.us@SD', 'FilmRise Westerns'],
      ['PlutoTVActionMovies.us', 'Pluto TV Action'],
      ['PlutoTVCultFilms.us@US', 'Pluto TV Cult Films'],
      ['PlutoTVHorror.us', 'Pluto TV Horror'],
      ['ScaresbyShudder.us@SD', 'Scares by Shudder'],
      ['Runtime.us@SD', 'Runtime'],
      ['OuterSphere.us@SD', 'OuterSphere'],
      ['MyTimeMovieNetworkEast.us@SD', 'MyTime Movie Network'],
      ['HallmarkMoviesMore.us@SD', 'Hallmark Movies & More'],
      ['ARTFLIXMovieClassics.us@SD', 'ARTFLIX Classics'],
      ['SonyMovies.us@SD', 'Sony Movies'],
      ['PlutoTVSciFi.us@US', 'Pluto TV Sci-Fi'],
      ['PlutoTVWesterns.us@US', 'Pluto TV Westerns'],
      ['PlutoTVThrillers.us@US', 'Pluto TV Thrillers'],
      ['PlutoTVRomance.us@US', 'Pluto TV Romance'],
    ],
  },
  {
    id: 'music',
    label: 'Music',
    picks: [
      ['Vevo2K.us@SD', 'Vevo 2000s'],
      ['Vevo70s.us@SD', "Vevo '70s"],
      ['Vevo80s.us@SD', "Vevo '80s"],
      ['Vevo90s.us@SD', "Vevo '90s"],
      ['VevoPop.us@SD', 'Vevo Pop'],
      ['VevoHipHop.us@SD', 'Vevo Hip Hop'],
      ['VevoCountry.us@SD', 'Vevo Country'],
      ['QwestTV.fr@SD', 'Qwest TV'],
      ['MTVBiggestPop.us@US', 'MTV Biggest Pop'],
      ['VevoRetroRock.us@SD', 'Vevo Retro Rock'],
      ['VevoRB.us@SD', 'Vevo R&B'],
      ['VevoTrueSchoolHipHop.us@SD', 'Vevo True School'],
      ['TheCountryNetwork.us@SD', 'The Country Network'],
      ['StingrayDJAZZ.ca@SD', 'Stingray DJAZZ'],
      ['NEWKPOP.us@SD', 'New K-Pop'],
      ['CaliforniaMusicChannel.us@SD', 'California Music'],
      ['30AMusic.us@SD', '30A Music'],
      ['StingraySmoothJazz.ca@SD', 'Stingray Smooth Jazz'],
      ['StingrayRockAlternative.ca@SD', 'Stingray Alt Rock'],
      ['StingrayNothinBut90s.ca@SD', "Stingray Nothin' But 90s"],
    ],
  },
];

// channel names are our own, but keep innerHTML safe anyway
const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// stable color per channel for the thumbnail gradient
const hueOf = (name) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/* ---------- data ---------- */

const BAD = /geo-?blocked|not 24\/7/i;
let _cache = null;

async function loadData() {
  if (_cache) return _cache;

  const [streams, logos] = await Promise.all([
    fetch(`${API}/streams.json`).then((r) => r.json()),
    fetch(`${API}/logos.json`).then((r) => r.json()),
  ]);

  // http streams are blocked as mixed content on an https site
  const secure = window.location.protocol === 'https:';

  const byChannel = {};
  for (const s of streams) {
    if (s.channel && s.url) (byChannel[s.channel] ||= []).push(s);
  }

  const logoMap = {};
  for (const l of logos) {
    if (!l.channel || !l.url) continue;
    const tags = l.tags || [];
    const score =
      (tags.includes('light') || tags.includes('white') ? 10 : 0) +
      (tags.includes('horizontal') ? 5 : 0) +
      (tags.includes('transparent') ? 2 : 0);
    if (!logoMap[l.channel] || score > logoMap[l.channel].score) {
      logoMap[l.channel] = {
        score,
        url: `https://wsrv.nl/?url=${encodeURIComponent(l.url)}&w=160&fit=contain&output=webp`,
      };
    }
  }

  // up to 4 backup streams per channel, best first
  function candidates(id, feed) {
    let list = byChannel[id] || [];
    const sameFeed = feed ? list.filter((s) => s.feed === feed) : list;
    if (sameFeed.length) list = sameFeed; // if the feed field doesn't match, use the whole channel
    if (secure) list = list.filter((s) => s.url.startsWith('https:'));

    const bad = (s) => (BAD.test(`${s.title || ''} ${s.label || ''}`) ? 1 : 0);
    const https = (s) => (s.url.startsWith('https:') ? 1 : 0);
    const q = (s) => parseInt(s.quality, 10) || 0;
    list = [...list].sort((a, b) => bad(a) - bad(b) || https(b) - https(a) || q(b) - q(a));
    return [...new Set(list.map((s) => s.url))].slice(0, 4);
  }

  const missing = [];
  const categories = CATEGORIES.map((cat) => ({
    id: cat.id,
    label: cat.label,
    channels: cat.picks
      .map(([key, name]) => {
        const [id, feed] = key.split('@');
        const list = candidates(id, feed);
        if (!list.length) {
          missing.push(key);
          return null;
        }
        return { key, name, logo: logoMap[id]?.url || null, streams: list, stream: list[0] };
      })
      .filter(Boolean),
  }));

  if (missing.length) console.info('[live] no usable stream for:', missing.join(', '));

  _cache = categories;
  return _cache;
}

/* ---------- ping ----------
   A channel counts as "working" if one of its streams returns a real HLS
   manifest to a browser fetch. That is also exactly what hls.js needs, so
   streams blocked by CORS correctly show red. */

async function manifestOk(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: 'no-store' });
    if (!res.ok || !res.body) return false;
    const reader = res.body.getReader();
    const { value } = await reader.read();
    reader.cancel().catch(() => {});
    const head = new TextDecoder().decode(value || new Uint8Array());
    return head.trimStart().startsWith('#EXTM3U');
  } catch {
    return false;
  }
}

const MAX_PARALLEL = 6;
let active = 0;
const queue = [];

function pump() {
  while (active < MAX_PARALLEL && queue.length) {
    const job = queue.shift();
    active++;
    job().finally(() => {
      active--;
      pump();
    });
  }
}

function enqueue(fn) {
  return new Promise((resolve) => {
    queue.push(() => fn().then(resolve));
    pump();
  });
}

const statusCache = new Map(); // channel key -> Promise<boolean>

function check(ch) {
  if (!statusCache.has(ch.key)) {
    statusCache.set(
      ch.key,
      enqueue(async () => {
        for (const url of ch.streams) {
          if (await manifestOk(url)) {
            ch.stream = url; // play the one that answered
            return true;
          }
        }
        return false;
      })
    );
  }
  return statusCache.get(ch.key);
}

/* ---------- view ---------- */

export async function LiveView(onBack) {
  const root = mk('div', 'live-view');

  const back = mk('button', 'back-btn');
  back.setAttribute('aria-label', 'Go back');
  back.innerHTML = icon('chevronLeft', 20);
  back.addEventListener('click', onBack);
  root.appendChild(back);

  root.appendChild(
    mk(
      'div',
      'live-heading',
      `<h1 class="live-title">Live TV</h1>
       <p class="live-sub">Click a channel to watch. A green dot means the stream is responding.</p>`
    )
  );

  const tabs = mk('div', 'live-cats');
  root.appendChild(tabs);

  const area = mk('div', 'live-ch-area');
  root.appendChild(area);

  let categories = null;

  function renderCategory(catId) {
    tabs
      .querySelectorAll('.live-cat-btn')
      .forEach((b) => b.classList.toggle('active', b.dataset.cat === catId));
    area.innerHTML = '';

    const channels = categories.find((c) => c.id === catId)?.channels || [];
    if (!channels.length) {
      area.appendChild(Empty('No channels in this category'));
      return;
    }

    const grid = mk('div', 'ch-grid');
    channels.forEach((ch) => {
      const card = mk('div', 'ch-card');
      card.style.setProperty('--h', hueOf(ch.name));
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `Watch ${ch.name}`);

      // thumbnail: logo on a per-channel gradient, falls back to the first letter
      const thumb = mk('div', 'ch-thumb');
      const initial = () => mk('span', 'ch-initial', esc(ch.name.charAt(0)));
      if (ch.logo) {
        const im = document.createElement('img');
        im.src = ch.logo;
        im.alt = '';
        im.width = 160;
        im.height = 90;
        im.loading = 'lazy';
        im.decoding = 'async';
        im.addEventListener('error', () => im.replaceWith(initial()));
        thumb.appendChild(im);
      } else {
        thumb.appendChild(initial());
      }
      const dot = mk('span', 'ch-dot');
      dot.dataset.state = 'pending';
      dot.title = 'Checking…';
      const play = mk('span', 'ch-play', icon('play', 18, { fill: 'currentColor', stroke: 'none' }));
      thumb.append(dot, play);

      card.append(thumb, mk('div', 'ch-name', esc(ch.name)));

      const open = () => openLivePlayer(ch.stream, ch.name);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
      grid.appendChild(card);

      check(ch).then((ok) => {
        dot.dataset.state = ok ? 'up' : 'down';
        dot.title = ok ? 'Working' : 'Not responding';
        card.dataset.state = ok ? 'up' : 'down';
      });
    });
    area.appendChild(grid);
  }

  area.appendChild(Loader('Loading channels…'));

  try {
    categories = await loadData();
    area.innerHTML = '';

    const available = categories.filter((c) => c.channels.length);
    if (!available.length) {
      area.appendChild(Empty('No channels found'));
      return root;
    }

    available.forEach(({ id, label }, i) => {
      const b = mk('button', `live-cat-btn cat-${id}${i === 0 ? ' active' : ''}`, label);
      b.dataset.cat = id;
      b.addEventListener('click', () => renderCategory(id));
      tabs.appendChild(b);
    });

    renderCategory(available[0].id);
  } catch (e) {
    area.innerHTML = '';
    area.appendChild(Empty('Failed to load channels', e.message));
  }

  return root;
}