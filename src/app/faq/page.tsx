export const metadata = {
  title: 'FAQ – Veelgestelde vragen over Trouly',
  description: 'Antwoorden op veelgestelde vragen over Trouly: hoe het werkt, betalingen, privacy en gastbeleving. Alles overzichtelijk op één plek.',
  keywords: 'trouly faq, veelgestelde vragen, hoe werkt trouly, privacy, betalingen, cadeaulijst vragen',
  alternates: {
    canonical: 'https://www.trouly.nl/faq',
  },
  robots: { index: true, follow: true },
};

import FAQClient from './FAQClient';
import type { FAQCategory } from './FAQClient';

export default function FAQPage() {
  const categories: FAQCategory[] = [
    {
      title: 'Over Trouly',
      icon: 'landmark',
      items: [
        {
          q: 'Wat is Trouly precies?',
          a: [
            'Trouly is een moderne huwelijkscadeaulijst gericht op belevenissen.',
            'Een plek waar stellen bijdragen ontvangen voor ervaringen die echt iets betekenen — een diner bij zonsondergang, een weekend in de natuur, of een droomreis die herinneringen oplevert voor het leven.'
          ].join('\n\n'),
        },
        {
          q: 'Hoe werkt een Trouly-lijst?',
          a: [
            'Jullie maken een persoonlijke lijst aan, voegen belevenissen toe en delen deze met gasten.',
            'Zij kiezen eenvoudig waaraan ze willen bijdragen en laten een persoonlijk bericht achter.',
            'De bijdragen worden daarna rechtstreeks uitbetaald op jullie eigen bankrekening.'
          ].join('\n\n'),
        },
        {
          q: 'Waarin verschilt Trouly van andere huwelijkscadeaulijsten?',
          a: [
            'Waar traditionele lijsten zich richten op spullen, draait Trouly om momenten.',
            'Het platform is ontworpen om geven persoonlijk te maken — zonder winkelmandjegevoel, met rust, stijl en warmte.',
            'Alles voelt als een verlengstuk van jullie verhaal.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we Trouly ook gebruiken voor andere gelegenheden?',
          a: [
            'Ja. Trouly is perfect voor elk bijzonder moment dat je wilt delen: een jubileum, verloving, of huwelijksreis.',
            'Alles draait om samen herinneringen creëren, niet om spullen verzamelen.'
          ].join('\n\n'),
        },
        {
          q: 'Waarom richt Trouly zich op belevenissen?',
          a: [
            'Omdat ervaringen blijven hangen.',
            'Een belevenis roept gevoel op en vertelt een verhaal.',
            'Door te geven aan momenten in plaats van objecten, ontstaat iets duurzaams: een herinnering die jaren later nog wordt gedeeld.'
          ].join('\n\n'),
        },
        {
          q: 'Is Trouly een Nederlands platform?',
          a: [
            'Ja. Trouly is ontwikkeld in Nederland, met aandacht voor design, eenvoud en gevoel.',
            'De toon, het gebruiksgemak en de stijl sluiten aan bij moderne Nederlandse stellen die waarde hechten aan betekenis en beleving.'
          ].join('\n\n'),
        },
        {
          q: 'Wat maakt Trouly duurzaam?',
          a: [
            'Trouly stimuleert geven met aandacht.',
            'Door te kiezen voor belevenissen in plaats van fysieke cadeaus wordt verspilling verminderd.',
            'Het draait om herinneringen die blijven — bewust, duurzaam en met liefde gemaakt.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen gasten Trouly gebruiken zonder account?',
          a: [
            'Ja. Gasten hoeven geen account aan te maken.',
            'Ze kunnen direct bijdragen via de link of QR-code die jullie delen, en een persoonlijk bericht achterlaten.'
          ].join('\n\n'),
        },
        {
          q: 'Hoe persoonlijk kunnen we onze Trouly-lijst maken?',
          a: [
            'Volledig.',
            'Jullie bepalen de foto’s, teksten en indeling.',
            'Van een eigen omslagafbeelding tot persoonlijke beschrijvingen bij elke belevenis: alles voelt als van jullie samen.'
          ].join('\n\n'),
        },
      ],
    },
    {
      title: 'Belevenissen en bijdragen',
      icon: 'gift',
      items: [
        {
          q: 'Hoe voeg ik belevenissen toe aan onze lijst?',
          a: [
            'Kies uit inspirerende voorbeelden of bedenk eigen belevenissen.',
            'Met een foto, korte beschrijving en gewenst bedrag maak je elke belevenis uniek.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we eigen belevenissen of teksten toevoegen?',
          a: [
            'Ja, juist dat maakt Trouly persoonlijk.',
            'Je kunt elke titel, tekst of afbeelding aanpassen zodat de lijst echt bij jullie past.'
          ].join('\n\n'),
        },
        {
          q: 'Hoe bepaal ik hoeveel bijdragen een belevenis mag ontvangen?',
          a: [
            'Je kunt één totaalbedrag instellen of het opdelen in meerdere bijdragen.',
            'Zo kunnen gasten samen iets mogelijk maken, bijvoorbeeld vijf bijdragen van €100 voor een bijzondere reis.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen gasten zelf kiezen hoeveel ze bijdragen?',
          a: 'Ja. Bij elke belevenis kunnen gasten zelf een bedrag kiezen binnen de door jullie ingestelde grenzen.',
        },
        {
          q: 'Kunnen gasten een persoonlijk bericht achterlaten?',
          a: [
            'Ja. Na hun bijdrage kunnen gasten een warme boodschap toevoegen.',
            'Deze berichten blijven zichtbaar voor jullie — een mooie herinnering aan de mensen die hebben bijgedragen.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we onze lijst tussentijds aanpassen?',
          a: [
            'Zeker. Tot het moment van publiceren kunnen jullie alles wijzigen: belevenissen toevoegen, teksten aanpassen of afbeeldingen vervangen.'
          ].join('\n\n'),
        },
        {
          q: 'Wat gebeurt er als een belevenis volledig is gefinancierd?',
          a: [
            'De belevenis blijft zichtbaar, maar wordt als ‘voltooid’ gemarkeerd.',
            'Jullie kunnen ervoor kiezen om deze gesloten te houden of extra bijdragen toe te staan.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we de lijst verbergen tot we klaar zijn om te delen?',
          a: [
            'Ja. Jullie bepalen zelf wanneer de lijst zichtbaar wordt.',
            'Tot dat moment blijft alles privé.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen gasten anoniem bijdragen?',
          a: 'Ja, dat kan. Gasten kunnen ervoor kiezen hun naam niet te tonen bij hun bijdrage.',
        },
      ],
    },
    {
      title: 'Betalingen en veiligheid',
      icon: 'wallet',
      items: [
        {
          q: 'Zijn betalingen bij Trouly veilig?',
          a: [
            'Ja. Alle betalingen verlopen via een gecertificeerde Europese betaalprovider die werkt met de hoogste veiligheidsnormen.',
            'Gegevens van gasten en stellen worden nooit gedeeld of opgeslagen buiten deze beveiligde omgeving.'
          ].join('\n\n'),
        },
        {
          q: 'Hoe ontvangen wij de bijdragen?',
          a: [
            'Bijdragen worden rechtstreeks overgemaakt naar jullie eigen bankrekening.',
            'Er zit geen tussenrekening of vertraging vanuit Trouly tussen.'
          ].join('\n\n'),
        },
        {
          q: 'Hoelang duurt het voordat een bijdrage op onze rekening staat?',
          a: [
            'De eerste uitbetaling vindt doorgaans binnen enkele werkdagen plaats.',
            'Daarna volgen bijdragen automatisch, afhankelijk van de bankverwerkingstijd.'
          ].join('\n\n'),
        },
        {
          q: 'Wordt het geld eerst door Trouly vastgehouden?',
          a: [
            'Nee. Trouly houdt geen geld vast en heeft geen toegang tot jullie bijdragen.',
            'Alle betalingen lopen direct via de betaalprovider naar jullie rekening.'
          ].join('\n\n'),
        },
        {
          q: 'Welke betaalmethoden kunnen gasten gebruiken?',
          a: 'Gasten kunnen betalen met iDEAL, creditcard en internationale betaalmethoden die door jullie betaalomgeving worden ondersteund.',
        },
        {
          q: 'Zijn er kosten verbonden aan Trouly?',
          a: [
            'Het aanmaken van een lijst is gratis.',
            'Voor het delen van jullie lijst met gasten betaal je eenmalig €59 om deze te activeren.',
            'Daarnaast wordt bij elke bijdrage een kleine transactiekost ingehouden voor de betaalverwerking.',
            'Geen abonnementen, geen verborgen kosten.'
          ].join('\n\n'),
        },
        {
          q: 'Wat betekent de transactiekost precies?',
          a: 'De transactiekost dekt de kosten voor veilige betaalverwerking, fraudebescherming en onderhoud van het betaalsysteem. Zo blijven alle betalingen betrouwbaar, snel en veilig.',
        },
        {
          q: 'Wat houdt de eenmalige activatie van €59 in?',
          a: 'De activatie is eenmalig en geeft jullie toegang tot alle functies: delen met gasten, ontvangen van bijdragen en persoonlijke bedankpagina’s. Daarna blijft jullie lijst onbeperkt online beschikbaar.',
        },
        {
          q: 'Wat gebeurt er als een gast een fout maakt in zijn betaling?',
          a: 'In dat geval wordt de betaling automatisch geannuleerd of teruggestort via de betaalprovider. Bij twijfel kunnen jullie altijd contact opnemen met het Trouly-team voor ondersteuning.',
        },
      ],
    },
    {
      title: 'Delen en gasten',
      icon: 'heart',
      items: [
        {
          q: 'Hoe deel ik onze Trouly-lijst met gasten?',
          a: [
            'Zodra jullie lijst klaar is, kunnen jullie deze eenvoudig delen via een persoonlijke link of QR-code.',
            'Veel stellen voegen de link toe aan hun trouwkaart of trouwwebsite.',
            'Jullie kunnen de link ook direct delen via WhatsApp of e-mail — één klik is genoeg voor gasten om bij te dragen.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we een QR-code gebruiken op onze trouwkaart?',
          a: 'Ja. Trouly genereert automatisch een unieke QR-code bij jullie lijst. Zo kunnen gasten met hun telefoon direct naar jullie persoonlijke pagina gaan en een bijdrage doen.',
        },
        {
          q: 'Kunnen we zien wie er heeft bijgedragen?',
          a: 'Ja. Na elke bijdrage zien jullie de naam van de gast en, als ze dat willen, hun persoonlijke boodschap. Een mooi overzicht van alle mensen die hebben bijgedragen aan jullie avontuur.',
        },
        {
          q: 'Kunnen gasten bijdragen vanaf hun telefoon?',
          a: 'Zeker. Trouly is ontworpen voor mobiel gebruik. Of gasten nu op hun telefoon, tablet of laptop kijken — de lijst werkt snel en eenvoudig op elk apparaat.',
        },
        {
          q: 'Wat zien gasten op de bedankpagina na hun bijdrage?',
          a: 'Na hun betaling komen gasten op jullie persoonlijke bedankpagina. Hier kunnen ze een warm bericht of foto van jullie zien — een klein, persoonlijk moment van dank.',
        },
        {
          q: 'Kunnen we de bedanktekst of foto aanpassen?',
          a: 'Ja. Jullie bepalen zelf de tekst, afbeelding of sfeer van de bedankpagina. Zo voelt elk detail persoonlijk en in lijn met jullie stijl.',
        },
        {
          q: 'Hoe maak ik onze lijst openbaar of privé?',
          a: 'Jullie kiezen zelf wanneer de lijst zichtbaar is. Tijdens het aanmaken blijft de lijst privé. Pas wanneer jullie klaar zijn om te delen, maken jullie hem openbaar.',
        },
        {
          q: 'Kunnen we de Trouly-lijst na de bruiloft open laten staan?',
          a: 'Ja. Veel stellen laten hun lijst nog even actief om gasten na het feest nog de kans te geven bij te dragen. Jullie kunnen hem sluiten wanneer jullie willen.',
        },
        {
          q: 'Krijgen gasten een bevestiging na hun bijdrage?',
          a: 'Ja. Gasten ontvangen direct een bevestiging van hun bijdrage per e-mail, inclusief hun persoonlijke bericht.',
        },
      ],
    },
    {
      title: 'Account, privacy en ondersteuning',
      icon: 'shield',
      items: [
        {
          q: 'Hebben gasten een account nodig om bij te dragen?',
          a: 'Nee. Gasten kunnen zonder account bijdragen via jullie persoonlijke link of QR-code. Alles is ontworpen om het zo eenvoudig mogelijk te maken.',
        },
        {
          q: 'Hoe log ik in op mijn Trouly-account?',
          a: 'Ga naar trouly.nl/inloggen en vul het e-mailadres in waarmee jullie je hebben geregistreerd. Na inloggen zien jullie direct jullie lijst, bijdragen en instellingen.',
        },
        {
          q: 'Wat als ik mijn wachtwoord ben vergeten?',
          a: 'Klik op “Wachtwoord vergeten?” op de inlogpagina. Jullie ontvangen dan direct een e-mail om een nieuw wachtwoord in te stellen.',
        },
        {
          q: 'Hoe worden onze gegevens beschermd?',
          a: [
            'Trouly voldoet aan alle Europese privacy-regels (AVG/GDPR).',
            'Persoonlijke gegevens worden uitsluitend gebruikt om jullie lijst en betalingen mogelijk te maken.',
            'Ze worden nooit gedeeld met derden of gebruikt voor marketing zonder toestemming.'
          ].join('\n\n'),
        },
        {
          q: 'Kunnen we onze lijst verwijderen na de bruiloft?',
          a: 'Ja. Jullie kunnen op elk moment verzoeken om de lijst te verwijderen. Alle gegevens worden daarna permanent verwijderd uit het systeem.',
        },
        {
          q: 'Wat gebeurt er met onze data na afloop?',
          a: 'Na het sluiten van jullie lijst bewaren we alleen de strikt noodzakelijke informatie voor administratieve doeleinden, volgens de wettelijke bewaartermijnen. Alle persoonlijke data wordt veilig verwijderd of geanonimiseerd.',
        },
        {
          q: 'Hoe nemen we contact op met het Trouly-team?',
          a: [
            'Staat je vraag niet tussen de antwoorden?',
            'Je kunt altijd contact opnemen via contact@trouly.nl of het formulier op de contactpagina. We reageren meestal binnen één werkdag.'
          ].join('\n\n'),
        },
        {
          q: 'Krijgen we persoonlijk support als iets niet werkt?',
          a: 'Ja. Trouly is een persoonlijk platform, en dat geldt ook voor onze service. We helpen jullie graag bij technische vragen of praktische zaken, van betalingen tot ontwerpdetails.',
        },
        {
          q: 'Kan Trouly helpen met opmaak of teksten voor onze lijst?',
          a: 'Ja. Als je inspiratie zoekt voor teksten, belevenissen of foto’s, helpen we graag. We hebben een bibliotheek met voorbeelden en stijlsuggesties, zodat jullie lijst helemaal eigen voelt.',
        },
      ],
    },
  ];

  return <FAQClient categories={categories} />;
}
