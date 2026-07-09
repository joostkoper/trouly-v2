import { Mail, ShieldCheck, Building2, User, Globe, CreditCard, CheckCircle2, type LucideIcon } from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { ZoomableImage } from '@/components/ui/zoomable-image';

export const metadata = {
  title: 'Stap voor stap: Stripe koppelen – Trouly',
  description: 'Volledige uitleg met screenshots om je Stripe-account veilig te koppelen aan Trouly.',
  robots: 'noindex, follow',
};

export default function StripeVerbindenPage() {
  return (
    <div className="bg-gray-50 py-20">
      <div className="max-w-3xl mx-auto px-6 space-y-16">
        {/* Hero */}
        <section className="text-center space-y-3">
          <h1 className="text-4xl font-semibold text-gray-900">Stap voor stap: Stripe koppelen aan Trouly</h1>
          <p className="text-gray-600">Bekijk precies wat je te zien krijgt tijdens het instellen van Stripe, met uitleg per stap.</p>
          <div className="inline-block bg-white shadow-sm rounded-full px-4 py-1 text-sm text-gray-500">Duurt meestal minder dan 5 minuten</div>
        </section>

        {/* Intro: wat is Stripe */}
        <section className="bg-white p-6 rounded-2xl shadow-sm space-y-3 text-gray-700">
          <p>
            Trouly werkt samen met Stripe, een wereldwijd erkend betaalplatform dat veilige betalingen en uitbetalingen mogelijk maakt.
            Via Stripe ontvangen jullie de bijdragen van gasten rechtstreeks op jullie eigen rekening — zonder tussenkomst van Trouly.
          </p>
          <p>
            Tijdens het koppelen vraagt Stripe om enkele basisgegevens zoals je naam, adres, bankrekening en (optioneel) website.
            Dit duurt meestal minder dan 5 minuten.
          </p>
          <p>
            Hieronder vind je een stap-voor-stap uitleg met screenshots van elke stap in het proces, zodat je precies weet wat je kunt verwachten.
          </p>
        </section>

        {/* Steps */}
        <div className="space-y-6">
          <Step
            icon={Mail}
            title="Stap 1 – Beginnen bij Stripe"
            description="Stripe vraagt om je e-mailadres. Vul je Trouly-adres in en klik op Verzenden. Dit wordt gebruikt om jouw account veilig te koppelen aan Trouly."
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%201.jpg"
          />
          <Step
            icon={ShieldCheck}
            title="Stap 2 – Verificatie via sms"
            description="Je ontvangt een code per sms. Vul deze in om je aanmelding te bevestigen. Dit is puur voor veiligheid."
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%202.jpg"
          />
          <Step
            icon={Building2}
            title="Stap 3 – Type bedrijf"
            description="Kies ‘Nederland’ als land en ‘Natuurlijke persoon’ als bedrijfstype. Dit is de juiste keuze voor Trouly-gebruikers zonder eigen bedrijf."
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%203.jpg"
          />
          <Step
            icon={User}
            title="Stap 4 – Persoonlijke gegevens"
            description="Vul je naam, geboortedatum en adres in. Deze informatie wordt alleen gebruikt om betalingen veilig te kunnen uitbetalen."
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%204.jpg"
          />
          <Step
            icon={Globe}
            title="Stap 5 – Bedrijfsgegevens"
            description="Bij ‘Branche’ kies je ‘Andere persoonlijke diensten’. Bij ‘Website’ vul je je Trouly-link in, bijvoorbeeld https://trouly.nl/jullie-naam. Stripe vereist dit veld om te zien waar betalingen vandaan komen."
            extra={
              <div className="space-y-1">
                <div>Branche: <span className="font-medium">Andere persoonlijke diensten</span></div>
                <div>Website: <code className="rounded bg-gray-50 px-1 py-0.5 text-[12px] text-gray-800 border border-gray-200">https://trouly.nl/jullie-naam</code></div>
              </div>
            }
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%205.jpg"
          />
          <Step
            icon={CreditCard}
            title="Stap 6 – Bankrekening toevoegen"
            description="Voer je IBAN in. Stripe stort hier automatisch de bijdragen van gasten op uit. Zorg dat dit een persoonlijke rekening is."
            image="/images/stripe/Trouly%20-%20Stripe%20onboarding%20stap%206.jpg"
          />
          <Step
            icon={CheckCircle2}
            title="Stap 7 – Bevestiging"
            description="Na afronding is je Stripe-account actief en kunnen gasten veilig betalen via iDEAL en creditcard. Klik op ‘Terug naar Trouly’ om de setup te voltooien."
          />
          <p className="text-gray-600 leading-relaxed">
            De eerste betaling duurt 5–7 dagen (veiligheidscontrole). Daarna ontvang je bijdragen binnen 3–5 werkdagen na betaling van een gast. Je kunt het schema bekijken in je Stripe‑dashboard bij ‘Uitbetalingen’.
          </p>
        </div>

        {/* FAQ */}
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-gray-900">Veelgestelde vragen</h2>
          <Accordion type="single" collapsible className="bg-white rounded-2xl shadow-sm">
            <AccordionItem value="item-1">
              <AccordionTrigger>Waarom vraagt Stripe mijn adres?</AccordionTrigger>
              <AccordionContent>Stripe is wettelijk verplicht identiteit te verifiëren om fraude te voorkomen en uitbetalingen mogelijk te maken.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>Wat als ik geen website heb?</AccordionTrigger>
              <AccordionContent>Je Trouly-pagina voldoet. Gebruik gewoon je eigen Trouly-link, bijvoorbeeld https://trouly.nl/jullie-naam.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger>Hoe lang duren betalingen?</AccordionTrigger>
              <AccordionContent>De eerste betaling duurt 5–7 dagen, daarna 3–5 werkdagen na elke bijdrage.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-4">
              <AccordionTrigger>Kan ik later mijn gegevens wijzigen?</AccordionTrigger>
              <AccordionContent>Ja, dat kan altijd via je Stripe-dashboard. Je vindt de link terug in je Trouly-instellingen.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>
      </div>
    </div>
  );
}

function Step({ icon: Icon, title, description, image, extra }: { icon: LucideIcon; title: string; description: string; image?: string; extra?: React.ReactNode }) {
  return (
    <section className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
      <div className="flex items-center space-x-3">
        <Icon className="h-5 w-5 text-gray-400" />
        <h2 className="text-2xl md:text-3xl font-semibold text-gray-900">{title}</h2>
      </div>
      <p className="text-gray-600 leading-relaxed">{description}</p>
      {extra ? (
        <div className="text-sm text-gray-700 leading-relaxed">
          {extra}
        </div>
      ) : null}
      {image ? <ZoomableImage src={image} alt={title} aspect="16/10" /> : null}
    </section>
  );
}
