import type { ReactNode } from 'react';
import { useAppStore } from '@/lib/store';
import type { View } from '@/lib/types';
import PublicLink from '@/components/PublicLink';

type ContentView = Extract<View, 'vs-rosie' | 'vs-answering-service' | 'changelog'>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 space-y-3 text-slate-600">{children}</div>
    </section>
  );
}

function CompareTable({ rows, other }: { rows: [string, string, string][]; other: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-slate-50 text-slate-900">
          <tr>
            <th className="px-4 py-3 font-semibold"> </th>
            <th className="px-4 py-3 font-semibold">WorkforceAI</th>
            <th className="px-4 py-3 font-semibold">{other}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, ours, theirs]) => (
            <tr key={label} className="border-t border-slate-200 align-top">
              <th scope="row" className="px-4 py-3 font-medium text-slate-900">{label}</th>
              <td className="px-4 py-3 text-slate-600">{ours}</td>
              <td className="px-4 py-3 text-slate-600">{theirs}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BotFailureFaq() {
  return (
    <Section title="What if the AI can’t answer a question?">
      <p>
        It hands the conversation to you or your team with a full summary, and you can take over anytime from the
        conversation center. The AI only records appointment requests; nothing is confirmed until your team confirms it.
      </p>
    </Section>
  );
}

function CallToAction() {
  const { setView } = useAppStore();
  return (
    <div className="mt-10 flex flex-col gap-3 sm:flex-row">
      <button type="button" onClick={() => setView('auth')} className="btn-primary w-full sm:w-auto">
        Start free - no credit card
      </button>
      <button type="button" onClick={() => setView('audit')} className="btn-secondary w-full sm:w-auto">
        Get Your Free AI Audit
      </button>
    </div>
  );
}

function VsRosie() {
  return (
    <>
      <p className="text-lg leading-relaxed text-slate-700">
        Rosie and WorkforceAI both help small local businesses respond to customers. WorkforceAI has a free plan;
        paid plans for both start at $49 a month. The differences are what you pay for and where the AI answers.
      </p>
      <Section title="Side by side">
        <CompareTable
          other="Rosie"
          rows={[
            ['Entry price', '$0 Free, then $49/mo Starter', 'Starts at $49/mo'],
            ['How usage is priced', 'Flat monthly plans: $0, $49, $149', 'Plans include a set number of minutes (for example 250 minutes on the $49 plan)'],
            ['Free plan', 'Yes, no credit card', '7-day free trial'],
            ['Annual billing', 'Monthly only today', 'Annual billing with two months free'],
            ['Where it answers', 'Your website chat first; phone can be connected when you’re ready', 'Phone calls and website chat'],
          ]}
        />
        <p className="text-sm text-slate-500">
          Rosie details are from its <a href="https://heyrosie.com/pricing" className="underline">public pricing page</a> (checked December 5, 2026) and may have changed; check before you decide.
        </p>
      </Section>
      <Section title="Pick WorkforceAI if">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>You want a plan that stays free until you choose to upgrade.</li>
          <li>You would rather pay a flat monthly price than watch a minutes balance.</li>
          <li>Your customers reach you through your website first.</li>
        </ul>
      </Section>
      <Section title="Pick Rosie if">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Answering live phone calls today is the main thing you need.</li>
          <li>You want an annual plan with months free.</li>
        </ul>
      </Section>
      <BotFailureFaq />
      <CallToAction />
    </>
  );
}

function VsAnsweringService() {
  return (
    <>
      <p className="text-lg leading-relaxed text-slate-700">
        A human answering service puts a person on the phone for you. WorkforceAI answers customers with AI and hands
        anything it can’t handle back to you. Here is how they compare for a plumbing, HVAC, electrical or roofing
        business.
      </p>
      <Section title="Side by side">
        <CompareTable
          other="Human answering service"
          rows={[
            ['Monthly cost', '$0, $49 or $149 flat', 'Varies by provider; most charge per call or per minute'],
            ['Pricing predictability', 'Same price every month', 'Varies with how many calls you get'],
            ['After hours', '24/7', 'Depends on the service and plan'],
            ['Who answers', 'AI trained on your services, prices, hours and service area', 'A live person reading from your script'],
            ['Phone calls', 'Website chat first; phone can be connected when you’re ready', 'Phone is the core of the service'],
            ['Who confirms the job', 'You or your team confirm every appointment request', 'Varies by service'],
          ]}
        />
        <p className="text-sm text-slate-500">Answering service pricing and terms vary by provider; check each provider’s current pricing.</p>
      </Section>
      <Section title="When a human service is the better fit">
        <p>
          If most of your leads call by phone and you need a real person to talk through each call, a human service
          covers that. Many owners start with WorkforceAI’s free plan on their website and keep their current phone
          setup until they’re ready to change it.
        </p>
      </Section>
      <BotFailureFaq />
      <CallToAction />
    </>
  );
}

// Entries are drawn from the project's shipped history, newest first.
const changelog: { date: string; title: string; detail: string }[] = [
  {
    date: 'November 10, 2026',
    title: 'Plans & Billing in the dashboard',
    detail: 'Subscribe to Starter or Professional from your dashboard. /pricing now opens the pricing section.',
  },
  {
    date: 'October 28, 2026',
    title: 'Follow-up dates on leads',
    detail: 'Set a follow-up date on any lead so nothing sits untouched.',
  },
  {
    date: 'October 18, 2026',
    title: 'Password recovery',
    detail: 'Reset your password by email from the sign-in page.',
  },
];

function Changelog() {
  return (
    <>
      <p className="text-lg leading-relaxed text-slate-700">What we’ve shipped for WorkforceAI, newest first.</p>
      <ul className="mt-6 space-y-6">
        {changelog.map((entry) => (
          <li key={entry.title} className="border-l-2 border-teal-600 pl-4">
            <time className="text-sm font-medium text-slate-500">{entry.date}</time>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{entry.title}</h2>
            <p className="mt-1 text-slate-600">{entry.detail}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

const pages: Record<ContentView, { title: string; body: () => ReactNode }> = {
  'vs-rosie': { title: 'WorkforceAI vs Rosie', body: VsRosie },
  'vs-answering-service': { title: 'WorkforceAI vs a human answering service', body: VsAnsweringService },
  changelog: { title: 'Changelog', body: Changelog },
};

export default function ContentPages({ view }: { view: ContentView }) {
  const page = pages[view];
  const Body = page.body;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm">
        <PublicLink view="home" className="font-medium text-teal-600 hover:text-teal-700">Home</PublicLink>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{page.title}</span>
      </nav>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{page.title}</h1>
      <div className="mt-6">
        <Body />
      </div>
      {view !== 'changelog' && (
        <Section title="Related pages">
          <ul className="list-disc space-y-1.5 pl-5">
            <li><PublicLink view={view === 'vs-rosie' ? 'vs-answering-service' : 'vs-rosie'} className="text-teal-600 hover:text-teal-700">
              {view === 'vs-rosie' ? 'WorkforceAI vs a human answering service' : 'WorkforceAI vs Rosie'}
            </PublicLink></li>
            <li><PublicLink view="about" className="text-teal-600 hover:text-teal-700">About WorkforceAI</PublicLink></li>
            <li><PublicLink view="contact" className="text-teal-600 hover:text-teal-700">Contact WorkforceAI</PublicLink></li>
          </ul>
        </Section>
      )}
    </div>
  );
}
