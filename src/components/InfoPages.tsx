import type { ReactNode } from 'react';
import { Mail } from 'lucide-react';
import type { View } from '@/lib/types';
import { FOUNDER } from '@/lib/founder';
import PublicLink from '@/components/PublicLink';

const CONTACT_EMAIL = 'altwanwilliams22@gmail.com';
const LAST_UPDATED = 'December 2, 2026';

type InfoView = Extract<View, 'about' | 'privacy' | 'terms' | 'refund' | 'contact'>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 space-y-3 text-slate-600">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function EmailLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-teal-600 hover:text-teal-700">
      {CONTACT_EMAIL}
    </a>
  );
}

function AboutPage() {
  return (
    <>
      {FOUNDER && (
        <div className="mb-8 flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6">
          {FOUNDER.photoUrl && (
            <img src={FOUNDER.photoUrl} alt={`${FOUNDER.name}, founder of WorkforceAI`} className="h-16 w-16 rounded-full object-cover" />
          )}
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Why {FOUNDER.name} built WorkforceAI</h2>
            <div className="mt-2 space-y-2 text-slate-600">
              {FOUNDER.story.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <a
              href={FOUNDER.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block font-medium text-teal-600 hover:text-teal-700"
            >
              {FOUNDER.name} on LinkedIn
            </a>
          </div>
        </div>
      )}
      <p className="text-lg leading-relaxed text-slate-700">
        WorkforceAI helps local service businesses respond to customers faster, capture more opportunities, and spend less time tied to the phone. We bring practical AI assistance into the everyday work of plumbing, HVAC, electrical, roofing, and contracting teams.
      </p>
      <Section title="Built for the realities of service work">
        <p>
          When owners and technicians are on a job, they cannot always answer every call or message. A missed inquiry can mean a customer moves on before the business has a chance to respond. WorkforceAI is designed to help teams stay responsive while they focus on serving customers in the field.
        </p>
      </Section>
      <Section title="One connected workspace">
        <p>
          WorkforceAI brings customer conversations, leads, appointment requests, and business information together in one place. The AI Receptionist can answer common questions, collect contact details, and route requests to the team. Other AI employee tools support sales follow-up, appointment coordination, marketing drafts, and review management.
        </p>
      </Section>
      <Section title="AI with people in control">
        <p>
          AI should assist a business, not make unchecked commitments on its behalf. Business owners provide the services, hours, policies, and other details the AI uses. Teams can review conversations, follow up with leads, and handle requests that need a person. Appointment requests should be confirmed by the business before customers rely on them.
        </p>
      </Section>
      <Section title="Our approach">
        <List items={[
          'Focus on useful workflows for local service businesses.',
          'Make customer requests visible and easy for the team to follow up.',
          'Use business-provided information rather than inventing prices or policies.',
          'Keep owners in control of customer commitments and business decisions.',
        ]} />
      </Section>
      <Section title="Get started">
        <p>
          Explore the free AI business audit to estimate where unanswered inquiries may be costing your business opportunities, or contact us with questions about WorkforceAI.
        </p>
        <p>
          WorkforceAI is evolving with feedback from service businesses. We aim to make AI practical, transparent, and genuinely helpful for the people who run and serve those businesses.
        </p>
      </Section>
    </>
  );
}

function PrivacyPolicy() {
  return (
    <>
      <p className="text-slate-600">
        This policy explains what information WorkforceAI collects, how it is used, and the choices you have. By using
        the service you agree to this policy.
      </p>
      <Section title="Information we collect">
        <List
          items={[
            'Account information: your name, email address, business name, and password (stored securely by our authentication provider).',
            'Business data you or your AI employees collect: leads, appointment requests, knowledge-base content, and settings.',
            'Chat and conversation content: messages that visitors send to the chat widget and the AI replies.',
            'Free AI audit submissions: the business details and contact information you submit.',
            'Technical data: error reports, basic diagnostics, and website usage events used to operate and improve the service.',
          ]}
        />
      </Section>
      <Section title="How we use information">
        <List
          items={[
            'To provide, operate, and improve the service, including answering customers, capturing leads, and recording appointment requests.',
            'To send account emails such as confirmations and password resets.',
            'To protect the service against abuse, spam, and fraud.',
            'To respond to your questions and support requests.',
          ]}
        />
        <p>We do not sell your personal information.</p>
      </Section>
      <Section title="Service providers">
        <p>We use trusted providers to run the service. They process data only to perform services for us:</p>
        <List
          items={[
            'Supabase: database, authentication, and server functions.',
            'Vercel: website hosting.',
            'OpenAI: generates AI replies. Chat messages are sent to OpenAI to produce a response.',
            'Cloudflare Turnstile: bot protection on public forms and chat.',
            'Google Analytics: website usage measurement when configured for the site.',
            'Vercel Analytics: aggregated website usage measurement.',
            'HeyCatch: website and application usage measurement.',
            'Resend: delivery of account emails.',
            'Sentry: error monitoring.',
          ]}
        />
      </Section>
      <Section title="AI-generated responses">
        <p>
          AI employees generate replies automatically and can make mistakes. Customers are told they are chatting with an
          AI assistant, and business owners are responsible for reviewing the leads and appointment requests it records.
        </p>
      </Section>
      <Section title="Data retention and your choices">
        <p>
          We keep your data while your account is active and as needed to provide the service. You can ask us to access,
          correct, or delete your account and associated data by emailing <EmailLink />. We will respond within a
          reasonable time.
        </p>
      </Section>
      <Section title="Security">
        <p>
          We use access controls, encryption in transit, and per-business data isolation to protect information. No
          system is completely secure, so we cannot guarantee absolute security.
        </p>
      </Section>
      <Section title="Children">
        <p>The service is intended for businesses and is not directed to children under 13.</p>
      </Section>
      <Section title="Changes to this policy">
        <p>We may update this policy. The date at the top shows when it last changed.</p>
      </Section>
      <Section title="Contact">
        <p>
          Questions about privacy? Email <EmailLink />.
        </p>
      </Section>
    </>
  );
}

function TermsOfService() {
  return (
    <>
      <p className="text-slate-600">
        These terms govern your use of WorkforceAI. By creating an account or using the service you agree to them.
      </p>
      <Section title="The service">
        <p>
          WorkforceAI provides AI employees that answer customer questions, capture leads, and help request
          appointments for local service businesses. Features may change as the product develops.
        </p>
      </Section>
      <Section title="Your account">
        <List
          items={[
            'You must provide accurate information and keep your password confidential.',
            'You are responsible for activity under your account.',
            'You must be able to form a binding contract and use the service for business purposes.',
          ]}
        />
      </Section>
      <Section title="Acceptable use">
        <p>You agree not to:</p>
        <List
          items={[
            'Use the service for unlawful, deceptive, harassing, or abusive purposes.',
            'Attempt to access other customers’ data or disrupt or reverse engineer the service.',
            'Send spam, or use the AI employees to impersonate a human or another business.',
            'Upload content that you do not have the right to use.',
          ]}
        />
      </Section>
      <Section title="AI output">
        <p>
          AI-generated responses may be inaccurate or incomplete. You are responsible for the information you provide to
          the AI, for reviewing the leads and appointment requests it records, and for confirming prices, availability,
          and commitments with your customers. AI replies are not professional, legal, or safety advice.
        </p>
      </Section>
      <Section title="Your data">
        <p>
          You keep ownership of the content and business data you provide. You give us permission to process it to
          operate the service, as described in our Privacy Policy.
        </p>
      </Section>
      <Section title="Fees">
        <p>
          You can use WorkforceAI for free. Paid plans (Starter at $49/month and Professional at $149/month) are
          billed monthly through Stripe when you subscribe from Plans &amp; Billing, and our Refund Policy applies.
          To change or cancel a plan, email <EmailLink />.
        </p>
      </Section>
      <Section title="Availability and changes">
        <p>
          We work to keep the service available but do not guarantee uninterrupted operation. We may modify or
          discontinue features, and may suspend accounts that violate these terms.
        </p>
      </Section>
      <Section title="Disclaimer and limitation of liability">
        <p>
          The service is provided “as is” without warranties of any kind. To the fullest extent permitted by law,
          WorkforceAI is not liable for indirect, incidental, or consequential damages, or for lost profits or leads
          arising from use of the service.
        </p>
      </Section>
      <Section title="Ending your account">
        <p>
          You may stop using the service at any time and request account deletion by emailing <EmailLink />.
        </p>
      </Section>
      <Section title="Changes and contact">
        <p>
          We may update these terms; continued use means you accept the changes. Questions? Email <EmailLink />.
        </p>
      </Section>
    </>
  );
}

function RefundPolicy() {
  return (
    <>
      <p className="text-slate-600">
        This policy explains how refunds work for WorkforceAI.
      </p>
      <Section title="Free access">
        <p>
          You can start for free without a credit card. There is nothing to refund while you are using free access.
        </p>
      </Section>
      <Section title="Paid plans">
        <p>
          Paid plans are billed monthly through Stripe. You can cancel at any time by emailing <EmailLink />, and
          your plan stays active until the end of the period you have already paid for. If you believe a charge was
          made in error, or you are unhappy in your first billing period, email us and we will review a refund
          request promptly.
        </p>
      </Section>
      <Section title="Billing questions">
        <p>
          If you believe you were charged in error, email <EmailLink /> and we will review it promptly.
        </p>
      </Section>
    </>
  );
}

function ContactPage() {
  return (
    <>
      <p className="text-slate-600">
        WorkforceAI is an AI answering service for local service businesses. Contact us with questions about the product, your account, or your data.
      </p>
      <div className="mt-8 flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Email us</h2>
          <p className="mt-1">
            <EmailLink />
          </p>
          <p className="mt-2 text-sm text-slate-500">We aim to reply within one business day.</p>
        </div>
      </div>
      <Section title="Want to see it in action?">
        <p>Start with the free AI audit to see how many customers you may be missing.</p>
      </Section>
    </>
  );
}

const pages: Record<InfoView, { title: string; showUpdated: boolean; body: () => ReactNode }> = {
  about: { title: 'About WorkforceAI', showUpdated: false, body: AboutPage },
  privacy: { title: 'Privacy Policy', showUpdated: true, body: PrivacyPolicy },
  terms: { title: 'Terms of Service', showUpdated: true, body: TermsOfService },
  refund: { title: 'Refund Policy', showUpdated: true, body: RefundPolicy },
  contact: { title: 'Contact us', showUpdated: false, body: ContactPage },
};

const relatedPages: Record<InfoView, InfoView[]> = {
  about: ['contact', 'privacy', 'terms', 'refund'],
  contact: ['about', 'privacy', 'terms', 'refund'],
  privacy: ['about', 'contact', 'terms', 'refund'],
  terms: ['about', 'contact', 'privacy', 'refund'],
  refund: ['about', 'contact', 'privacy', 'terms'],
};

export default function InfoPages({ view }: { view: InfoView }) {
  const page = pages[view];
  const Body = page.body;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <PublicLink view="home" className="font-medium text-teal-600 hover:text-teal-700">Home</PublicLink>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{page.title}</span>
      </nav>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{page.title}</h1>
      {page.showUpdated && <p className="mt-2 text-sm text-slate-500">Last updated: {LAST_UPDATED}</p>}
      <div className="mt-6">
        <Body />
      </div>
      <aside aria-label="Related" className="mt-10 border-t border-slate-200 pt-6">
        <h2 className="text-xl font-semibold text-slate-900">Related</h2>
        <ul className="mt-3 space-y-2">
          {relatedPages[view].map((related) => (
            <li key={related}>
              <PublicLink view={related} className="font-medium text-teal-600 hover:text-teal-700">
                {pages[related].title}
              </PublicLink>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
