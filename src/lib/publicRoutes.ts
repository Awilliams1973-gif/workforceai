// Update lastmod only when the page's substantive content changes; omit it when unknown.
export const publicRoutes: { path: string; output: string; title: string; description: string; lastmod?: string }[] = [
  {
    path: '/',
    output: 'index.html',
    title: 'AI Answering Service for Local Trades | WorkforceAI',
    description: 'WorkforceAI helps plumbing, HVAC, electrical, roofing, and contracting businesses answer customers, capture leads, and record appointment requests 24/7.',
    lastmod: '2026-12-05',
  },
  {
    path: '/about',
    output: 'about/index.html',
    title: 'About WorkforceAI',
    description: 'Learn how WorkforceAI helps local service businesses respond to customers, capture leads, and manage appointment requests.',
  },
  {
    path: '/privacy',
    output: 'privacy/index.html',
    title: 'Privacy Policy — WorkforceAI',
    description: 'Read how WorkforceAI handles and protects information.',
  },
  {
    path: '/terms',
    output: 'terms/index.html',
    title: 'Terms of Service — WorkforceAI',
    description: 'Review the terms for using WorkforceAI.',
  },
  {
    path: '/refund',
    output: 'refund/index.html',
    title: 'Refund Policy — WorkforceAI',
    description: 'Review the WorkforceAI refund policy.',
  },
  {
    path: '/contact',
    output: 'contact/index.html',
    title: 'Contact WorkforceAI | Support and Product Questions',
    description: 'Contact WorkforceAI with questions about the AI answering service, your account, your data, or getting started with a product demo.',
    lastmod: '2026-12-05',
  },
];
