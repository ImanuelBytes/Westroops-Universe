const languagePicker = document.querySelector('.language-picker');
const languageFlags = [...languagePicker.querySelectorAll('[data-language]')];
const socialDock = document.querySelector('.social-dock');
const censusDialog = document.querySelector('.census-dialog');
let language = 'en';
try {
  const preference = localStorage.getItem('westroops-language');
  if (Object.hasOwn(languages, preference)) language = preference;
} catch {
  // Language switching still works when browser storage is unavailable.
}

function t(key, values = {}) {
  const row = Object.hasOwn(strings, key) ? strings[key] : [];
  const message = row[languages[language].column] ?? row[0] ?? key ?? '';
  return message.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
}

for (const disclosure of [languagePicker, socialDock]) {
  document.addEventListener('click', event => {
    if (!disclosure.contains(event.target)) disclosure.open = false;
  });
  disclosure.addEventListener('keydown', event => {
    if (event.key === 'Escape' && disclosure.open) {
      event.stopPropagation();
      disclosure.open = false;
      disclosure.querySelector('summary').focus({preventScroll: true});
    }
  });
}
socialDock.addEventListener('click', event => {
  if (event.target.closest('a')) {
    socialDock.open = false;
    socialDock.querySelector('summary').focus({preventScroll: true});
  }
});

const newcomerButton = document.querySelector('.newcomer-button');
newcomerButton.addEventListener('click', () => {
  const frame = document.createElement('iframe');
  frame.title = t('censusTitle');
  frame.src = './sensus.html?lang=' + language;
  censusDialog.querySelector('.census-frame').replaceChildren(frame);
  censusDialog.showModal();
});
censusDialog.querySelector('[data-census-close]').addEventListener('click', () => censusDialog.close());
censusDialog.addEventListener('close', () => {
  if (!censusDialog.open) censusDialog.querySelector('.census-frame').replaceChildren();
});

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const header = document.querySelector('.site-header');
const menu = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');
const mobileNav = window.matchMedia('(max-width: 820px)');

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', t(open ? 'closeMenu' : 'openMenu'));
  document.body.classList.toggle('menu-open', open);
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
header.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
mainNav.addEventListener('click', event => {
  if (mobileNav.matches && event.target.closest('a')) {
    document.querySelector(event.target.closest('a').hash)?.focus({preventScroll: true});
  }
});
document.querySelectorAll('main section[id]').forEach(section => section.tabIndex = -1);
mobileNav.addEventListener('change', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
const repaintHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
window.addEventListener('scroll', repaintHeader, { passive: true });
repaintHeader();

function makeImage(src, alt, lazy = true) {
  const image = new Image();
  image.alt = alt;
  image.decoding = 'async';
  if (lazy) image.loading = 'lazy';
  image.src = src;
  return image;
}

const hero = document.querySelector('.hero-media');
const heroPhoto = makeImage(heroMedia.photo, t(heroMedia.alt), false);
heroPhoto.fetchPriority = 'high';
hero.append(heroPhoto);

function mountHeroVideo(videoId) {
  if (location.protocol === 'file:') return;
  const section = document.querySelector('.hero');
  const sound = document.querySelector('.hero-sound');
  let player;
  let audioEnabled = true;
  let visible = section.getBoundingClientRect().bottom > header.offsetHeight;
  let retryTimer;
  let revealTimer;

  function hideVideo() {
    clearTimeout(revealTimer);
    hero.classList.remove('has-video');
    sound.hidden = true;
  }

  function applyAudio() {
    if (audioEnabled) player.unMute();
    else player.mute();
    sound.dataset.i18nLabel = audioEnabled ? 'mute' : 'unmute';
    sound.setAttribute('aria-label', t(sound.dataset.i18nLabel));
    sound.classList.toggle('sound-muted', !audioEnabled);
  }

  function playMuted() {
    clearTimeout(retryTimer);
    if (!player || !visible || motion.matches || !audioEnabled) return;
    audioEnabled = false;
    applyAudio();
    player.playVideo();
  }

  function updatePlayback() {
    if (!player) return;
    clearTimeout(retryTimer);
    if (!visible || motion.matches) {
      player.pauseVideo();
      hideVideo();
      return;
    }
    applyAudio();
    player.playVideo();
    if (audioEnabled) {
      retryTimer = setTimeout(() => {
        if ([YT.PlayerState.UNSTARTED, YT.PlayerState.CUED, YT.PlayerState.PAUSED].includes(player.getPlayerState())) playMuted();
      }, 1200);
    }
  }

  sound.addEventListener('click', () => {
    audioEnabled = !audioEnabled;
    applyAudio();
    if (player.getPlayerState() !== YT.PlayerState.PLAYING) updatePlayback();
  });
  motion.addEventListener('change', updatePlayback);
  new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    updatePlayback();
  }, {rootMargin: `-${header.offsetHeight}px 0px 0px 0px`}).observe(section);

  window.onYouTubeIframeAPIReady = () => {
    const embed = new URL('https://www.youtube.com/embed/' + videoId);
    embed.search = new URLSearchParams({
      enablejsapi: '1',
      origin: location.origin,
      playsinline: '1',
      controls: '0',
      cc_load_policy: '0',
      disablekb: '1',
      fs: '0',
      rel: '0',
    });
    const frame = document.createElement('iframe');
    frame.className = 'hero-video';
    frame.dataset.i18nTitle = 'heroVideo';
    frame.title = t('heroVideo');
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.allow = 'autoplay; encrypted-media';
    frame.src = embed.href;
    hero.append(frame);
    new YT.Player(frame, {
      events: {
        onReady({target}) {
          player = target;
          updatePlayback();
        },
        onStateChange({data}) {
          if (data === YT.PlayerState.PLAYING) {
            clearTimeout(retryTimer);
            if (!visible || motion.matches) {
              updatePlayback();
              return;
            }
            applyAudio();
            if (!hero.classList.contains('has-video')) {
              clearTimeout(revealTimer);
              // Keep the cover up while YouTube displays its transient startup controls.
              revealTimer = setTimeout(() => {
                if (visible && player.getPlayerState() === YT.PlayerState.PLAYING) {
                  hero.classList.add('has-video');
                  sound.hidden = false;
                }
              }, 2700);
            }
          } else if (data === YT.PlayerState.PAUSED) {
            hideVideo();
          } else if (data === YT.PlayerState.ENDED && visible && !motion.matches) {
            hideVideo();
            player.seekTo(0, true);
            updatePlayback();
          }
        },
        onApiChange({target}) {
          // Some player builds expose caption track selection in the iframe API.
          if (target.getOptions('captions')?.includes('track') && target.getOption('captions', 'track')?.languageCode) {
            target.setOption('captions', 'track', {});
          }
        },
        onAutoplayBlocked: playMuted,
        onError() {
          clearTimeout(retryTimer);
          hideVideo();
          player = null;
        },
      },
    });
  };
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.append(api);
}

mountHeroVideo(heroMedia.youtubeId);

const activityGroups = document.querySelector('#daftar-kegiatan');
function renderEvents() {
  const groups = kegiatanKategori.map(category => {
    const section = document.createElement('section');
    section.className = 'activity-group';
    const title = document.createElement('h3');
    title.textContent = t(category.label);
    const track = document.createElement('div');
    track.className = 'event-track';
    track.append(...category.kegiatan.map(makeActivityCard));
    section.append(title, track);
    if (category.id === 'sports') renderDocumentation(memoriSports, section, 'h4');
    return section;
  });
  activityGroups.replaceChildren(...groups);
}

function makeActivityCard(event) {
  const card = document.createElement('article');
  card.className = 'event';
  const art = document.createElement('div');
  art.className = 'event-art';
  if (event.photo) {
    art.append(makeImage(event.photo, t(event.alt)));
  } else {
    art.classList.add('poster', 'poster-' + event.poster);
    art.setAttribute('aria-hidden', 'true');
    for (const word of event.display) {
      const line = document.createElement('span');
      line.textContent = t(word);
      art.append(line);
    }
  }

  const info = document.createElement('div');
  info.className = 'event-info';
  const heading = document.createElement('h4');
  heading.textContent = t(event.title);
  info.append(heading);
  if (event.schedule) {
    const schedule = document.createElement('p');
    schedule.className = 'schedule';
    schedule.textContent = t(event.schedule, {time: t('serviceTime')});
    info.append(schedule);
  }
  const description = document.createElement('p');
  description.textContent = t(event.description);
  info.append(description);
  const details = document.createElement('button');
  details.type = 'button';
  details.className = 'event-open';
  details.textContent = t('details');
  details.setAttribute('aria-label', t('activityDetails', {name: heading.textContent}));
  details.setAttribute('aria-haspopup', 'dialog');
  details.addEventListener('click', () => openEvent(event));
  info.append(details);
  card.append(art, info);
  return card;
}

const upcomingTrack = document.querySelector('#upcoming-activities');
const upcomingStatus = document.querySelector('#upcoming-status');
let upcoming = [];
let upcomingState = 'upcomingLoading';

function renderUpcoming() {
  const [activity] = upcoming;
  upcomingStatus.hidden = Boolean(activity);
  upcomingStatus.textContent = t(upcomingState);
  if (!activity) {
    upcomingTrack.replaceChildren();
    return;
  }
  const locale = languages[language].tag;
  const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'});
  const dayFormat = new Intl.DateTimeFormat(locale, {day: 'numeric', timeZone: 'UTC'});
  const monthYearFormat = new Intl.DateTimeFormat(locale, {month: 'short', year: 'numeric', timeZone: 'UTC'});
  const card = document.createElement('details');
  card.className = 'upcoming-card';
  card.open = upcomingTrack.firstElementChild?.open ?? false;
  const summary = document.createElement('summary');
  const title = document.createElement('span');
  title.className = 'upcoming-title';
  title.textContent = activity.title;
  const date = document.createElement('time');
  date.dateTime = activity.date;
  const instant = new Date(activity.date + 'T00:00:00Z');
  date.setAttribute('aria-label', dateFormat.format(instant));
  const day = document.createElement('strong');
  day.textContent = dayFormat.format(instant);
  const month = document.createElement('small');
  month.textContent = monthYearFormat.format(instant);
  date.append(day, month);
  summary.append(date, title);
  const details = document.createElement('div');
  details.className = 'upcoming-details';
  for (const [label, value] of [['', activity.description], ['activityPic', activity.pic], ['activityKhadim', activity.khadim]]) {
    if (!value) continue;
    const field = document.createElement('p');
    field.textContent = label ? t(label) + ' · ' + value : value;
    details.append(field);
  }
  if (details.childElementCount) {
    card.append(summary, details);
    upcomingTrack.replaceChildren(card);
  } else {
    const entry = document.createElement('article');
    entry.className = 'upcoming-static';
    entry.append(date, title);
    upcomingTrack.replaceChildren(entry);
  }
}

async function loadUpcoming() {
  try {
    const response = await fetch('/api/activities');
    if (!response.ok) throw Error('Schedule unavailable');
    const {activities} = await response.json();
    if (!Array.isArray(activities)) throw Error('Invalid schedule');
    upcoming = activities.slice(0, 1);
    upcomingState = 'upcomingEmpty';
  } catch {
    upcomingState = 'upcomingUnavailable';
  }
  renderUpcoming();
}

const eventDialog = document.querySelector('.event-dialog');
const eventTitle = eventDialog.querySelector('#event-title');
const eventCopy = eventDialog.querySelector('#event-copy');
const eventSchedule = eventDialog.querySelector('#event-schedule');
const extraTitle = eventDialog.querySelector('#event-extra-title');
const extraContent = eventDialog.querySelector('#event-extra-content');
const eventExtra = eventDialog.querySelector('.event-extra');
const archiveYears = eventDialog.querySelector('.archive-years');
const extraControls = eventExtra.querySelector('.controls');
const extraPrevious = eventDialog.querySelector('[data-extra-prev]');
const extraNext = eventDialog.querySelector('[data-extra-next]');
const replay = eventDialog.querySelector('.service-replay');
const replayPlayer = replay.querySelector('.service-player');
let extraPages = [];
let extraIndex = 0;
let touchOrigin;
let swipedAt = 0;
let archiveStrings = {};
let archivePhotos = {};
const eventArchives = new Map();

function renderDocumentation(collection, target, headingTag = 'h3') {
  const photos = collection.filter(photo => photo.photo);
  if (!photos.length) return;
  const heading = document.createElement(headingTag);
  heading.textContent = t('eventDocumentation');
  const grid = document.createElement('div');
  grid.className = 'event-documentation';
  grid.append(...photos.map((photo, index) => makePhotoButton(photo, index, photos)));
  target.append(heading, grid);
}

function archiveValue(edition, field) {
  const value = archiveStrings[annualFieldKey(edition.id, field)]?.[0];
  return typeof value === 'string' ? value.trim() : edition[field];
}

function archivePortrait(edition, field) {
  return contentPhotoUrl(archivePhotos[annualFieldKey(edition.id, field)]) ||
    defaultArchivePortrait(edition, field, archiveValue(edition, field));
}

function refreshArchives() {
  for (const id of Object.keys(annualEvents)) {
    const editions = annualEditions(id, archiveStrings[annualFieldKey(id, 'years')]?.[0]);
    for (const edition of editions) {
      for (const item of edition.photos) item.photo = contentPhotoUrl(archivePhotos['memori.' + item.id]) || item.photo;
    }
    const records = editions.filter(edition => edition.year || edition.photos.some(item => item.photo) ||
      Object.keys(annualFields).some(field => archiveValue(edition, field) || archivePortrait(edition, field)));
    eventArchives.set(id, records);
  }
}
refreshArchives();

function renderCalendar(month, schedule) {
  const locale = languages[language].tag;
  const monthFormat = new Intl.DateTimeFormat(locale, {month: 'long', year: 'numeric', timeZone: 'UTC'});
  const dateFormat = new Intl.DateTimeFormat(locale, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  const weekdayFormat = new Intl.DateTimeFormat(locale, {weekday: 'short', timeZone: 'UTC'});
  const serviceTime = t('serviceTime');
  const start = new Date(month + '-01T00:00:00Z');
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const entries = schedule.tanggal.filter(entry => entry.iso.startsWith(month + '-'));
  const eventDates = new Map(entries.map(entry => [entry.iso, entry.jenis]));
  const calendar = document.createElement('table');
  calendar.className = 'service-calendar';
  calendar.createCaption().textContent = monthFormat.format(start);
  const headings = calendar.createTHead().insertRow();
  for (let day = 0; day < 7; day++) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = weekdayFormat.format(new Date(Date.UTC(2027, 0, 3 + day)));
    headings.append(heading);
  }
  const body = calendar.createTBody();
  const slots = Math.ceil((days + start.getUTCDay()) / 7) * 7;
  for (let slot = 0; slot < slots; slot++) {
    const row = slot % 7 === 0 ? body.insertRow() : body.rows[body.rows.length - 1];
    const cell = row.insertCell();
    const day = slot - start.getUTCDay() + 1;
    if (day < 1 || day > days) continue;
    const iso = month + '-' + String(day).padStart(2, '0');
    const kind = eventDates.get(iso);
    if (kind) {
      const date = document.createElement('time');
      date.dateTime = iso;
      date.className = 'service-day service-' + kind;
      date.textContent = day;
      date.setAttribute('aria-label', [t(schedule.format[kind]), dateFormat.format(new Date(iso)), serviceTime].join(', '));
      cell.append(date);
    } else {
      cell.textContent = day;
    }
  }
  const legend = document.createElement('ul');
  legend.className = 'service-legend';
  for (const [kind, key] of Object.entries(schedule.format)) {
    const item = document.createElement('li');
    item.className = 'service-' + kind;
    item.textContent = t(key);
    legend.append(item);
  }
  const services = document.createElement('ul');
  services.className = 'service-dates';
  for (const {iso, jenis} of entries) {
    const item = document.createElement('li');
    const date = document.createElement('time');
    date.dateTime = iso;
    date.textContent = dateFormat.format(new Date(iso));
    const format = document.createElement('strong');
    format.className = 'service-' + jenis;
    format.textContent = t(schedule.format[jenis]);
    item.append(format, date, ' · ' + serviceTime);
    services.append(item);
  }
  return [calendar, legend, services];
}

function showReplay() {
  const {youtubeId, date} = worshipReplay;
  const locale = languages[language].tag;
  replay.querySelector('.service-replay-date').textContent = new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(date));
  replay.querySelector('.replay-link').href = 'https://www.youtube.com/watch?v=' + youtubeId;
  const frame = document.createElement('iframe');
  frame.title = t('latestReplay');
  frame.src = 'https://www.youtube.com/embed/' + youtubeId;
  frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  replayPlayer.replaceChildren(frame);
}

function archiveDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function renderEdition(edition) {
  const panel = document.createElement('article');
  panel.className = 'archive-edition';
  const header = document.createElement('header');
  header.className = 'archive-edition-head';
  const editionLabel = document.createElement('p');
  editionLabel.className = 'archive-edition-label';
  editionLabel.textContent = [t(edition.title), edition.year].filter(Boolean).join(' · ');
  const theme = archiveValue(edition, 'theme');
  const title = document.createElement('h4');
  title.textContent = theme || editionLabel.textContent;
  if (theme) header.append(editionLabel);
  header.append(title);
  const start = archiveDate(archiveValue(edition, 'dateStart'));
  const end = archiveDate(archiveValue(edition, 'dateEnd'));
  const venue = archiveValue(edition, 'venue');
  const details = document.createElement('dl');
  details.className = 'archive-facts';
  if (start) {
    const dateLabel = document.createElement('dt');
    dateLabel.textContent = t('eventDate');
    const date = document.createElement('dd');
    const format = new Intl.DateTimeFormat(languages[language].tag, {dateStyle: 'long', timeZone: 'UTC'});
    date.textContent = end && end > start ? format.formatRange(start, end) : format.format(start);
    details.append(dateLabel, date);
  }
  if (venue) {
    const venueLabel = document.createElement('dt');
    venueLabel.textContent = t('eventVenue');
    const location = document.createElement('dd');
    location.textContent = venue;
    details.append(venueLabel, location);
  }
  if (details.childElementCount) header.append(details);
  const scripture = archiveValue(edition, 'scripture');
  if (scripture) {
    const reference = document.createElement('p');
    reference.className = 'archive-scripture';
    reference.textContent = t('eventScripture') + ' · ' + scripture;
    header.append(reference);
  }
  const explanation = archiveValue(edition, 'explanation');
  if (explanation) {
    const text = document.createElement('p');
    text.className = 'archive-explanation';
    text.textContent = explanation;
    header.append(text);
  }
  panel.append(header);
  const team = document.createElement('div');
  team.className = 'event-team';
  for (const field of annualPhotoFields) {
    const name = archiveValue(edition, field);
    const url = archivePortrait(edition, field);
    if (!name && !url) continue;
    const person = document.createElement('div');
    person.className = 'archive-person';
    const label = document.createElement('h5');
    label.textContent = t(annualFields[field]);
    const portrait = makePortrait({nama: name?.replace(/^Pnt\.\s*/i, '') || label.textContent, foto: url}, '');
    person.append(portrait);
    if (name) {
      const text = document.createElement('p');
      text.textContent = name;
      person.append(text);
    }
    person.append(label);
    team.append(person);
  }
  if (team.childElementCount) panel.append(team);
  const song = archiveValue(edition, 'themeSong');
  const songUrl = archiveValue(edition, 'themeSongUrl');
  if (song || songUrl) {
    const songCard = document.createElement('div');
    songCard.className = 'archive-song';
    const songLabel = document.createElement('h5');
    songLabel.textContent = t('eventThemeSong');
    songCard.append(songLabel);
    if (/^https:\/\/\S+$/i.test(songUrl ?? '')) {
      const link = document.createElement('a');
      link.href = songUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = song || t('eventThemeSong');
      songCard.append(link);
    } else if (song) {
      const text = document.createElement('p');
      text.textContent = song;
      songCard.append(text);
    }
    panel.append(songCard);
  }
  const gallery = document.createElement('div');
  gallery.className = 'archive-gallery';
  renderDocumentation(edition.photos, gallery, 'h5');
  if (gallery.childElementCount) panel.append(gallery);
  return [panel];
}

function showExtra(index) {
  extraIndex = index;
  extraContent.replaceChildren(...extraPages[index]());
  extraPrevious.disabled = index === 0;
  extraNext.disabled = index === extraPages.length - 1;
  for (const [yearIndex, button] of Array.from(archiveYears.children).entries()) {
    button.setAttribute('aria-pressed', String(yearIndex === index));
  }
}

function moveExtra(direction) {
  const index = extraIndex + direction;
  if (index >= 0 && index < extraPages.length) showExtra(index);
}

function renderArchive(id, selectedYear) {
  const editions = eventArchives.get(id);
  archiveYears.replaceChildren();
  archiveYears.hidden = editions.length === 0;
  extraTitle.textContent = t('history');
  extraPages = editions.map(edition => () => renderEdition(edition));
  if (!editions.length) {
    const message = document.createElement('p');
    message.className = 'archive-empty';
    message.textContent = t('archiveEmpty');
    extraContent.replaceChildren(message);
    return;
  }
  for (const [index, edition] of editions.entries()) {
    const year = document.createElement('button');
    year.type = 'button';
    year.value = edition.year || '';
    year.textContent = edition.year || t('archiveUndated');
    year.setAttribute('aria-controls', 'event-extra-content');
    year.addEventListener('click', () => showExtra(index));
    archiveYears.append(year);
  }
  const selected = editions.findIndex(edition => (edition.year || '') === selectedYear);
  showExtra(selected < 0 ? editions.length - 1 : selected);
}

function openEvent(event) {
  eventDialog.dataset.activity = event.poster || 'awaken';
  eventDialog.dataset.annual = event.eventId || '';
  eventDialog.classList.toggle('annual-dialog', Boolean(event.eventId));
  eventTitle.textContent = t(event.title);
  eventCopy.textContent = t(event.detail || event.description);
  eventSchedule.textContent = event.schedule ? t(event.schedule, {time: t('serviceTime')}) : '';
  eventSchedule.hidden = !event.schedule;
  replay.hidden = !event.calendar;
  replayPlayer.replaceChildren();
  eventExtra.hidden = !event.calendar && !event.eventId;
  archiveYears.replaceChildren();
  archiveYears.hidden = true;
  extraControls.hidden = Boolean(event.eventId);

  touchOrigin = null;
  swipedAt = 0;
  if (event.calendar) {
    extraTitle.textContent = t('calendar');
    extraPrevious.setAttribute('aria-label', t('previousMonth'));
    extraNext.setAttribute('aria-label', t('nextMonth'));
    const months = [...new Set(event.calendar.tanggal.map(entry => entry.iso.slice(0, 7)))];
    extraPages = months.map(month => () => renderCalendar(month, event.calendar));
    showExtra(0);
    showReplay();
  } else if (event.eventId) {
    renderArchive(event.eventId);
  } else {
    extraPages = [];
  }
  eventDialog.showModal();
  eventDialog.scrollTop = 0;
}

extraPrevious.addEventListener('click', () => moveExtra(-1));
extraNext.addEventListener('click', () => moveExtra(1));
eventDialog.addEventListener('keydown', event => {
  if (!eventExtra.hidden && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    moveExtra(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
extraContent.addEventListener('touchstart', event => {
  if (event.touches.length !== 1) {
    touchOrigin = null;
    return;
  }
  touchOrigin = event.touches[0];
}, {passive: true});
extraContent.addEventListener('touchend', event => {
  if (!touchOrigin) return;
  const dx = event.changedTouches[0].clientX - touchOrigin.clientX;
  const dy = event.changedTouches[0].clientY - touchOrigin.clientY;
  touchOrigin = null;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    swipedAt = performance.now();
    moveExtra(dx < 0 ? -1 : 1);
  }
}, {passive: true});
extraContent.addEventListener('touchcancel', () => { touchOrigin = null; });
extraContent.addEventListener('click', event => {
  if (swipedAt && performance.now() - swipedAt < 350) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);
eventDialog.querySelector('[data-event-close]').addEventListener('click', () => eventDialog.close());
eventDialog.addEventListener('close', () => {
  if (!eventDialog.open) replayPlayer.replaceChildren();
});
eventDialog.addEventListener('click', event => {
  if (event.target === eventDialog) eventDialog.close();
});

const boardPanels = document.querySelector('.board');
const boardImages = new Map();
const profile = document.querySelector('.profile-dialog');

function makePortrait(member, alt) {
  const portrait = document.createElement('span');
  portrait.className = 'census-portrait';
  portrait.textContent = member.nama.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
  if (alt) {
    portrait.setAttribute('role', 'img');
    portrait.setAttribute('aria-label', alt);
  }
  if (!member.foto) return portrait;
  const image = makeImage(member.foto, alt);
  image.addEventListener('error', () => image.replaceWith(portrait), {once: true});
  return image;
}

function openProfile(member, group) {
  const photo = profile.querySelector('.profile-photo');
  photo.replaceChildren(makePortrait(member, t('profilePhoto', {name: member.nama})));
  profile.querySelector('.profile-group').textContent = t(group);
  profile.querySelector('#profile-name').textContent = member.nama;
  const fullName = profile.querySelector('.profile-full-name');
  const isBoard = group === 'youthBoard' || group === 'teenBoard';
  fullName.textContent = isBoard && member.namaLengkap !== member.nama ? member.namaLengkap || '' : '';
  fullName.hidden = !fullName.textContent;
  const role = profile.querySelector('.profile-role');
  role.hidden = !member.jabatan;
  role.textContent = member.jabatan ? t(member.jabatan) : '';
  const age = profile.querySelector('.profile-age');
  const overLimit = Boolean(member.lewatBatas);
  age.classList.toggle('over-youth-age', overLimit);
  age.textContent = member.umur == null ? t('ageMissing') : t('ageValue', {age: member.umur});
  if (overLimit) age.append(' · ' + t('overYouthAge'));
  const focus = profile.querySelector('.profile-focus');
  focus.hidden = profile.querySelector('.profile-focus-label').hidden = !member.fokus;
  focus.textContent = member.fokus ? t(member.fokus) : '';
  for (const [selector, value] of [
    ['.profile-domicile', member.domisili],
    ['.profile-church', member.asalGereja],
    ['.profile-interests', member.minat?.map(key => t(key)).join(', ')],
  ]) {
    const field = profile.querySelector(selector);
    field.hidden = field.previousElementSibling.hidden = !value;
    field.textContent = value || '';
  }
  profile.showModal();
  profile.scrollTop = 0;
}

const memberGalleries = new Map();
let memberDirectory;
let directoryStatus = 'directoryLoading';
let directoryRequestInProgress = false;

function buildMemberGallery(youth) {
  const group = youth ? 'youthMembers' : 'teenMembers';
  const panel = document.createElement('section');
  panel.className = 'member-panel';
  const heading = document.createElement('h3');
  heading.id = group;
  heading.dataset.i18n = group;
  panel.setAttribute('aria-labelledby', group);
  const label = document.createElement('p');
  label.className = 'member-directory-status';
  label.setAttribute('role', 'status');
  const gallery = document.createElement('div');
  gallery.className = 'member-gallery';
  memberGalleries.set(youth ? 'youth' : 'teens', {group, gallery, label});
  panel.append(heading, label, gallery);
  return panel;
}

function renderMemberGallery({group, gallery, label}, members) {
  label.hidden = members.length > 0;
  label.textContent = members.length ? '' : t(directoryStatus || 'directoryEmpty');
  gallery.replaceChildren();
  for (const member of members) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'member-card';
    card.setAttribute('aria-label', t('openProfile', {name: member.nama}));
    card.setAttribute('aria-haspopup', 'dialog');
    const name = document.createElement('strong');
    name.textContent = member.nama;
    const years = document.createElement('small');
    years.textContent = t('ageValue', {age: member.umur});
    if (member.lewatBatas) {
      years.className = 'over-youth-age';
      years.title = t('overYouthAge');
      years.setAttribute('aria-label', years.textContent + ' · ' + years.title);
    }
    card.append(makePortrait(member, ''), name, years);
    card.addEventListener('click', () => openProfile(member, group));
    gallery.append(card);
  }
}

function renderMemberDirectory() {
  for (const [category, gallery] of memberGalleries) {
    renderMemberGallery(gallery, memberDirectory?.filter(member => member.kelompok === category) || []);
  }
}

async function loadMemberDirectory() {
  if (directoryRequestInProgress) return;
  directoryRequestInProgress = true;
  const previousDirectory = memberDirectory;
  const previousStatus = directoryStatus;
  try {
    const response = await fetch('/api/roster', {cache: 'no-store'});
    if (!response.ok) throw Error('Directory unavailable');
    const {members} = await response.json();
    if (!Array.isArray(members)) throw Error('Invalid directory');
    const publicMembers = members.filter(member => typeof member?.namaPanggilan === 'string' && member.namaPanggilan.trim())
      .map(member => ({...member, nama: member.namaPanggilan.trim()}));
    if (JSON.stringify(publicMembers) !== JSON.stringify(memberDirectory)) memberDirectory = publicMembers;
    directoryStatus = '';
  } catch {
    memberDirectory = undefined;
    directoryStatus = 'directoryUnavailable';
  } finally {
    directoryRequestInProgress = false;
  }
  if (previousDirectory !== memberDirectory || previousStatus !== directoryStatus) renderMemberDirectory();
}

for (const [index, group] of board.entries()) {
  const panel = document.createElement('section');
  panel.className = 'board-panel ' + (index === 0 ? 'board-youth' : 'board-teens');
  const heading = document.createElement('h3');
  heading.id = 'komisi-' + (index + 1);
  heading.dataset.i18n = group.komisi;
  panel.setAttribute('aria-labelledby', heading.id);
  const roster = document.createElement('div');
  roster.className = 'board-roster';
  for (const member of group.anggota) {
    const card = document.createElement('button');
    card.className = 'profile-card';
    card.type = 'button';
    card.setAttribute('aria-haspopup', 'dialog');
    card.dataset.profileName = member.nama;
    const image = makeImage(member.foto, '');
    boardImages.set(member.photoKey, image);
    const info = document.createElement('span');
    info.className = 'profile-card-info';
    const role = document.createElement('small');
    role.dataset.i18n = member.jabatan;
    const name = document.createElement('strong');
    name.textContent = member.nama;
    info.append(role, name);
    card.append(image, info);
    card.addEventListener('click', () => openProfile(member, group.komisi));
    roster.append(card);
  }
  panel.append(heading, roster);
  boardPanels.append(panel, buildMemberGallery(group.komisi === 'youthBoard'));
}

profile.querySelector('[data-profile-close]').addEventListener('click', () => profile.close());
profile.addEventListener('click', event => {
  if (event.target === profile) profile.close();
});

const memoryGrid = document.querySelector('#daftar-memori');
const memoryTabs = document.querySelector('.memory-tabs');
const lightbox = document.querySelector('.lightbox');
const lightboxPhoto = lightbox.querySelector('img');
const lightboxCaption = lightbox.querySelector('figcaption');
let currentPhoto = 0;
let photoCollection = memori;
let openedBy;

function photoAlt(photo) {
  return photo.alt ? t(photo.alt) : t('editionPhoto', {name: photo.title});
}

function showPhoto(index) {
  currentPhoto = (index + photoCollection.length) % photoCollection.length;
  const photo = photoCollection[currentPhoto];
  lightboxPhoto.src = photo.photo;
  lightboxPhoto.alt = photoAlt(photo);
  lightboxCaption.textContent = [photo.title, photo.year].filter(Boolean).join(' · ');
}

function makePhotoButton(photo, index, collection, className = 'edition-photo') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', t('openPhoto', {name: photo.title}));
  button.setAttribute('aria-haspopup', 'dialog');
  const image = makeImage(photo.photo, photoAlt(photo));
  if (photo.position) image.style.objectPosition = photo.position;
  button.append(image);
  button.addEventListener('click', () => {
    openedBy = button;
    photoCollection = collection;
    photoPrevious.disabled = photoNext.disabled = collection.length < 2;
    showPhoto(index);
    lightbox.showModal();
  });
  return button;
}

const photoPrevious = lightbox.querySelector('[data-photo-prev]');
const photoNext = lightbox.querySelector('[data-photo-next]');
let memoryIndex = 0;
function showMemoryCategory(index) {
  memoryIndex = index;
  const category = kategoriMemori[index];
  for (const [tabIndex, tab] of Array.from(memoryTabs.children).entries()) {
    tab.setAttribute('aria-pressed', String(tabIndex === index));
  }
  const editions = category.eventId
    ? eventArchives.get(category.eventId)
    : memoriSports.map(edition => ({...edition, photos: [edition]}));
  const groups = [];
  for (const edition of editions) {
    const photos = edition.photos.filter(photo => photo.photo);
    if (!photos.length && category.eventId) continue;
    const group = document.createElement('section');
    const heading = document.createElement('h3');
    group.className = 'memory-group';
    heading.id = 'memory-' + edition.id;
    heading.textContent = t(edition.title);
    group.setAttribute('aria-labelledby', heading.id);
    if (photos.length) {
      const card = document.createElement('div');
      const label = document.createElement('div');
      card.className = 'memory-card';
      label.className = 'memory-card-label';
      if (edition.year && !edition.title.includes(edition.year)) {
        const year = document.createElement('span');
        year.textContent = edition.year;
        label.append(year);
      }
      label.append(heading);
      card.append(makePhotoButton(photos[0], 0, photos, 'memory-cover'), label);
      group.append(card);
      if (photos.length > 1) {
        const strip = document.createElement('div');
        strip.className = 'memory-thumbnails';
        strip.append(...photos.slice(1).map((photo, photoIndex) =>
          makePhotoButton(photo, photoIndex + 1, photos, 'memory-thumb')));
        group.append(strip);
      }
    } else {
      const empty = document.createElement('p');
      group.classList.add('memory-group-empty');
      empty.textContent = t('noPhotos', {name: heading.textContent});
      group.append(heading, empty);
    }
    groups.push(group);
  }
  if (groups.length) {
    memoryGrid.replaceChildren(...groups);
  } else {
    const message = document.createElement('p');
    message.className = 'memory-empty';
    message.textContent = t('noPhotos', {name: t(category.label)});
    memoryGrid.replaceChildren(message);
  }
}

for (const [index, category] of kategoriMemori.entries()) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.dataset.i18n = category.label;
  tab.setAttribute('aria-controls', 'daftar-memori');
  tab.addEventListener('click', () => showMemoryCategory(index));
  memoryTabs.append(tab);
}
photoPrevious.addEventListener('click', () => showPhoto(currentPhoto - 1));
photoNext.addEventListener('click', () => showPhoto(currentPhoto + 1));
lightbox.querySelector('[data-close]').addEventListener('click', () => lightbox.close());
lightbox.addEventListener('click', event => {
  if (event.target === lightbox) lightbox.close();
});
lightbox.addEventListener('close', () => openedBy?.focus({preventScroll: true}));
lightbox.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});

function applyLanguage() {
  languagePicker.querySelector('.current-flag').setAttribute('href', '#flag-' + language);
  for (const flag of languageFlags) flag.setAttribute('aria-pressed', String(flag.dataset.language === language));
  document.documentElement.lang = languages[language].tag;
  document.title = 'Westroops Universe · ' + t('community');
  document.querySelector('meta[name="description"]').content = 'Westroops Universe · ' + t('community') + '. ' + t('siteDescription');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.setAttribute('aria-label', t(node.dataset.i18nLabel));
  for (const node of document.querySelectorAll('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
  for (const card of document.querySelectorAll('[data-profile-name]')) {
    card.setAttribute('aria-label', t('openProfile', {name: card.dataset.profileName}));
  }
  renderMemberDirectory();
  heroPhoto.alt = t(heroMedia.alt);
  setMenu(menu.getAttribute('aria-expanded') === 'true');
  renderEvents();
  renderUpcoming();
  if (eventDialog.open && eventDialog.dataset.annual) {
    renderArchive(eventDialog.dataset.annual, archiveYears.querySelector('[aria-pressed="true"]')?.value);
  }
  showMemoryCategory(memoryIndex);
}

for (const flag of languageFlags) {
  flag.addEventListener('click', () => {
    language = flag.dataset.language;
    try {
      localStorage.setItem('westroops-language', language);
    } catch {
      // Use the selected language for the current page.
    }
    applyLanguage();
    languagePicker.open = false;
    languagePicker.querySelector('summary').focus({preventScroll: true});
  });
}
applyLanguage();
loadMemberDirectory();
loadUpcoming();
window.setInterval(() => {
  if (!document.hidden) loadMemberDirectory();
}, 60000);

async function loadContentOverrides() {
  try {
    const response = await fetch('/api/content', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({action: 'getContent'}),
    });
    if (!response.ok) return;
    const {strings: overrideStrings, photos} = await response.json();
    archiveStrings = overrideStrings ?? {};
    archivePhotos = photos ?? {};
    for (const [key, overrides] of Object.entries(overrideStrings ?? {})) {
      if (!Object.hasOwn(strings, key) || !Array.isArray(overrides)) continue;
      strings[key] = strings[key].map((fallback, index) => {
        const value = overrides[index];
        if (typeof value !== 'string' || !value.trim()) return fallback;
        // The old default was sometimes copied into other languages as a content override.
        if (key === 'newcomer' && /^saya baru di\s*sini[.!]?$/i.test(value.trim())) return fallback;
        return value;
      });
    }
    if (photos) {
      const heroUrl = contentPhotoUrl(photos['hero.photo']);
      if (heroUrl) {
        // heroMedia.photo is copied by value into the AWAKEN event card and the AWAKEN 5.0 memori entry at load time, so every copy needs updating.
        heroMedia.photo = heroUrl;
        heroPhoto.src = heroUrl;
        const awakenEvent = kegiatanKategori[1]?.kegiatan.find(item => item.title === 'AWAKEN');
        if (awakenEvent) awakenEvent.photo = heroUrl;
        const awakenMemori = memori.find(item => item.id === 'awaken-5');
        if (awakenMemori) awakenMemori.photo = heroUrl;
      }
      for (const group of board) {
        for (const member of group.anggota) {
          const override = contentPhotoUrl(photos['member.' + member.photoKey]);
          if (!override) continue;
          member.foto = override;
          boardImages.get(member.photoKey)?.setAttribute('src', override);
        }
      }
      for (const item of memoriSports) {
        const override = contentPhotoUrl(photos['memori.' + item.id]);
        if (override) item.photo = override;
      }
    }
    refreshArchives();
    applyLanguage();
  } catch {
    // Keep the static default content if overrides are unavailable.
  }
}

loadContentOverrides();

fetch('/api/content', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({action: 'track', detail: location.pathname}),
}).catch(() => {
  // Usage tracking must never block the visitor experience.
});
