// ============================================================================
//  Kantin Online (Group 5) — REPORT & SLIDES CONFIGURATION
// ----------------------------------------------------------------------------
//  Fill in the real team data below, then regenerate both PDFs:
//
//      cd <repo root>
//      npm --prefix tools install        (first time only)
//      npm run docs:report
//      npm run docs:slides
//
//  Outputs:
//      docs/report/Kantin-Online-Group5-Report.pdf   (A4, 12 pages, English)
//      docs/report/Kantin-Online-Group5-Slides.pdf   (16:9, 14 slides, English)
//
//  NOTE: Each member MUST also have commits under their own GitHub account —
//  see docs/CONTRIBUTION_LOG.md. The report's contribution-log page is filled
//  from this file; replace the «placeholders» before submitting to SPADA.
// ============================================================================

const config = {
  group: 'Group 5',
  product: 'Kantin Online',
  tagline: 'Skip the queue · Kantin UBBG',
  course: 'Cloud Computing · ILKOM REG-01',
  campus: 'Universitas Bina Bangsa Getsempena',
  topic: 'Containers & Microservices',
  period: 'December 2026',
  reportTitle: 'Kantin Online — Group 5 — Final Project Report',
  slidesTitle: 'Kantin Online — Group 5 — Final Presentation',

  // Public URLs (must stay live over HTTPS until grades are announced)
  liveUrl: 'https://g5.cloud-projects.web.id',
  apiUrl: 'https://api-g5.cloud-projects.web.id',
  workerUrl: 'https://worker-g5.cloud-projects.web.id',
  repoUrl: 'https://github.com/klaud-ubbg/grup-5-kantin-online',
  renderApiHost: 'kantin-api-g5.onrender.com',
  renderWorkerHost: 'kantin-worker-g5.onrender.com',

  // Replace with the real team members (shown on the cover, slides, contribution log)
  members: [
    { name: '«Member 1 — Full Name»', nim: '«NIM»', github: '«@github»', role: 'Team lead · Backend & Cloud' },
    { name: '«Member 2 — Full Name»', nim: '«NIM»', github: '«@github»', role: 'Frontend & UI/UX' },
    { name: '«Member 3 — Full Name»', nim: '«NIM»', github: '«@github»', role: 'Worker, Queue, QA & Testing' },
    { name: '«Member 4 — Full Name»', nim: '«NIM»', github: '«@github»', role: 'Cloud Mapping, Deployment, Docs & Demo' },
  ],

  // Set to false once the real members are filled in (only silences the console reminder)
  hasPlaceholders: true,
};

export default config;
