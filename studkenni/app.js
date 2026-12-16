'use strict';

const FACT_ICONS  = ['🎈', '🌟', '🎯', '🚀', '💫'];
let factRotationInterval = null;
let imageRotationInterval = null;
let secondaryRotationInterval = null;
let personImageIntervals = [];
let presenterAvatarInterval = null;

// The lunch menu is shown until this hour (24h clock)
const MENU_CUTOFF_HOUR = 14;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const MONTHS      = ['janúar','febrúar','mars','apríl','maí','júní',
                     'júlí','ágúst','september','október','nóvember','desember'];
const WEEKDAYS    = ['Sunnudaginn','Mánudaginn','Þriðjudaginn','Miðvikudaginn',
                     'Fimmtudaginn','Föstudaginn','Laugardaginn'];
const CONF_COLORS = ['#FF6B6B','#FECA57','#48DBFB','#C56CF0','#FF9F43',
                     '#55EFC4','#FD79A8','#54A0FF'];

/* ── Date utilities ─────────────────────────────────────── */

function toMMDD(d) {
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Converts a DD/MM/YYYY birthday string to MM-DD for date comparison.
function birthdayToMMDD(birthday) {
  const [dd, mm] = birthday.split('/');
  return `${mm}-${dd}`;
}

function prettyDate(birthday) {
  const [dd, mm] = birthday.split('/').map(Number);
  return `${dd}. ${MONTHS[mm - 1]} `;
}

// Age the person turns on the birthday that falls on `date`
function ageOn(birthday, date) {
  const yyyy = Number(birthday.split('/')[2]);
  return yyyy ? date.getFullYear() - yyyy : null;
}

// Icelandic: "árs" when the age ends in 1 (21, 31, 41…) but not 11 (11, 111);
// "ára" otherwise
function ageLabel(age) {
  if (!age) return '';
  const unit = age % 10 === 1 && age % 100 !== 11 ? 'árs' : 'ára';
  return ` · ${age} ${unit}`;
}

// Event dates are "DD/MM/YYYY", optionally followed by a time: "DD/MM/YYYY HH:MM"
function splitDateTime(str) {
  const [date, time] = str.trim().split(/\s+/);
  return { date, time: time ?? null };
}

function eventDateLabel(dateStr) {
  const { date, time } = splitDateTime(dateStr);
  const [dd, mm, yyyy] = date.split('/').map(Number);
  const weekday = WEEKDAYS[new Date(yyyy, mm - 1, dd).getDay()];
  return `${weekday} ${dd}. ${MONTHS[mm - 1]}${time ? ` kl. ${time}` : ''}`;
}

// Returns the set of MM-DD strings to check for birthdays.
// On Mondays we also include last Saturday and Sunday so
// weekend birthdays get their moment on the office TVs.
function getRelevantDates() {
  const today = new Date();
  const dates  = [toMMDD(today)];
  if (today.getDay() === 1) {
    const sun = new Date(today); sun.setDate(today.getDate() - 1);
    const sat = new Date(today); sat.setDate(today.getDate() - 2);
    dates.push(toMMDD(sun), toMMDD(sat));
  }
  return dates;
}

/* ── Confetti ─────────────────────────────────────────────── */

function makeConfetti(canvas) {
  const ctx = canvas.getContext('2d');
  let particles = [];
  let raf;
  let running = false;

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function spawn(startY) {
    const w = Math.random() * 11 + 5;
    return {
      x:        Math.random() * canvas.width,
      y:        startY,
      w,
      h:        w * (Math.random() * 0.4 + 0.3),
      color:    CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)],
      vy:       Math.random() * 2.5 + 1,
      vx:       (Math.random() - 0.5) * 2,
      rot:      Math.random() * 360,
      rotV:     (Math.random() - 0.5) * 6,
      wave:     Math.random() * Math.PI * 2,
      waveA:    Math.random() * 0.8 + 0.3,
      isCircle: Math.random() < 0.3,
    };
  }

  function tick(t) {
    if (!running) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of particles) {
      p.y   += p.vy;
      p.x   += p.vx + Math.sin(t * 0.001 + p.wave) * p.waveA;
      p.rot += p.rotV;

      if (p.y > canvas.height + 20) Object.assign(p, spawn(-20));

      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.color;

      if (p.isCircle) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }

      ctx.restore();
    }

    raf = requestAnimationFrame(tick);
  }

  return {
    start() {
      resize();
      window.addEventListener('resize', resize);
      // Seed some particles across the full screen so it looks
      // full immediately, then the rest rain in from the top.
      particles = Array.from({ length: 80 }, (_, i) =>
        spawn(i < 60 ? Math.random() * window.innerHeight : -Math.random() * 300)
      );
      running = true;
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };
}

/* ── Events ──────────────────────────────────────────────── */

function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [dd, mm, yyyy] = splitDateTime(dateStr).date.split('/');
  const target = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

// Parses "DD/MM/YYYY HH:MM" (time optional, defaults to end of day)
function parseDeadline(str) {
  const [datePart, timePart] = str.trim().split(/\s+/);
  const [dd, mm, yyyy] = datePart.split('/').map(Number);
  const [h, min] = timePart ? timePart.split(':').map(Number) : [23, 59];
  return { date: datePart, time: timePart ?? null, at: new Date(yyyy, mm - 1, dd, h, min) };
}

// Optional event end: "HH:MM" (same day as the event's date) or a full
// "DD/MM/YYYY HH:MM" for events that run over several days.
function eventEndAt(e) {
  if (!e.end) return null;
  const end = String(e.end).trim();
  return parseDeadline(/^\d{1,2}:\d{2}$/.test(end) ? `${splitDateTime(e.date).date} ${end}` : end).at;
}

// Returns events whose promo window is active today.
// An event with a registration_deadline is first promoted for sign-up
// (phase 'registration', counting down to the deadline) during the
// registration_promo_days_before window (falls back to promo_days_before).
// After the deadline it is promoted as usual ahead of the event date.
// With an `end`, the event shows until that time (also across several days)
// instead of through the end of its date.
// test_display shows the event regardless of its dates (to preview it):
// true as the event itself, "registration" as its registration panel.
// Sorted by priority (1=main first) then by days remaining.
function getActiveEvents(events) {
  const now = new Date();
  return events
    .map(e => {
      const base = { ...e, priority: e.priority ?? 1 };
      if (e.test_display === 'registration' && e.registration_deadline) {
        const deadline = parseDeadline(e.registration_deadline);
        return { ...base, phase: 'registration', days: Math.max(daysUntil(deadline.date), 0), deadline };
      }
      if (e.test_display === true)
        return { ...base, phase: 'event', days: Math.max(daysUntil(e.date), 0) };
      if (e.registration_deadline) {
        const deadline = parseDeadline(e.registration_deadline);
        const days = daysUntil(deadline.date);
        const promoDays = e.registration_promo_days_before ?? e.promo_days_before;
        if (now < deadline.at && days <= promoDays)
          return { ...base, phase: 'registration', days, deadline };
      }
      const days = daysUntil(e.date);
      const endAt = eventEndAt(e);
      if (endAt) {
        return now < endAt && days <= e.promo_days_before
          ? { ...base, phase: 'event', days: Math.max(days, 0) } : null;
      }
      return days >= 0 && days <= e.promo_days_before ? { ...base, phase: 'event', days } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.priority - b.priority || a.days - b.days);
}

function countdownText(days) {
  if (days === 0) return 'Í dag!';
  if (days === 1) return 'Á morgun!';
  return `Eftir ${days} daga`;
}

function registrationCountdownText(event) {
  const time = event.deadline.time ? ` kl. ${event.deadline.time}` : '';
  if (event.days === 0) return `Í dag${time}!`;
  if (event.days === 1) return `Á morgun${time}!`;
  return `Eftir ${event.days} daga`;
}

function registrationHeadline(event) {
  return `Skráningu lýkur ${registrationCountdownText(event).replace(/^./, c => c.toLowerCase())}`;
}

function registrationDeadlineLabel(event) {
  return `${eventDateLabel(event.deadline.date)}${event.deadline.time ? ` kl. ${event.deadline.time}` : ''}`;
}

// Registration events use registration_description when it's set
// (even if empty), falling back to the event's own description
function registrationDescription(event) {
  return event.registration_description ?? event.description;
}

function eventImages(event) {
  const src = event.graphic ?? event.poster;
  return Array.isArray(src) ? src : [src];
}

function eventPoster(event) {
  return Array.isArray(event.poster) ? event.poster[0] : event.poster;
}

function startEventFactRotation(facts) {
  if (factRotationInterval) clearInterval(factRotationInterval);
  let pool = shuffle(facts);
  let idx = 0;

  function showFact() {
    const el = document.getElementById('event-fact');
    if (!el) { clearInterval(factRotationInterval); return; }
    if (idx >= pool.length) { pool = shuffle(facts); idx = 0; }
    const text = pool[idx++];
    el.style.opacity = '0';
    setTimeout(() => {
      const current = document.getElementById('event-fact');
      if (!current) return;
      current.textContent = text;
      current.style.opacity = '1';
    }, 600);
  }

  showFact();
  factRotationInterval = setInterval(showFact, 10 * 60 * 1000);
}

function startEventImageRotation(images) {
  if (imageRotationInterval) clearInterval(imageRotationInterval);
  let idx = 0;
  let activeId = 'event-img-a';
  let hiddenId = 'event-img-b';

  imageRotationInterval = setInterval(() => {
    idx = (idx + 1) % images.length;
    const hidden = document.getElementById(hiddenId);
    if (!hidden) { clearInterval(imageRotationInterval); return; }

    hidden.onload = () => {
      const active = document.getElementById(activeId);
      const h = document.getElementById(hiddenId);
      if (!active || !h) return;
      h.style.opacity = '1';
      active.style.opacity = '0';
      [activeId, hiddenId] = [hiddenId, activeId];
    };
    hidden.src = images[idx];
  }, 5 * 60 * 1000);
}

function startHighlightImageRotation(images) {
  if (imageRotationInterval) clearInterval(imageRotationInterval);
  let idx = 0;
  let activeId = 'highlight-img-a';
  let hiddenId = 'highlight-img-b';

  imageRotationInterval = setInterval(() => {
    idx = (idx + 1) % images.length;
    const hidden = document.getElementById(hiddenId);
    if (!hidden) { clearInterval(imageRotationInterval); return; }

    hidden.onload = () => {
      const active = document.getElementById(activeId);
      const h = document.getElementById(hiddenId);
      if (!active || !h) return;
      h.style.opacity = '0.9';
      active.style.opacity = '0';
      [activeId, hiddenId] = [hiddenId, activeId];
    };
    hidden.src = images[idx];
  }, 5 * 60 * 1000);
}

function startPersonImageRotation(images, personIdx) {
  let idx = 0;
  let activeId = `person-img-a-${personIdx}`;
  let hiddenId = `person-img-b-${personIdx}`;

  const interval = setInterval(() => {
    idx = (idx + 1) % images.length;
    const hidden = document.getElementById(hiddenId);
    if (!hidden) { clearInterval(interval); return; }

    hidden.onload = () => {
      const active = document.getElementById(activeId);
      const h = document.getElementById(hiddenId);
      if (!active || !h) return;
      h.style.opacity = '1';
      active.style.opacity = '0';
      [activeId, hiddenId] = [hiddenId, activeId];
    };
    hidden.src = images[idx];
  }, 5 * 60 * 1000);

  personImageIntervals.push(interval);
}

// Picks a random avatar that differs from the last one shown. The last
// one is remembered across the hourly reload so it doesn't repeat then either.
const LAST_AVATAR_KEY = 'lastPresenterAvatar';

function pickPresenterAvatar(images) {
  let last = null;
  try { last = localStorage.getItem(LAST_AVATAR_KEY); } catch {}
  const options = images.length > 1 ? images.filter(img => img !== last) : images;
  const pick = options[Math.floor(Math.random() * options.length)];
  try { localStorage.setItem(LAST_AVATAR_KEY, pick); } catch {}
  return pick;
}

function startPresenterAvatarRotation(images) {
  if (presenterAvatarInterval) clearInterval(presenterAvatarInterval);
  let activeId = 'presenter-avatar-a';
  let hiddenId = 'presenter-avatar-b';

  presenterAvatarInterval = setInterval(() => {
    const hidden = document.getElementById(hiddenId);
    if (!hidden) { clearInterval(presenterAvatarInterval); return; }

    hidden.onload = () => {
      const active = document.getElementById(activeId);
      const h = document.getElementById(hiddenId);
      if (!active || !h) return;
      h.style.opacity = '1';
      active.style.opacity = '0';
      [activeId, hiddenId] = [hiddenId, activeId];
    };
    hidden.src = pickPresenterAvatar(images);
  }, 10 * 60 * 1000);
}

// specific: an event's own presenter image, shown as is (no random pick)
function presenterAvatarHtml(images, specific = null) {
  return `
    <div class="presenter-avatar">
      <img id="presenter-avatar-a" class="presenter-avatar-img" src="${specific ?? pickPresenterAvatar(images)}" alt="">
      <img id="presenter-avatar-b" class="presenter-avatar-img" src="" alt="" style="opacity:0">
    </div>
  `;
}

function preloadImages(urls) {
  urls.forEach(url => { const img = new Image(); img.src = url; });
}

function nl2br(str) { return (str || '').replace(/\n/g, '<br>'); }

// Drawn instead of using the ✨ emoji, whose glyph/color rendering is
// unreliable on some smart TV browsers.
function sparkleIcon() {
  return `<svg class="sparkle-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0c.9 6.4 5.6 11.1 12 12-6.4.9-11.1 5.6-12 12-.9-6.4-5.6-11.1-12-12C6.4 11.1 11.1 6.4 12 0z"/>
  </svg>`;
}

function eventGradient(color) {
  if (!color) return null;
  if (Array.isArray(color)) return `linear-gradient(135deg, ${color[0]} 0%, ${color[1]} 100%)`;
  return `linear-gradient(135deg, #0a0814 0%, ${color} 55%, #0d0d1a 100%)`;
}

// Softer than eventGradient: the event colour mixed towards a muted
// grey so the panel doesn't overpower the light default/highlight screens
function mutedGradient(color) {
  if (!color) return null;
  const c = Array.isArray(color) ? color[0] : color;
  return `linear-gradient(160deg, color-mix(in srgb, ${c} 62%, #8a8796) 0%, color-mix(in srgb, ${c} 55%, #3a3644) 100%)`;
}

function secondaryHighlightHtml(highlight) {
  const img    = highlight.image;
  const isPath = img && img.includes('/');
  const isEmoji = img && !isPath;
  return `
    ${isPath ? `
      <div class="event-minor-graphic">
        <img class="event-minor-img" src="${img}" alt="${highlight.title}">
      </div>` : ''}
    <div class="event-minor-info${isEmoji ? ' event-minor-info--menu' : ''}">
      <div class="event-label">Í dag</div>
      ${isEmoji ? `<div class="secondary-highlight-emoji">${img}</div>` : ''}
      <div class="event-minor-title">${highlight.title}</div>
      <div class="event-minor-description">${nl2br(highlight.text)}</div>
    </div>`;
}

// The Icelandic Yule Lad (jólasveinn) arriving tonight. Each comes to town
// during the night before his date, so he's shown the day before: on the
// 11th Stekkjarstaur "kemur í nótt", through Kertasníkir on the 23rd.
function getNextJolasveinn(jolasveinar) {
  const year = new Date().getFullYear();
  return jolasveinar.find(j => daysUntil(`${j.date}/${year}`) === 1) ?? null;
}

function secondaryJolasveinnHtml(j) {
  return `
    <div class="event-minor-section jolasveinn-section">
      <div class="event-minor-graphic jolasveinn-graphic">
        <img class="event-minor-img" src="${j.image}" alt="${j.name}">
      </div>
      <div class="event-minor-info">
        <div class="event-label">Næsti jólasveinn</div>
        <div class="event-minor-title">${j.name}</div>
        <div class="event-minor-countdown">Kemur í nótt</div>
        ${j.text ? `<div class="event-minor-description">${nl2br(j.text)}</div>` : ''}
      </div>
    </div>`;
}

function secondaryPanelHtml(s) {
  if (typeof s === 'string')  return s;
  if (s.type === 'menu')      return secondaryMenuHtml(s.data);
  if (s.type === 'highlight') return secondaryHighlightHtml(s.data);
  if (s.type === 'jolasveinn') return secondaryJolasveinnHtml(s.data);
  return secondaryEventHtml(s.data);
}

// Registration phase: shown as a coloured section in the secondary
// panel rather than taking over the whole screen like the event itself
function secondaryRegistrationHtml(event) {
  const description = registrationDescription(event);
  const img = eventImages(event)[0];
  return `
    <div class="event-minor-section" style="background: ${mutedGradient(event.color) ?? 'transparent'}">
      <div class="event-minor-graphic">
        <img class="event-minor-img" src="${img}" alt="${event.title}">
      </div>
      <div class="event-minor-info">
        <div class="event-label event-label--registration">Skráning opin</div>
        <div class="event-minor-title">${event.title}</div>
        ${event.sub_title ? `<div class="event-minor-subtitle">${event.sub_title}</div>` : ''}
        <div class="event-minor-event-date">${eventDateLabel(event.date)}</div>
        <div class="event-minor-countdown">${registrationHeadline(event)}</div>
        <div class="event-minor-deadline">${registrationDeadlineLabel(event)}</div>
        ${description ? `<div class="event-minor-description">${nl2br(description)}</div>` : ''}
      </div>
    </div>`;
}

function secondaryEventHtml(event) {
  if (event.phase === 'registration') return secondaryRegistrationHtml(event);
  const imgs = eventImages(event);
  return `
    <div class="event-minor-graphic">
      <img class="event-minor-img" src="${imgs[0]}" alt="${event.title}">
    </div>
    <div class="event-minor-info">
      <div class="event-label">Einnig væntanlegt</div>
      <div class="event-minor-title">${event.title}</div>
      ${event.sub_title ? `<div class="event-minor-subtitle">${event.sub_title}</div>` : ''}
      <div class="event-minor-countdown">${countdownText(event.days)}</div>
      ${event.description ? `<div class="event-minor-description">${nl2br(event.description)}</div>` : ''}
    </div>`;
}

// Splits menu text into items, stripping any bullet characters already
// present in the source data so lists don't end up double-bulleted.
function menuItemsList(text) {
  return text.split('\n').map(s => s.trim().replace(/^[•\-*]\s*/, '')).filter(Boolean);
}

function secondaryMenuHtml(cafeteria) {
  const items = menuItemsList(cafeteria.items);
  const graphic = Array.isArray(cafeteria.graphic) ? cafeteria.graphic[0] : cafeteria.graphic;
  return `
    ${graphic ? `
      <div class="event-minor-graphic">
        <img class="event-minor-img" src="${graphic}" alt="${cafeteria.title ?? ''}">
      </div>` : ''}
    <div class="event-minor-info event-minor-info--menu">
      <div class="event-label">Í matinn 🍽️</div>
      ${cafeteria.title ? `<div class="event-minor-title">${cafeteria.title}</div>` : ''}
      <ul class="event-menu-list">
        ${items.map(item => `<li class="event-menu-item">${item}</li>`).join('')}
      </ul>
    </div>`;
}

function highlightMenuHtml(text) {
  const items = menuItemsList(text);
  return `
    <ul class="highlight-menu-list">
      ${items.map(item => `<li class="highlight-menu-item">${item}</li>`).join('')}
    </ul>`;
}

function resetProgressBar() {
  const bar = document.getElementById('secondary-progress-bar');
  if (!bar) return;
  bar.style.transition = 'none';
  bar.style.width = '0%';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    bar.style.transition = 'width 60s linear';
    bar.style.width = '100%';
  }));
}

function startSecondaryRotation(panels) {
  if (secondaryRotationInterval) clearInterval(secondaryRotationInterval);
  let idx = 0;
  resetProgressBar();
  secondaryRotationInterval = setInterval(() => {
    idx = (idx + 1) % panels.length;
    const el = document.getElementById('secondary-panel');
    if (!el) { clearInterval(secondaryRotationInterval); return; }
    el.style.opacity = '0';
    setTimeout(() => {
      const current = document.getElementById('secondary-panel');
      if (!current) return;
      current.querySelector('.secondary-footer')?.remove();
      current.innerHTML = panels[idx] + `
        <div class="secondary-footer">
          <div class="secondary-dots">
            ${panels.map((_, i) => `<span class="secondary-dot${i === idx ? ' active' : ''}"></span>`).join('')}
          </div>
          <div class="secondary-progress"><div class="secondary-progress-bar" id="secondary-progress-bar"></div></div>
        </div>`;
      current.style.opacity = '1';
      resetProgressBar();
    }, 600);
  }, 60 * 1000);
}

// secondaries: array of {type: 'event'|'menu', data}
function renderEvent(main, secondaries = [], avatarGraphics = []) {
  const images = eventImages(main);
  const poster = eventPoster(main);
  preloadImages(images);
  // specificPresenter pins one image for this event instead of rotating the shared list
  const specificPresenter = main.specificPresenter ?? null;
  const showAvatar = main.showPresenterAvatar === true && (specificPresenter || avatarGraphics.length > 0);
  if (showAvatar && !specificPresenter) preloadImages(avatarGraphics);

  const panels = secondaries.map(secondaryPanelHtml);
  const hasSecondary = panels.length > 0;

  document.body.className = 'mode-event';
  document.body.style.background = eventGradient(main.color) ?? '';
  document.getElementById('app').innerHTML = `
    <div class="event-screen${hasSecondary ? ' split' : ''}">
      <div class="event-main">
        <div class="event-graphic">
          <img id="event-img-a" class="event-img" src="${images[0]}" alt="${main.title}">
          <img id="event-img-b" class="event-img" src="" alt="${main.title}" style="opacity:0">
        </div>
        <div class="event-info">
          <div class="event-label">Væntanlegt</div>
          <div class="event-date">${eventDateLabel(main.date)}</div>
          <div class="event-title">${main.title}</div>
          ${main.sub_title ? `<div class="event-subtitle">${main.sub_title}</div>` : ''}
          ${poster ? `<div class="event-body"><div class="event-body-text">` : ''}
          <div class="event-countdown">${countdownText(main.days)}</div>
          <div class="event-description">${nl2br(main.description)}</div>
          ${poster ? `</div><img class="event-poster" src="${poster}" alt="${main.title}"></div>` : ''}
          ${main.facts && main.facts.length > 0 ? `
            <div class="event-fact-section">
              <div class="event-fact-label">Vissir þú að...</div>
              <div id="event-fact" class="event-fact"></div>
            </div>
          ` : ''}
        </div>
      </div>
      ${hasSecondary ? `
        <div class="event-minor" id="secondary-panel" style="transition: opacity 0.6s ease;">
          ${panels[0]}
          ${panels.length > 1 ? `
            <div class="secondary-footer">
              <div class="secondary-dots">
                ${panels.map((_, i) => `<span class="secondary-dot${i === 0 ? ' active' : ''}"></span>`).join('')}
              </div>
              <div class="secondary-progress"><div class="secondary-progress-bar" id="secondary-progress-bar"></div></div>
            </div>` : ''}
        </div>` : ''}
    </div>
    ${showAvatar ? presenterAvatarHtml(avatarGraphics, specificPresenter) : ''}
  `;
  if (presenterAvatarInterval) clearInterval(presenterAvatarInterval);
  if (showAvatar && !specificPresenter && avatarGraphics.length > 1) startPresenterAvatarRotation(avatarGraphics);
  if (main.facts && main.facts.length > 0) startEventFactRotation(main.facts);
  if (images.length > 1) startEventImageRotation(images);
  if (panels.length > 1) startSecondaryRotation(panels);
}

/* ── Rendering ───────────────────────────────────────────── */

function renderCakeHistory(cakes, cakesSince) {
  const lastYear = new Date().getFullYear() - 1;
  const years = [];
  for (let y = cakesSince; y <= lastYear; y++) years.push(y);
  if (years.length === 0) return '';
  return `
    <div class="cake-history">
      ${years.map(y => `
        <div class="cake-year ${cakes.includes(y) ? 'cake-yes' : 'cake-no'}">
          <span class="cake-icon">${cakes.includes(y) ? '🎂' : '🚫'}</span>
          <span class="cake-label">${y}</span>
        </div>
      `).join('')}
    </div>
  `;
}

// The date in the main screen's window (today, plus the weekend on
// Mondays) on which this birthday falls
function birthdayDateInWindow(birthday) {
  const mmdd = birthdayToMMDD(birthday);
  for (let i = 0; i <= 2; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    if (toMMDD(d) === mmdd) return d;
  }
  return new Date();
}

function renderBirthday(people, confetti, cakesSince, secondaries = []) {
  personImageIntervals.forEach(clearInterval);
  personImageIntervals = [];

  document.body.style.background = '';
  document.body.className = 'mode-birthday';
  confetti.start();

  const panels = secondaries.map(secondaryPanelHtml);
  const hasSecondary = panels.length > 0;

  const peopleContainer = `
      <div class="people-container">
        ${people.map((p, i) => {
          const imgs = Array.isArray(p.image) ? p.image : [p.image];
          return `
          <div class="person-card${p.facts && p.facts.length > 0 ? '' : ' no-facts'}">
            <div class="photo-section">
              <div class="photo-frame">
                <img id="person-img-a-${i}" class="person-photo" src="${imgs[0]}" alt="${p.nickname ?? p.name}">
                <img id="person-img-b-${i}" class="person-photo" src="" alt="${p.nickname ?? p.name}" style="opacity:0">
              </div>
              <div class="person-name">${p.nickname ?? p.name}</div>
              <div class="person-date">${prettyDate(p.birthday).trim()}${ageLabel(ageOn(p.birthday, birthdayDateInWindow(p.birthday)))}</div>
              ${renderCakeHistory(p.cakes ?? [], cakesSince)}
            </div>
            ${p.facts && p.facts.length > 0 ? `
              <div class="facts-section">
                <div class="facts-label">Skemmtilegar staðreyndir</div>
                ${p.facts.slice(0, 5).map((fact, fi) => `
                  <div class="fact-card">
                    <span class="fact-icon">${FACT_ICONS[fi]}</span>
                    <span>${fact}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `}).join('')}
      </div>`;

  document.getElementById('app').innerHTML = `
    <div class="birthday-screen">
      <div class="birthday-header">
        🎂 Til hamingju með daginn! 🎂
      </div>
      ${hasSecondary ? `
        <div class="birthday-body">
          ${peopleContainer}
          <div class="event-minor" id="secondary-panel" style="transition: opacity 0.6s ease;">
            ${panels[0]}
            ${panels.length > 1 ? `
              <div class="secondary-footer">
                <div class="secondary-dots">
                  ${panels.map((_, i) => `<span class="secondary-dot${i === 0 ? ' active' : ''}"></span>`).join('')}
                </div>
                <div class="secondary-progress"><div class="secondary-progress-bar" id="secondary-progress-bar"></div></div>
              </div>` : ''}
          </div>
        </div>` : peopleContainer}
    </div>
  `;

  if (panels.length > 1) startSecondaryRotation(panels);

  people.forEach((p, i) => {
    const imgs = Array.isArray(p.image) ? p.image : [p.image];
    if (imgs.length > 1) {
      preloadImages(imgs);
      startPersonImageRotation(imgs, i);
    }
  });
}

// Falling snow for the Christmas theme; flakes get random position, size and speed
function snowHtml(count = 40) {
  const flakes = Array.from({ length: count }, () => {
    const size = (0.6 + Math.random() * 1.4).toFixed(2);
    const left = (Math.random() * 100).toFixed(1);
    const duration = (9 + Math.random() * 12).toFixed(1);
    const delay = (-Math.random() * 20).toFixed(1);
    const sway = (2 + Math.random() * 4).toFixed(1);
    return `<span class="xmas-flake" style="left:${left}%;font-size:${size}rem;animation-duration:${duration}s,${sway}s;animation-delay:${delay}s,${delay}s">❄</span>`;
  });
  return `<div class="xmas-snow" aria-hidden="true">${flakes.join('')}</div>`;
}

function renderHighlight(highlight, secondaries = []) {
  const xmas = highlight.isMenu && highlight.christmas;
  document.body.style.background = '';
  document.body.className = `mode-highlight${xmas ? ' xmas' : ''}`;
  const images = Array.isArray(highlight.image) ? highlight.image : [highlight.image];
  const img    = images[0];
  const isPath = img && img.includes('/');
  const isEmoji = img && !isPath;

  const panels = secondaries.map(secondaryPanelHtml);
  const hasSecondary = panels.length > 0;
  const bodyHtml = highlight.isMenu ? highlightMenuHtml(highlight.text) : `<div class="highlight-text">${nl2br(highlight.text)}</div>`;

  const card = highlight.headerGraphic && isPath ? `
    <div class="highlight-card highlight-card--graphic-header">
      <div class="highlight-graphic-header">
        <img id="highlight-img-a" class="highlight-graphic-img" src="${img}" alt="${highlight.title}">
        <img id="highlight-img-b" class="highlight-graphic-img" src="" alt="${highlight.title}" style="opacity:0">
      </div>
      <div class="highlight-content">
        <div class="highlight-title">${highlight.title}</div>
        ${bodyHtml}
      </div>
    </div>` : `
    <div class="highlight-card${img ? '' : ' no-image'}">
      ${isPath ? `
        <div class="highlight-image-wrap">
          <img class="highlight-img" src="${img}" alt="${highlight.title}">
        </div>
      ` : isEmoji ? `
        <div class="highlight-emoji">${img}</div>
      ` : ''}
      <div class="highlight-content">
        <div class="highlight-title">${highlight.title}</div>
        ${bodyHtml}
      </div>
    </div>`;

  document.getElementById('app').innerHTML = `
    ${xmas ? snowHtml() : ''}
    <div class="highlight-screen${hasSecondary ? ' split' : ''}">
      <div class="highlight-header">${xmas ? '🎄 Í dag 🎄' : `${sparkleIcon()} Í dag ${sparkleIcon()}`}</div>
      ${hasSecondary ? `
        <div class="highlight-body">
          <div class="highlight-main">${card}</div>
          <div class="event-minor" id="secondary-panel" style="transition: opacity 0.6s ease;">
            ${panels[0]}
            ${panels.length > 1 ? `
              <div class="secondary-footer">
                <div class="secondary-dots">
                  ${panels.map((_, i) => `<span class="secondary-dot${i === 0 ? ' active' : ''}"></span>`).join('')}
                </div>
                <div class="secondary-progress"><div class="secondary-progress-bar" id="secondary-progress-bar"></div></div>
              </div>` : ''}
          </div>
        </div>` : card}
    </div>
  `;

  if (panels.length > 1) startSecondaryRotation(panels);
  if (highlight.headerGraphic && isPath && images.length > 1) {
    preloadImages(images);
    startHighlightImageRotation(images);
  }
}

function renderDefault(secondaries = [], christmas = false) {
  document.body.style.background = '';
  document.body.className = `mode-default${christmas ? ' xmas' : ''}`;
  const panels = secondaries.map(secondaryPanelHtml);
  // Christmas variants: gold rings and a warm-white wordmark for the dark background
  const suffix = christmas ? '_jol' : '';
  const logo = `
    <div class="logo-screen">
      <div class="logo-stack">
        <img class="logo-mark" src="images/Jólahúfuauðkenni${suffix}.svg" alt="">
        <img class="logo-text" src="images/logo_text_only${suffix}.svg" alt="Auðkenni">
      </div>
    </div>`;
  document.getElementById('app').innerHTML = (christmas ? snowHtml() : '') + (panels.length === 0 ? logo : `
    <div class="default-screen split">
      ${logo}
      <div class="event-minor" id="secondary-panel" style="transition: opacity 0.6s ease;">
        ${panels[0]}
        ${panels.length > 1 ? `
          <div class="secondary-footer">
            <div class="secondary-dots">
              ${panels.map((_, i) => `<span class="secondary-dot${i === 0 ? ' active' : ''}"></span>`).join('')}
            </div>
            <div class="secondary-progress"><div class="secondary-progress-bar" id="secondary-progress-bar"></div></div>
          </div>` : ''}
      </div>
    </div>
  `);
  if (panels.length > 1) startSecondaryRotation(panels);
}

/* ── Upcoming birthdays widget ───────────────────────────── */

function getRecentAndUpcomingBirthdays(people) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isMonday = today.getDay() === 1;

  // Offsets already covered by the main birthday screen
  const mainScreenOffsets = new Set([0]);
  if (isMonday) { mainScreenOffsets.add(-1); mainScreenOffsets.add(-2); }

  const result = [];
  for (let i = -3; i <= 4; i++) {
    if (i === 0 || mainScreenOffsets.has(i)) continue;
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    people
      .filter(p => birthdayToMMDD(p.birthday) === toMMDD(d))
      .forEach(p => result.push({ ...p, daysOffset: i, age: ageOn(p.birthday, d) }));
  }
  return result;
}

function offsetLabel(n) {
  if (n === -1) return 'Í gær';
  if (n < 0)   return `Fyrir ${Math.abs(n)} dögum`;
  if (n === 1)  return 'Á morgun';
  return `Eftir ${n} daga`;
}

function renderUpcomingWidget(people) {
  const list = getRecentAndUpcomingBirthdays(people);
  if (list.length === 0) return;

  const widget = document.createElement('div');
  widget.className = 'upcoming-widget';
  widget.innerHTML = `
    <button class="upcoming-close" aria-label="Loka">&times;</button>
    <div class="upcoming-title">Nýleg og væntanleg afmæli</div>
    ${list.map(p => `
      <div class="upcoming-person">
        <img class="upcoming-photo" src="${Array.isArray(p.image) ? p.image[0] : p.image}" alt="${p.nickname ?? p.name}">
        <div class="upcoming-info">
          <div class="upcoming-name">${p.nickname ?? p.name}</div>
          <div class="upcoming-date">${offsetLabel(p.daysOffset)} · ${prettyDate(p.birthday).trim()}${ageLabel(p.age)}</div>
        </div>
      </div>
    `).join('')}
  `;
  widget.querySelector('.upcoming-close').addEventListener('click', () => widget.remove());
  document.body.appendChild(widget);
}

/* ── Hourly auto-reload ───────────────────────────────────── */
// Reloads every hour so pushed changes and new data are
// picked up without anyone needing to touch the TV.
function scheduleHourlyReload() {
  setInterval(() => location.reload(), 60 * 60 * 1000);
}

/* ── Bootstrap ───────────────────────────────────────────── */

async function init() {
  const canvas   = document.getElementById('confetti');
  const confetti = makeConfetti(canvas);

  try {
    const { people, events = [], highlights = [], cafeterias = [], menu = [], cakes_since: cakesSince = 2026, presentationAvatarGraphics = [], christmasTheme = false } = await fetch('data/calendar.json').then(r => r.json());
    // Yule Lads live in their own file since they're the same every year;
    // a missing or broken file just means no jólasveinn panel
    const jolasveinar = await fetch('data/jolasveinar.json').then(r => r.json()).catch(() => []);
    const dates         = getRelevantDates();
    const celebrants    = people.filter(p => dates.includes(birthdayToMMDD(p.birthday)));
    const now    = new Date();
    const todayDD = String(now.getDate()).padStart(2, '0');
    const todayMM = String(now.getMonth() + 1).padStart(2, '0');
    const todayYY = String(now.getFullYear());
    const todayHighlights = highlights.filter(h => {
      const [dd, mm, yyyy] = h.date.split('/');
      return dd === todayDD && mm === todayMM && (!yyyy || yyyy === todayYY);
    });
    const SHOW_WORLDCUP = false;
    const wcHighlight = SHOW_WORLDCUP ? await getWorldCupHighlight() : null;
    if (wcHighlight) todayHighlights.push(wcHighlight);

    const activeAll    = getActiveEvents(events);
    const activeEvents = activeAll.filter(e => e.phase !== 'registration');
    const nextJolasveinn = getNextJolasveinn(jolasveinar);
    // Panels added beside whatever is on the main screen
    const sidePanels = [
      ...activeAll
        .filter(e => e.phase === 'registration')
        .map(e => ({ type: 'event', data: e })),
      ...(nextJolasveinn ? [{ type: 'jolasveinn', data: nextJolasveinn }] : []),
    ];
    const wcStandings = SHOW_WORLDCUP ? await getWorldCupStandingsPanel() : null;
    const cafeteriaMap = Object.fromEntries(cafeterias.map(c => [c.id, c]));
    const todayMenuEntries = menu.filter(m => {
      const [dd, mm, yyyy] = m.date.split('/');
      return dd === todayDD && mm === todayMM && (!yyyy || yyyy === todayYY);
    });

    if (celebrants.length > 0) {
      const birthdaySecondaries = [];
      if (now.getHours() < MENU_CUTOFF_HOUR) {
        todayMenuEntries.forEach(entry => {
          const cafDef = cafeteriaMap[entry.cafeteria] ?? cafeterias[0] ?? {};
          birthdaySecondaries.push({ type: 'menu', data: { ...cafDef, items: entry.items } });
        });
      }
      birthdaySecondaries.push(...sidePanels);
      renderBirthday(celebrants, confetti, cakesSince, birthdaySecondaries);
    } else if (activeEvents.length > 0) {
      const secondaries = [];
      if (activeEvents.length > 1 && activeEvents[1].priority > activeEvents[0].priority)
        secondaries.push({ type: 'event', data: activeEvents[1] });
      if (now.getHours() < MENU_CUTOFF_HOUR) {
        todayMenuEntries.forEach(entry => {
          const cafDef = cafeteriaMap[entry.cafeteria] ?? cafeterias[0] ?? {};
          secondaries.push({ type: 'menu', data: { ...cafDef, items: entry.items } });
        });
      }
      secondaries.push(...sidePanels);
      todayHighlights.forEach(h => secondaries.push({ type: 'highlight', data: h }));
      if (wcStandings) secondaries.push(wcStandings);
      renderEvent(activeEvents[0], secondaries, presentationAvatarGraphics);
    } else if (now.getHours() < MENU_CUTOFF_HOUR && todayMenuEntries.length > 0) {
      const entry = todayMenuEntries[0];
      const cafDef = cafeteriaMap[entry.cafeteria] ?? cafeterias[0] ?? {};
      const menuHighlight = { title: cafDef.title ?? 'Matseðill', text: entry.items, image: cafDef.graphic ?? '🍽️', headerGraphic: !!cafDef.graphic, isMenu: true, christmas: christmasTheme === true };
      const wcSecondaries = [...sidePanels];
      todayHighlights.forEach(h => wcSecondaries.push({ type: 'highlight', data: h }));
      if (wcStandings) wcSecondaries.push(wcStandings);
      renderHighlight(menuHighlight, wcSecondaries);
    } else if (todayHighlights.length > 0) {
      renderHighlight(todayHighlights[0], [...sidePanels, ...(wcStandings ? [wcStandings] : [])]);
    } else {
      renderDefault(sidePanels, christmasTheme === true);
    }

    renderUpcomingWidget(people);
  } catch (err) {
    console.error('Failed to load calendar data:', err);
    renderDefault();
  }

  scheduleHourlyReload();
}

init();