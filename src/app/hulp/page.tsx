import Link from 'next/link';
import { HelpCircle, CreditCard, Info, Mail, Shield, BookOpen } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export const metadata = {
  title: 'Hulp & ondersteuning – Trouly',
  description: 'Antwoorden op veelgestelde vragen en handleidingen voor Trouly. Vind snel hulp of neem contact op met support.',
  robots: { index: true, follow: true },
};

export default function HulpIndex() {
  return (
    <main className="text-[#333] bg-white">
      {/* Hero / breadcrumb section (match prijzen) */}
      <section className="bg-gradient-to-b from-gray-100 to-white pt-20 md:pt-28">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-12">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>Hulp</span>
          </nav>
          <h1 className="text-3xl md:text-4xl font-semibold text-[#5E3C44] leading-tight">
            Hulp & ondersteuning
          </h1>
          <p className="text-gray-600 mt-2 leading-relaxed">
            Vind snel antwoord op je vraag of lees een korte handleiding. We leggen stap voor stap uit hoe Trouly werkt — helder en betrouwbaar.
          </p>
        </div>
      </section>

      {/* Body */}
      <div className="mx-auto max-w-3xl px-6 md:px-0 mb-24 space-y-12">
        {/* Popular topics */}
        <section>
          <h2 className="text-2xl font-semibold text-[#5E3C44] mb-4">Veelgezochte onderwerpen</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <HelpCard href="/hulp/stripe-verbinden" title="Stripe koppelen" icon={<CreditCard className="h-5 w-5 text-gray-600" />}>
              Stap-voor-stap uitleg over het instellen van Stripe en welke velden je invult.
            </HelpCard>
            <HelpCard href="/prijzen" title="Prijzen & servicekosten" icon={<Info className="h-5 w-5 text-gray-600" />}>
              Alles over vergoedingen, transactiekosten en wie de kosten betaalt.
            </HelpCard>
            <HelpCard href="/hoe-werkt-het" title="Hoe werkt Trouly?" icon={<BookOpen className="h-5 w-5 text-gray-600" />}>
              In één overzicht: lijst aanmaken, delen met gasten en bijdragen ontvangen.
            </HelpCard>
            <HelpCard href="/account" title="Account & inloggen" icon={<Shield className="h-5 w-5 text-gray-600" />}>
              Beheer je gegevens en bekijk je instellingen.
            </HelpCard>
          </div>
        </section>

        {/* Contact */}
        <section>
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-gray-600 mt-0.5" />
              <div>
                <h3 className="text-lg font-medium">Kom je er niet uit?</h3>
                <p className="text-gray-600 mt-1">Mail ons gerust — we denken graag mee en reageren meestal snel.</p>
                <div className="mt-3">
                  <a href="mailto:contact@trouly.nl" className={buttonVariants({ variant: 'secondary' })}>Stuur een e‑mail</a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function HelpCard({ href, title, icon, children }: { href: string; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md transition"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600">
          {icon}
        </span>
        <div>
          <h3 className="text-base font-medium text-gray-900 group-hover:underline">{title}</h3>
          <p className="text-sm text-gray-600 mt-1">{children}</p>
        </div>
      </div>
    </Link>
  );
}
