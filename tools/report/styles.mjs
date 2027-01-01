// Shared print CSS for the A4 report (English). Used by tools/build-report.mjs.
// Flat editorial palette — no gradients: cream #F7F1E4 · paper #FFFCF5 · ink #17221C
// deep green #1F5D42 · terracotta #C8451B · amber #F0B24A · red #9A2E1B.
export const REPORT_CSS = String.raw`
@page { size: 210mm 297mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
  color: #17221C; background: #E6DDCD; font-size: 8.15pt; line-height: 1.4;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
  font-feature-settings: 'ss01' on, 'cv11' on;
}
.page {
  width: 210mm; height: 296.6mm; background: #FFFCF5; position: relative;
  padding: 8.2mm 12mm 6.2mm; display: flex; flex-direction: column; overflow: hidden;
  break-after: page; page-break-after: always;
}
.page:last-child { break-after: auto; page-break-after: auto; }
.page--cream { background: #F7F1E4; }
.page--dark { background: #17221C; color: #F7F1E4; }

.topbar {
  display: flex; justify-content: space-between; align-items: center;
  padding-bottom: 1.6mm; border-bottom: 0.3mm solid #E3D8C6; margin-bottom: 3.2mm;
  font-family: 'JetBrains Mono', monospace; font-size: 5.9pt; letter-spacing: 0.1em;
  text-transform: uppercase; color: #6B756D; flex: none;
}
.topbar .brand { display: flex; align-items: center; gap: 1.8mm; color: #17221C; font-weight: 700; }
.topbar .brand img { height: 4.8mm; width: 4.8mm; border-radius: 1.2mm; }
.content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 2.7mm; }
.footer {
  flex: none; display: flex; justify-content: space-between; align-items: center;
  border-top: 0.3mm solid #E3D8C6; margin-top: 2.4mm; padding-top: 1.6mm;
  font-family: 'JetBrains Mono', monospace; font-size: 5.9pt; letter-spacing: 0.08em;
  text-transform: uppercase; color: #6B756D;
}
.footer b { color: #17221C; font-weight: 700; }

.eyebrow {
  display: flex; align-items: center; gap: 2mm; font-family: 'JetBrains Mono', monospace;
  font-size: 6.8pt; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase;
  color: #A5350F; margin-bottom: 1.4mm;
}
.eyebrow::before { content: ''; width: 5mm; height: 0.55mm; background: #C8451B; border-radius: 1mm; }
.title {
  font-family: 'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif; font-weight: 800;
  font-size: 21pt; line-height: 1.02; letter-spacing: -0.022em; margin: 0; color: #17221C;
}
.title em { font-style: normal; color: #C8451B; }
.sub { font-size: 8.6pt; line-height: 1.4; color: #5D665F; margin: 1.2mm 0 0; max-width: 176mm; }
.head { flex: none; }
.h2 { font-family: 'Bricolage Grotesque', sans-serif; font-size: 10.1pt; font-weight: 700; letter-spacing: -0.01em; margin: 0; line-height: 1.15; }
.h3 { font-family: 'Bricolage Grotesque', sans-serif; font-size: 8.7pt; font-weight: 700; margin: 0; line-height: 1.2; }
.small { font-size: 7.1pt; line-height: 1.38; }
.tiny { font-size: 6.35pt; line-height: 1.36; }
.muted { color: #5D665F; }
.orange { color: #A5350F; }
.green { color: #1F5D42; }
.amber { color: #8A5A12; }
.bold { font-weight: 700; }
.mono { font-family: 'JetBrains Mono', monospace; font-size: 6.25pt; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.code {
  font-family: 'JetBrains Mono', monospace; font-size: 6.1pt; background: #EFE6D3;
  border: 0.25mm solid #E3D8C6; border-radius: 1mm; padding: 0.1mm 0.8mm;
  white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.25;
  -webkit-box-decoration-break: clone; box-decoration-break: clone;
}
p { margin: 0; }
p + p { margin-top: 1.4mm; }
ul.clean { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 0.9mm; }
ul.clean li { position: relative; padding-left: 3.3mm; }
ul.clean li::before {
  content: ''; position: absolute; left: 0.3mm; top: 1.3mm; width: 1.35mm; height: 1.35mm;
  border-radius: 50%; background: #C8451B;
}
ul.clean li.green::before { background: #1F5D42; }
ul.clean li.amber::before { background: #F0B24A; }
a { color: inherit; text-decoration: none; }

.card {
  background: #FFFFFF; border: 0.3mm solid #E3D8C6; border-radius: 3mm;
  padding: 2.7mm 3.3mm; box-shadow: 0 0.5mm 1.4mm rgba(23,34,28,0.035);
}
.card--cream { background: #F7F1E4; }
.card--peach { background: #F9E4DA; border-color: #F3D2C4; }
.card--ink { background: #17221C; color: #F7F1E4; border-color: #17221C; }
.card--ink .muted { color: #B8C4BC; }
.card--ink .code { background: #25352C; border-color: #3A4A40; color: #F3D2C4; }
.card--flat { box-shadow: none; }
.card--tight { padding: 2.1mm 2.7mm; }

.g2, .g3, .g4 { display: grid; gap: 2.6mm; align-items: stretch; }
.g2 > *, .g3 > *, .g4 > * { min-width: 0; }
.g2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.g4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.g2--wide { grid-template-columns: 1.35fr 1fr; }
.g2--narrow { grid-template-columns: 0.85fr 1.15fr; }
.row { display: flex; align-items: center; gap: 2mm; }
.row--top { align-items: flex-start; }
.between { justify-content: space-between; }
.wrap { flex-wrap: wrap; }
.grow { flex: 1; min-width: 0; }
.stack { display: flex; flex-direction: column; gap: 2.4mm; }
.stack--sm { gap: 1.4mm; }
.center { text-align: center; }

.pill {
  display: inline-flex; align-items: center; gap: 0.7mm; font-family: 'JetBrains Mono', monospace;
  font-size: 5.5pt; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
  padding: 0.4mm 1.6mm; border-radius: 99mm; white-space: nowrap; line-height: 1.3;
}
.pill--done { background: #DFECE3; color: #164532; }
.pill--live { background: #F9E4DA; color: #A5350F; }
.pill--amber { background: #F8E8C8; color: #7A4E0E; }
.pill--red { background: #FAE7E1; color: #8A2A18; }
.pill--ink { background: #17221C; color: #F7F1E4; }
.pill--ghost { background: #EFE6D3; color: #5D665F; }
.pill--dark { background: #33443A; color: #F3D2C4; }

.num { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 15pt; line-height: 1; letter-spacing: -0.02em; }
.num small { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 7.5pt; font-weight: 600; color: #5D665F; letter-spacing: 0; }
.kpi-label { font-family: 'JetBrains Mono', monospace; font-size: 5.5pt; text-transform: uppercase; letter-spacing: 0.1em; color: #6B756D; margin-bottom: 1mm; }

.tbl { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 7.05pt; line-height: 1.3; }
.tbl th {
  font-family: 'JetBrains Mono', monospace; font-size: 5.4pt; font-weight: 700;
  letter-spacing: 0.08em; text-transform: uppercase; color: #6B756D; text-align: left;
  padding: 0.6mm 1.2mm; border-bottom: 0.4mm solid #17221C; vertical-align: bottom;
}
.tbl td { padding: 0.9mm 1.2mm; border-bottom: 0.25mm solid #EDE3D2; vertical-align: top; overflow-wrap: anywhere; }
.tbl tr:last-child td { border-bottom: none; }
.tbl--compact td { padding: 0.62mm 1.2mm; }
.tbl--compact th { padding: 0.5mm 1.2mm; }
.tbl--zen td { border-bottom: 0.25mm solid #EDE3D2; }
.tbl .r { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tbl .c { text-align: center; }
.tbl td b { font-weight: 700; }
.tbl--dark { color: #F7F1E4; }
.tbl--dark th { color: #B8C4BC; border-color: #C8451B; }
.tbl--dark td { border-color: #33443A; }
.tbl tr.total td { font-weight: 800; border-top: 0.4mm solid #17221C; border-bottom: none; background: #F7F1E4; }
.tbl--dark tr.total td { background: #1E2B24; border-color: #C8451B; }
.tbl .pill { white-space: nowrap; }

.callout {
  display: flex; gap: 2.4mm; align-items: flex-start; background: #F9E4DA;
  border-left: 1mm solid #C8451B; border-radius: 1.6mm; padding: 2.4mm 3mm;
}
.callout--green { background: #DFECE3; border-color: #1F5D42; }
.callout--amber { background: #F8E8C8; border-color: #F0B24A; }
.callout--dark { background: #1E2B24; border-color: #C8451B; color: #F7F1E4; }

.browser { border-radius: 2.6mm; overflow: hidden; border: 0.3mm solid #D9CFBC; background: #FFF; box-shadow: 0 1.2mm 3mm rgba(23,34,28,0.10); }
.browser__bar { height: 4.4mm; background: #EFE6D3; display: flex; align-items: center; gap: 1mm; padding: 0 2mm; border-bottom: 0.25mm solid #DED3C0; }
.browser__bar i { width: 1.5mm; height: 1.5mm; border-radius: 50%; display: block; }
.browser__bar i:nth-child(1) { background: #C8451B; }
.browser__bar i:nth-child(2) { background: #F0B24A; }
.browser__bar i:nth-child(3) { background: #1F5D42; }
.browser__url {
  margin-left: 1.6mm; font-family: 'JetBrains Mono', monospace; font-size: 5.6pt; color: #6B756D;
  background: #FFFCF5; border-radius: 99mm; padding: 0.25mm 2mm; flex: 1; max-width: 95mm;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.browser img { display: block; width: 100%; }
.shot { margin: 0; }
.shot figcaption { margin-top: 1.1mm; font-size: 6.4pt; line-height: 1.34; color: #5D665F; }
.shot figcaption b { color: #17221C; font-weight: 700; }

.stepper { display: flex; align-items: stretch; gap: 0; }
.step { flex: 1; position: relative; padding: 0 2mm 0 0; min-width: 0; }
.step__dot {
  width: 5.2mm; height: 5.2mm; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 7.4pt; background: #17221C; color: #F7F1E4; flex: none;
}
.step__line { position: absolute; top: 2.5mm; left: 6.2mm; right: 0.6mm; height: 0.4mm; background: #E3D8C6; }
.step__name { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 8.8pt; margin-top: 1.5mm; line-height: 1.2; }
.step__meta { font-size: 6.4pt; color: #5D665F; line-height: 1.36; margin-top: 0.5mm; }
.step--amber .step__dot { background: #F0B24A; color: #17221C; }
.step--orange .step__dot { background: #C8451B; color: #FFFCF5; }
.step--green .step__dot { background: #1F5D42; color: #FFFCF5; }
.step--muted .step__dot { background: #EFE6D3; color: #5D665F; }

.flow { display: flex; align-items: stretch; gap: 1.6mm; }
.flow__box {
  flex: 1; background: #FFF; border: 0.3mm solid #E3D8C6; border-radius: 2.2mm; padding: 1.8mm 2.1mm;
  text-align: left; min-width: 0;
}
.flow__box--cream { background: #F7F1E4; }
.flow__box--ink { background: #17221C; color: #F7F1E4; border-color: #17221C; }
.flow__box--ember { background: #C8451B; color: #FFFCF5; border-color: #C8451B; }
.flow__box .k { font-family: 'JetBrains Mono', monospace; font-size: 5.7pt; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.72; }
.flow__box .t { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 8.2pt; margin-top: 0.5mm; line-height: 1.15; }
.flow__box .d { font-size: 6.2pt; line-height: 1.33; margin-top: 0.6mm; color: #5D665F; }
.flow__box--ink .d, .flow__box--ember .d { color: inherit; opacity: 0.86; }
.flow__arrow { flex: none; display: flex; align-items: center; font-family: 'JetBrains Mono', monospace; color: #A9AFA4; font-size: 9pt; }

.bar { display: flex; align-items: center; gap: 2mm; }
.bar__label { width: 41mm; font-size: 6.3pt; line-height: 1.25; flex: none; }
.bar__track { flex: 1; height: 3.2mm; background: #EFE6D3; border-radius: 99mm; overflow: hidden; }
.bar__fill { height: 100%; border-radius: 99mm; background: #C8451B; }
.bar__fill--muted { background: #CFC5B4; }
.bar__fill--green { background: #1F5D42; }
.bar__val { width: 15mm; text-align: right; font-family: 'JetBrains Mono', monospace; font-size: 6.4pt; font-weight: 700; flex: none; }

.server { border: 0.3mm dashed #D5C9B6; border-radius: 2.4mm; padding: 2.2mm 2.6mm; background: #FFFCF5; }
.server__name { font-family: 'JetBrains Mono', monospace; font-size: 6.3pt; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.dot { width: 1.6mm; height: 1.6mm; border-radius: 50%; display: inline-block; background: #1F5D42; flex: none; }
.dot--amber { background: #F0B24A; }
.dot--orange { background: #C8451B; }
.dot--red { background: #9A2E1B; }
.swatch { width: 3.2mm; height: 3.2mm; border-radius: 1mm; flex: none; }
.swatch--orange { background: #C8451B; }
.swatch--red { background: #9A2E1B; }
.swatch--amber { background: #F0B24A; }
.swatch--green { background: #1F5D42; }
.chip {
  display: inline-flex; align-items: center; gap: 1.2mm; background: #FFF; border: 0.3mm solid #E3D8C6;
  border-radius: 99mm; padding: 0.7mm 2.2mm 0.7mm 1.4mm; font-size: 6.9pt; font-weight: 600; white-space: nowrap;
}
.avatar {
  width: 8.4mm; height: 8.4mm; border-radius: 50%; background: #C8451B;
  color: #FFFCF5; display: flex; align-items: center; justify-content: center;
  font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 9.5pt; flex: none;
}
.avatar--ink { background: #17221C; color: #F0B24A; }
.avatar--green { background: #1F5D42; }
.avatar--outline { background: #FFF; color: #17221C; border: 0.3mm dashed #C9C0AE; }

/* ---------------- Cover ---------------- */
.cover { padding: 0; background: #F7F1E4; display: block; }
.cover__inner { position: absolute; inset: 0; padding: 15mm 15mm 11mm; display: flex; flex-direction: column; }
.cover__top { display: flex; justify-content: space-between; align-items: center; }
.cover__top .course { font-family: 'JetBrains Mono', monospace; font-size: 7.2pt; letter-spacing: 0.14em; text-transform: uppercase; color: #5D665F; text-align: right; line-height: 1.6; }
.cover__hero { margin-top: 11mm; display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 8mm; align-items: center; }
.cover__kicker { display: inline-flex; align-items: center; gap: 2mm; font-family: 'JetBrains Mono', monospace; font-size: 7.4pt; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #A5350F; }
.cover__title { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 62pt; line-height: 0.9; letter-spacing: -0.045em; margin: 4mm 0 0; color: #17221C; }
.cover__title em { font-style: normal; color: #C8451B; }
.cover__tag { font-size: 12.5pt; font-weight: 600; color: #2F3D35; margin-top: 4.5mm; line-height: 1.35; }
.cover__desc { font-size: 9.2pt; color: #5D665F; margin-top: 2.6mm; max-width: 98mm; line-height: 1.5; }
.cover__art { position: relative; display: flex; align-items: center; justify-content: center; }
.cover__mark { width: 62mm; height: 62mm; border-radius: 16mm; box-shadow: 0 6mm 14mm rgba(31,93,66,0.20); }
.cover__ring { position: absolute; width: 78mm; height: 78mm; border-radius: 50%; border: 0.4mm dashed #D8CCB8; z-index: -1; }
.cover__stats { margin-top: 9mm; display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
.cover__stat { background: #FFFCF5; border: 0.3mm solid #E3D8C6; border-radius: 3.2mm; padding: 3mm 3.4mm; }
.cover__stat .n { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 16pt; line-height: 1; letter-spacing: -0.02em; }
.cover__stat .l { font-size: 6.9pt; color: #5D665F; line-height: 1.3; margin-top: 1mm; }
.cover__band { margin-top: auto; background: #17221C; color: #F7F1E4; border-radius: 4mm; padding: 5mm 6mm; display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 7mm; }
.cover__band .label { font-family: 'JetBrains Mono', monospace; font-size: 6.2pt; letter-spacing: 0.14em; text-transform: uppercase; color: #F0B24A; margin-bottom: 2mm; }
.cover__team { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm 4mm; }
.cover__member { display: flex; gap: 2mm; align-items: center; }
.cover__member .nm { font-size: 8pt; font-weight: 700; line-height: 1.2; }
.cover__member .rl { font-size: 6.4pt; color: #B8C4BC; line-height: 1.3; }
.cover__meta { display: flex; flex-direction: column; gap: 1.6mm; font-size: 7.6pt; }
.cover__meta .k { font-family: 'JetBrains Mono', monospace; font-size: 6pt; letter-spacing: 0.1em; text-transform: uppercase; color: #B8C4BC; }
.cover__meta a, .cover__meta span.v { color: #F7F1E4; font-weight: 600; }
.cover__foot { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 6.4pt; letter-spacing: 0.1em; text-transform: uppercase; color: #6B756D; margin-top: 4.5mm; }

/* ---------------- Slides helpers (16:9) ---------------- */
.slide {
  width: 1280px; height: 720px; position: relative; overflow: hidden; background: #FFFCF5;
  color: #17221C; padding: 46px 60px 40px; display: flex; flex-direction: column;
  break-after: page; page-break-after: always;
}
.slide:last-child { break-after: auto; page-break-after: auto; }
.slide--dark { background: #17221C; color: #F7F1E4; }
.slide--cream { background: #F7F1E4; }
.slide__top { display: flex; justify-content: space-between; align-items: center; font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: #6B756D; margin-bottom: 18px; flex: none; }
.slide__top .b { display: flex; align-items: center; gap: 9px; color: #17221C; font-weight: 700; }
.slide--dark .slide__top .b { color: #F7F1E4; }
.slide__top img { width: 22px; height: 22px; border-radius: 6px; }
.slide__body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 18px; }
.slide__foot { flex: none; display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: #7A837C; border-top: 1px solid #E3D8C6; padding-top: 10px; margin-top: 14px; }
.slide--dark .slide__foot { border-color: #33443A; color: #8E9B93; }
.s-title { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 40px; line-height: 1.02; letter-spacing: -0.025em; margin: 0; }
.s-title em { font-style: normal; color: #C8451B; }
.s-sub { font-size: 16px; color: #5D665F; line-height: 1.45; max-width: 980px; }
.slide--dark .s-sub { color: #B8C4BC; }
.s-eyebrow { display: flex; align-items: center; gap: 10px; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; letter-spacing: 2.2px; text-transform: uppercase; color: #A5350F; }
.s-eyebrow::before { content: ''; width: 28px; height: 3px; border-radius: 4px; background: #C8451B; }
.s-h2 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 19px; margin: 0; line-height: 1.2; }
.s-h3 { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 700; font-size: 16px; margin: 0; line-height: 1.2; }
.s-body { font-size: 13.5px; line-height: 1.48; color: #2F3D35; }
.s-small { font-size: 11.5px; line-height: 1.42; color: #5D665F; }
.s-tiny { font-size: 10px; line-height: 1.38; color: #5D665F; }
.s-mono { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; }
.s-card { background: #FFF; border: 1px solid #E3D8C6; border-radius: 16px; padding: 18px 20px; box-shadow: 0 4px 14px rgba(23,34,28,0.04); }
.s-card--cream { background: #F7F1E4; }
.s-card--peach { background: #F9E4DA; border-color: #F3D2C4; }
.s-card--ink { background: #17221C; color: #F7F1E4; border-color: #17221C; }
.s-card--ink .s-small, .s-card--ink .s-tiny { color: #B8C4BC; }
.s-card--ember { background: #C8451B; color: #FFFCF5; border: none; }
.s-card--ember .s-small, .s-card--ember .s-tiny { color: rgba(255,252,245,0.88); }
.s-grid { display: grid; gap: 16px; align-items: stretch; }
.s-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.s-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.s-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.s-grid-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.s-row { display: flex; align-items: center; gap: 12px; }
.s-between { justify-content: space-between; }
.s-wrap { flex-wrap: wrap; }
.s-col { display: flex; flex-direction: column; }
.s-gap-6 { gap: 6px; } .s-gap-8 { gap: 8px; } .s-gap-10 { gap: 10px; } .s-gap-12 { gap: 12px; } .s-gap-16 { gap: 16px; } .s-gap-20 { gap: 20px; }
.s-pill { display: inline-flex; align-items: center; gap: 6px; font-family: 'JetBrains Mono', monospace; font-size: 9.5px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; padding: 4px 10px; border-radius: 99px; white-space: nowrap; background: #EFE6D3; color: #5D665F; }
.s-pill--done { background: #DFECE3; color: #164532; }
.s-pill--live { background: #F9E4DA; color: #A5350F; }
.s-pill--amber { background: #F8E8C8; color: #7A4E0E; }
.s-pill--red { background: #FAE7E1; color: #8A2A18; }
.s-pill--dark { background: #33443A; color: #F3D2C4; }
.s-pill--ghost { background: #33443A; color: #F7F1E4; }
.s-num { font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 38px; line-height: 1; letter-spacing: -0.02em; }
.s-num small { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px; font-weight: 600; color: #5D665F; letter-spacing: 0; }
.s-label { font-family: 'JetBrains Mono', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 1.4px; color: #6B756D; margin-bottom: 6px; }
.s-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; line-height: 1.32; }
.s-tbl th { font-family: 'JetBrains Mono', monospace; font-size: 9.5px; letter-spacing: 1px; text-transform: uppercase; color: #6B756D; text-align: left; padding: 7px 10px; border-bottom: 2px solid #17221C; }
.s-tbl td { padding: 8px 10px; border-bottom: 1px solid #EDE3D2; vertical-align: top; }
.s-tbl tr:last-child td { border-bottom: none; }
.s-tbl .r { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.s-tbl--dark { color: #F7F1E4; }
.s-tbl--dark th { color: #B8C4BC; border-color: #C8451B; }
.s-tbl--dark td { border-color: #33443A; }
.s-tbl tr.total td { font-weight: 800; border-top: 2px solid #17221C; border-bottom: none; background: #F7F1E4; }
.s-tbl--dark tr.total td { background: #1E2B24; border-color: #C8451B; }
.s-arrow { font-family: 'JetBrains Mono', monospace; color: #A9AFA4; font-size: 18px; flex: none; }
.s-chip { display: inline-flex; align-items: center; gap: 6px; background: #FFF; border: 1px solid #E3D8C6; border-radius: 99px; padding: 5px 12px 5px 8px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.s-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; background: #1F5D42; flex: none; }
.s-dot--amber { background: #F0B24A; } .s-dot--orange { background: #C8451B; } .s-dot--red { background: #9A2E1B; } .s-dot--muted { background: #E3D8C6; }
.s-browser { border-radius: 14px; overflow: hidden; border: 1px solid #D9CFBC; background: #FFF; box-shadow: 0 8px 26px rgba(23,34,28,0.12); }
.s-browser__bar { height: 26px; background: #EFE6D3; display: flex; align-items: center; gap: 6px; padding: 0 12px; border-bottom: 1px solid #DED3C0; }
.s-browser__bar i { width: 8px; height: 8px; border-radius: 50%; display: block; background: #CFC5B4; }
.s-browser__bar i:nth-child(1) { background: #C8451B; } .s-browser__bar i:nth-child(2) { background: #F0B24A; } .s-browser__bar i:nth-child(3) { background: #1F5D42; }
.s-browser__url { margin-left: 8px; font-family: 'JetBrains Mono', monospace; font-size: 9px; color: #6B756D; background: #FFFCF5; border-radius: 99px; padding: 2px 12px; flex: 1; max-width: 480px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.s-browser img { display: block; width: 100%; }
.s-avatar { width: 40px; height: 40px; border-radius: 50%; background: #C8451B; color: #FFFCF5; display: flex; align-items: center; justify-content: center; font-family: 'Bricolage Grotesque', sans-serif; font-weight: 800; font-size: 15px; flex: none; }
.s-avatar--outline { background: #FFF; color: #17221C; border: 1.5px dashed #C9C0AE; }
.s-avatar--ink { background: #17221C; color: #F0B24A; }
.s-avatar--green { background: #1F5D42; }
.s-bar { height: 14px; border-radius: 99px; background: #EFE6D3; overflow: hidden; }
.s-bar > span { display: block; height: 100%; border-radius: 99px; background: #C8451B; }
.s-bar--muted > span { background: #CFC5B4; }
.s-bar--green > span { background: #1F5D42; }
.s-callout { display: flex; gap: 14px; align-items: flex-start; background: #F9E4DA; border-left: 5px solid #C8451B; border-radius: 10px; padding: 14px 18px; }
.s-callout--dark { background: #1E2B24; border-color: #C8451B; color: #F7F1E4; }
.s-callout--green { background: #DFECE3; border-color: #1F5D42; }
.s-code { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; background: #EFE6D3; border: 1px solid #E3D8C6; border-radius: 6px; padding: 1px 6px; white-space: nowrap; }
.s-kbd { display: inline-block; width: 12px; height: 12px; border-radius: 4px; flex: none; }
`;
