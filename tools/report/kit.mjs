// Tiny HTML helpers shared by the report pages and slide builders.
import config from '../report-config.mjs';

export const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Plus+Jakarta+Sans:ital,wght@0,400..800;1,400..800&family=JetBrains+Mono:wght@500;700;800&display=swap';
export const TOTAL_REPORT_PAGES = 12;

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const members = config.members.map((m) => ({
  name: esc(m.name),
  nim: esc(m.nim),
  github: esc(m.github),
  role: esc(m.role),
  short: esc(m.name.replace(/^«|»$/g, '').split(/[—–-]/)[0].trim().slice(0, 18) || 'Member'),
}));

export const brandMark = '<img src="img/logo-mark.png" alt="">';

export function frame(n, body, { cls = '', section = 'Final Project Report' } = {}) {
  return `<section class="page ${cls}">
  <div class="topbar">
    <span class="brand">${brandMark}<span>Kantin Online · Group 5</span></span>
    <span>${esc(section)} · ${esc(config.period)}</span>
  </div>
  <div class="content">${body}</div>
  <div class="footer"><span>Cloud Computing · ILKOM REG-01 · UBBG</span><span><b>${String(n).padStart(2, '0')}</b> / ${TOTAL_REPORT_PAGES}</span></div>
</section>`;
}

export function browser(src, url, alt = '', imgStyle = '') {
  return `<div class="browser"><div class="browser__bar"><i></i><i></i><i></i><span class="browser__url">${esc(url)}</span></div><img src="img/${src}" alt="${esc(alt)}"${imgStyle ? ` style="${imgStyle}"` : ''}></div>`;
}

export function fig(src, title, caption, { url = '', imgStyle = '' } = {}) {
  const img = url ? browser(src, url, title, imgStyle) : `<div class="browser"><img src="img/${src}" alt="${esc(title)}"${imgStyle ? ` style="${imgStyle}"` : ''}></div>`;
  return `<figure class="shot">${img}<figcaption><b>${title}</b> — ${caption}</figcaption></figure>`;
}

export const eyebrow = (t) => `<div class="eyebrow">${t}</div>`;
export const pill = (t, kind = 'ghost') => `<span class="pill pill--${kind}">${t}</span>`;
export const done = '<span class="pill pill--done">Done</span>';
export const live = '<span class="pill pill--live">Live</span>';

export function stepper(steps) {
  // steps: [{ num, cls, name, meta, last }]
  return `<div class="stepper">${steps.map((s, i) => `<div class="step ${s.cls || ''}"><div class="step__dot">${s.num}</div>${i < steps.length - 1 ? '<div class="step__line"></div>' : ''}<div class="step__name">${s.name}</div><div class="step__meta">${s.meta}</div></div>`).join('')}</div>`;
}

export function flow(boxes) {
  return `<div class="flow">${boxes.map((b, i) => `${b.arrow === false ? '' : i ? '<div class="flow__arrow">→</div>' : ''}<div class="flow__box ${b.cls || ''}"><div class="k">${b.k}</div><div class="t">${b.t}</div><div class="d">${b.d}</div></div>`).join('')}</div>`;
}

export function barRow(label, widthPct, value, cls = '') {
  return `<div class="bar"><div class="bar__label">${label}</div><div class="bar__track"><div class="bar__fill ${cls}" style="width:${widthPct}%"></div></div><div class="bar__val">${value}</div></div>`;
}
