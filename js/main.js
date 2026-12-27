const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
const link = (label, url) => Object.assign(el('a', '', label), { href: url });
const button = (label, onClick) => {
  const b = el('button', '', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Paused reels keep their connection open and browsers allow only a few per site,
// so a reel is unloaded once it is more than a screen away and resumes where it stopped.
const load = video => {
  if (video.hasAttribute('src')) return;
  video.src = video.dataset.src;
  video.currentTime = video.dataset.time || 0;
};
// Observers fire in no fixed order, so load first: setting src later would cancel the play.
const play = video => { load(video); video.play().catch(() => {}); };

const nearby = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) load(target);
    else if (target.hasAttribute('src')) {
      target.dataset.time = target.currentTime;
      target.pause();
      target.removeAttribute('src');
      target.load();
    }
  }
}, { rootMargin: '100% 0px' });

// Reels play muted while on screen, and stay paused once the visitor pauses them.
const onScreen = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) target.pause();
    else if (!calm && !target.hidden && !target.dataset.held) play(target);
  }
}, { threshold: .35 });

function reel(src, title) {
  const video = el('video');
  video.dataset.src = src;
  Object.assign(video, { poster: src.replace(/\.\w+$/, '.jpg'), muted: true, loop: true, playsInline: true, preload: 'none' });
  video.setAttribute('aria-label', `${title} showreel`);
  nearby.observe(video);
  onScreen.observe(video);
  return video;
}

function togglePlay(video) {
  if (video.paused) { delete video.dataset.held; play(video); }
  else { video.dataset.held = '1'; video.pause(); }
}

function controls(video) {
  const toggle = button('Play', () => togglePlay(video));
  const full = button('Fullscreen', () => (video.requestFullscreen ? video.requestFullscreen() : video.webkitEnterFullscreen()));
  video.addEventListener('play', () => { toggle.textContent = 'Pause'; });
  video.addEventListener('pause', () => { toggle.textContent = 'Play'; });
  video.addEventListener('click', () => togglePlay(video));
  return el('div', 'controls', toggle, full);
}

const ratio = aspect => { const [w, h] = aspect.split('/').map(Number); return w / h; };

// The media view shows one item at a time: the reel, or the screenshot picked below it.
function mediaView(project) {
  const video = reel(project.video, project.title);
  const bar = controls(video);
  const still = el('img');
  const zoom = button('', () => lightbox.open(project, shown));
  zoom.className = 'zoom';
  zoom.ariaLabel = 'View full size';
  zoom.append(still);

  let shown;
  const show = i => { // -1 is the reel
    shown = i;
    video.hidden = bar.hidden = i >= 0;
    zoom.hidden = i < 0;
    if (i >= 0) Object.assign(still, { src: project.shots[i], alt: `${project.title}, screenshot ${i + 1}` });
    tabs.forEach((tab, n) => tab.toggleAttribute('aria-current', n === i + 1));
  };
  const pick = i => {
    show(i);
    if (i >= 0) video.pause();
    else { delete video.dataset.held; play(video); }
  };

  const ratios = [ratio(project.aspect), ...project.shots.map(() => ratio(project.shotAspect || project.aspect))];
  const tabs = [video.poster, ...project.shots].map((src, n) => {
    const tab = button('', () => pick(n - 1));
    tab.ariaLabel = n ? `Screenshot ${n}` : 'Showreel';
    if (!n) tab.className = 'play';
    tab.style.setProperty('--ratio', ratios[n]);
    tab.append(Object.assign(el('img'), { src, alt: '', loading: 'lazy' }));
    return tab;
  });
  const thumbs = el('div', 'thumbs', ...tabs);
  thumbs.style.setProperty('--sum', ratios.reduce((a, b) => a + b));
  thumbs.style.setProperty('--count', ratios.length);
  show(-1);
  return el('div', 'media', el('div', 'stage', video, zoom, bar), thumbs);
}

function details(project) {
  if (!project.features) return el('div', 'details', el('p', '', project.about));
  return el('div', 'details',
    el('h3', '', 'Stack'), el('p', 'stack', project.stack),
    el('h3', '', 'Built'), el('ul', '', ...project.features.map(f => el('li', '', f))));
}

function projectItem(project) {
  const item = el('article', 'project');
  item.id = project.id;
  const meta = el('p', '', project.meta);
  if (project.link) meta.append(link(project.link.label, project.link.url));
  item.append(el('header', '', el('h2', '', project.title), meta), mediaView(project), details(project));
  return item;
}

function moreItem(project) {
  const media = project.video
    ? reel(project.video, project.title)
    : project.image && Object.assign(el('img'), { src: project.image, alt: `${project.title} artwork`, loading: 'lazy' });
  const stage = media
    ? el('div', 'stage', media)
    : el('div', 'stage empty', el('span', '', 'Clip coming soon'));
  const title = el('h3', '', project.url ? link(project.title, project.url) : project.title);
  return el('article', '', stage, title, el('p', '', project.note));
}

const lightbox = (() => {
  const dialog = document.getElementById('lightbox');
  const img = dialog.querySelector('img');
  let project, index;
  const show = i => {
    index = (i + project.shots.length) % project.shots.length;
    img.src = project.shots[index];
    img.alt = `${project.title}, screenshot ${index + 1}`;
  };
  const actions = { prev: () => show(index - 1), next: () => show(index + 1), close: () => dialog.close() };
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
    else actions[e.target.dataset.act]?.();
  });
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') actions.prev();
    if (e.key === 'ArrowRight') actions.next();
  });
  return { open(p, i) { project = p; show(i); dialog.showModal(); } };
})();

document.getElementById('work').append(...PROJECTS.map(projectItem));
document.getElementById('more').append(...MORE.map(moreItem));
document.getElementById('jobs').append(...JOBS.map(([company, role, years]) =>
  el('li', '', el('strong', '', company), el('span', '', role), el('span', 'years', years))));
