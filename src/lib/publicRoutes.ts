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
    title: 'AI for Local Service Businesses | About WorkforceAI',
    description: 'Learn how WorkforceAI helps local service businesses respond to customers, capture leads, and manage appointment requests.',
  },
  {
    path: '/privacy',
    output: 'privacy/index.html',
    title: 'WorkforceAI Privacy Policy | Data and Security',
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
    title: 'WorkforceAI Refund Policy | Billing and Refunds',
    description: 'Review the WorkforceAI refund policy.',
  },
  {
    path: '/contact',
    output: 'contact/index.html',
    title: 'Contact WorkforceAI | Support and Product Questions',
    description: 'Contact WorkforceAI with questions about the AI answering service, your account, your data, or getting started with a product demo.',
    lastmod: '2026-12-05',
  },
  {
    path: '/vs/rosie',
    output: 'vs/rosie/index.html',
    title: 'WorkforceAI vs Rosie: Pricing and Features Compared',
    description: 'Compare WorkforceAI and Rosie for small local businesses: flat monthly pricing versus minute plans, free plan, and where each one answers.',
    lastmod: '2026-12-05',
  },
  {
    path: '/vs/answering-service',
    output: 'vs/answering-service/index.html',
    title: 'WorkforceAI vs a Human Answering Service',
    description: 'Flat $0, $49 or $149 monthly plans versus a metered human answering service. See which fits a plumbing, HVAC, electrical or roofing business.',
    lastmod: '2026-12-05',
  },
  {
    path: '/changelog',
    output: 'changelog/index.html',
    title: 'WorkforceAI Changelog | Product Updates and Releases',
    description: 'Dated list of what has shipped in WorkforceAI.',
  },
];
