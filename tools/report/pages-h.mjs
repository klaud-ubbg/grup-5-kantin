// Report page 10: Brand system + remaining product screens.
import { frame, eyebrow, fig, browser, pill } from './kit.mjs';

function brand() {
  const swatches = [
    ['#F7F1E4', 'Cream', 'paper background'],
    ['#17221C', 'Ink', 'text & dark UI'],
    ['#C8451B', 'Terracotta', 'primary accent'],
    ['#1F5D42', 'Deep green', 'brand & ready'],
    ['#F0B24A', 'Amber', 'received / ETA'],
    ['#9A2E1B', 'Brick', 'cancel / error'],
  ];
  const ux = [
    ['01', 'Status is never colour alone', 'Every order state pairs a colour with a label, icon and plain-language note — readable with colour-vision deficiency, in greyscale, and on small screens.'],
    ['02', 'Motion with manners', 'Visible <span class="code">:focus-visible</span> rings, semantic buttons and inputs, ARIA roles and labels on every interactive widget, and a <span class="code">prefers-reduced-motion</span> block that switches animations off.'],
    ['03', 'Tokens, not one-off styles', 'One stylesheet of CSS custom properties defines the cream / ink / green / terracotta palette, radii and borders; three typefaces are loaded once through <span class="code">next/font</span>. No gradients anywhere in the UI.'],
  ];
  const body = `
    <div class="head">
      ${eyebrow('09 · Brand, design system &amp; remaining screens')}
      <h1 class="title">A brand built for speed, <em>an interface that explains itself.</em></h1>
      <p class="sub">Kantin Online is a canteen brand before it is a web app. The identity — a flat deep-green square holding a cream bowl, three steam strokes and an amber dot — reads at 16 pixels as a favicon and at two metres as a banner. The interface keeps the same flat editorial warmth through every state, including empty, loading and error screens.</p>
    </div>

    <div class="g2" style="grid-template-columns:1.02fr 0.98fr;align-items:start">
      <div class="stack">
        <div class="card card--ink" style="padding:3.6mm 4mm">
          <div class="row between"><img src="img/logo-horizontal-dark.png" alt="Kantin Online horizontal logo on dark" style="height:14mm;width:auto"><span class="pill pill--dark">Logo lockup · dark surface</span></div>
          <div class="row" style="gap:2.2mm;margin-top:3.2mm;align-items:flex-start">
            ${swatches.map(([hex, name, role]) => `<div style="flex:1"><div style="height:7mm;border-radius:1.6mm;background:${hex};border:0.25mm solid rgba(255,255,255,0.18)"></div><div class="tiny mono" style="margin-top:1mm;color:#F7F1E4">${hex}</div><div class="tiny" style="color:#B8C4BC;line-height:1.25">${name} · ${role}</div></div>`).join('')}
          </div>
        </div>
        <div class="card card--cream card--tight">
          <div class="row between" style="margin-bottom:1.4mm"><h2 class="h2">One mark, every surface</h2><span class="tiny mono muted">brand/ + apps/web/public/brand</span></div>
          <ul class="clean tiny">
            <li><b>The idea.</b> A cream bowl with three steam strokes and an amber sun dot inside a flat deep-green rounded square — food-first, no gradients, no drop shadows, no emoji. The wordmark pairs <b>Kantin</b> (ink) with <b>Online</b> (terracotta) in Bricolage Grotesque.</li>
            <li><b>The kit.</b> Hand-written SVG sources for the mark, horizontal and stacked lockups in light and dark versions; PNG exports at 16, 32, 64, 180, 192, 512 and 1024 px; favicons, Apple touch icon, PWA icons and a 1200 × 630 Open Graph card — regenerated with <span class="code">tools/render-brand.mjs</span> and <span class="code">tools/render-og.mjs</span>.</li>
            <li><b>The voices.</b> <b>Bricolage Grotesque</b> for display, <b>Plus Jakarta Sans</b> for body copy, <b>JetBrains Mono</b> for order codes and technical labels. Brand rules live in <span class="code">brand/README.md</span>.</li>
          </ul>
        </div>
      </div>
      ${fig('admin-menu.jpg', 'Kitchen Console — Menu management', 'search, category tabs, inline editing of price, preparation time, badge and availability, and “Add menu item” with a PNG photo upload — the same menu the storefront reads.', { url: 'https://g5.cloud-projects.web.id/admin', imgStyle: 'object-position:top' })}
    </div>

    <div class="g3">
      ${fig('menu.jpg', 'Storefront — menu', 'real dish photos, category tabs, search, prep-time chips, badges and clear rupiah prices; sold-out dishes stay visible but cannot be added to the cart.', { url: 'https://g5.cloud-projects.web.id/#menu' })}
      ${fig('lookup.jpg', 'Track — code lookup', 'a forgiving code field (accepts k5-7q2m, 7Q2M, …) plus a short explanation of the Received → Preparing → Ready journey.', { url: 'https://g5.cloud-projects.web.id/track' })}
      ${fig('track-preparing.jpg', 'Live tracking — Preparing', 'the progress stepper, live ETA, order items and the audit timeline built from order_events, updated over SSE without a refresh.', { url: 'https://g5.cloud-projects.web.id/track/K5-9XK4', imgStyle: 'height:43mm;object-fit:cover;object-position:top' })}
    </div>

    <div class="g3">
      ${ux.map(([n, t, d]) => `<div class="card card--tight"><div class="row" style="gap:2mm;margin-bottom:1mm"><span class="pill pill--live">${n}</span><h3 class="h2">${t}</h3></div><div class="tiny muted">${d}</div></div>`).join('')}
    </div>`;
  return frame(10, body);
}

export function pagesH() {
  return [brand()];
}
