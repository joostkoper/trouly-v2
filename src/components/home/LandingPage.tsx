'use client';

import React, { useEffect, useRef, useState, useMemo, forwardRef, memo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { Heart, Globe, Users, Gift, Calendar, Shield, Sparkles, Type, Image as ImageIcon, QrCode, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { User } from '@supabase/supabase-js';
import BottomVideoBanner from '@/components/home/BottomVideoBanner';
import StylePreviewSection from '@/components/home/StylePreviewSection';
import FeatureHighlightsGrid from '@/components/home/FeatureHighlightsGrid';
import Image from 'next/image';

export function LandingPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const router = useRouter();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const playVideo = async () => {
      try {
        await video.play();
      } catch (error) {
        const handleUserInteraction = async () => {
          try {
            await video.play();
            document.removeEventListener('touchstart', handleUserInteraction);
            document.removeEventListener('click', handleUserInteraction);
          } catch {
            // Autoplay can remain blocked until the browser allows media playback.
          }
        };
        document.addEventListener('touchstart', handleUserInteraction);
        document.addEventListener('click', handleUserInteraction);
      }
    };

    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.playbackRate = 0.8;

    playVideo();
  }, []);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };

    getUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, [supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  return (
    <div className="relative">
      {/* SEO block – top-of-HTML copy for crawlers (accessible, visually hidden) */}
      <section className="sr-only">
        <h1>TROULY</h1>
        <p>De mooiste trouwcadeaulijst van Nederland. Dromen, delen en herinneren.</p>
        <p>
          Ontwerp jullie persoonlijke trouwcadeaulijst met belevenissen en cadeaus die jullie bruiloft onvergetelijk maken.
        </p>
      </section>
      {/* Hero Section with Fullscreen Video Background */}
      <section className="relative h-[100svh] overflow-hidden">
        {/* Background Video */}
        <HeroBackgroundVideo ref={videoRef} />

        {/* Dark Overlay */}
        <div className="absolute inset-0 bg-black/40 z-0"></div>

        {/* Transparent Navbar */}
        <nav className="absolute top-0 left-0 right-0 z-50 h-16">
          <div className="container mx-auto px-4 h-full flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex-shrink-0 flex items-center">
              <Image
                src="/Logo/Logo Trouly White Transparant.png"
                alt="Trouly"
                width={160}
                height={40}
                className="h-40 w-auto mt-1 object-contain transition-opacity duration-300 hover:opacity-80"
                priority
              />
            </Link>

            {/* Right side buttons */}
            <div className="flex items-center gap-4 mt-1">
              {loading ? (
                <div className="w-8 h-8 bg-white/20 rounded animate-pulse" />
              ) : user ? (
                <div className="flex items-center gap-4">
                  <Link href="/dashboard">
                    <button className="text-gray-100 text-sm font-medium px-3 py-1 hover:underline">
                      Dashboard
                    </button>
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="text-gray-100 text-sm font-medium px-3 py-1 hover:underline"
                  >
                    Uitloggen
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <Link href="/inloggen">
                    <button className="text-gray-100 text-sm font-medium px-3 py-1 hover:underline hover:bg-gray-100/10 rounded transition-all">
                      Inloggen
                    </button>
                  </Link>
                  <Link href="/aanmelden">
                    <button className="bg-white text-gray-900 font-bold rounded-full px-5 py-2 shadow-sm hover:bg-gray-100 transition-colors">
                      Start nu
                    </button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Hero Content - Centered */}
        <div className="absolute inset-0 flex items-center justify-center text-center z-10 pointer-events-none">
          <div className="px-4 max-w-4xl mx-auto">
            <h2 className="text-white text-3xl md:text-5xl lg:text-6xl font-bold">TROULY</h2>
            <p className="mt-3 text-white/90 text-lg md:text-xl">De mooiste trouwcadeaulijst. Dromen, delen en herinneren.</p>
            {/* Subtext removed per request */}
            {!user && (
              <div className="mt-6 pointer-events-auto">
                <Link href="/aanmelden">
                  <button className="bg-white text-gray-900 font-bold rounded-full px-4 py-2 md:px-6 md:py-3 shadow-md hover:bg-gray-100 transition-colors">
                    Start Gratis
                  </button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      

      {/* Experience Section - starts right below hero, Ramp-inspired */}
      <section className="bg-white py-20">
        <div className="container mx-auto px-4">
          {/* Headline */}
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Waarom koppels Trouly kiezen
            </h2>
            <p className="text-lg md:text-xl text-gray-600 max-w-3xl mx-auto">
              Ontwerp jullie persoonlijke trouwcadeaulijst, met belevenissen en cadeaus die jullie bruiloft onvergetelijk maken. Eenvoudig, stijlvol en helemaal van jullie.
            </p>
          </div>

          {/* Feature highlights grid */}
          <FeatureHighlightsGrid />

          {/* Moving feature rail removed per request */}

        </div>{/* close container to allow full-width StylePreviewSection */}

        {/* Style preview with mockup and CTAs - now full width with grey background */}
        <StylePreviewSection />

        <div className="container mx-auto px-4">{/* reopen container for the rest */}
          {/* Zo werkt het - container width, no background */}
          <div className="mt-20">
            <h3 className="text-2xl md:text-3xl font-semibold text-gray-900 text-center">Zo werkt het</h3>
            <div className="mt-16 space-y-20">
              <FeatureBlock
                kicker="DESIGN"
                title="Jullie lijst, in jullie stijl"
                text="Kies kleuren, lettertypes en beelden die bij jullie passen. Met een paar eenvoudige keuzes krijgt de pagina precies jullie uitstraling."
                bullets={[
                  'Stijlvolle thema’s en layouts',
                  'Lettertypes afgestemd op jullie trouwstijl',
                  'Beelden en teksten vrij aan te passen',
                ]}
                side="left"
                imageSrc="/images/Coverphoto%20homepage%202.png"
                imageAlt="Trouly coverfoto voorbeeld"
                imageFit="cover"
                imagePadding={false}
              />
              <FeatureBlock
                kicker="CADEAUS"
                title="Cadeaus met gevoel en betekenis"
                text="Selecteer belevenissen die jullie verhaal vertellen. Van kleine gebaren tot onvergetelijke ervaringen, elk cadeau draagt bij aan iets wat jullie samen delen."
                bullets={[
                  'Ontdek inspiratie voor persoonlijke cadeaus',
                  'Voeg eigen beelden, bedragen en teksten toe',
                  'Maak elke bijdrage persoonlijk en oprecht',
                ]}
                side="right"
                imageSrc="/images/Mijn%20cadeaulijst%20homepage.png"
                imageAlt="Voorbeeld cadeaulijst"
                imageFit="cover"
                imagePadding={false}
                imageFramed={false}
              />
              <FeatureBlock
                kicker="BETALINGEN"
                title="Bijdragen veilig ontvangen op jullie rekening"
                text="Gasten kunnen eenvoudig bijdragen met hun favoriete betaalmethode. Alle betalingen worden veilig verwerkt en rechtstreeks op jullie eigen rekening gestort, zonder tussenpartijen of gedoe."
                bullets={[
                  'Veilige betalingen met iDEAL, creditcard en meer',
                  'Rechtstreeks op jullie gekoppelde rekening',
                  'Volledig overzicht van bijdragen in het dashboard',
                ]}
                side="left"
                imageSrc="/images/Dashboad%20betalingen%20homepage%202.png"
                imageAlt="Overzicht betalingen in het dashboard"
                imageFit="contain"
                imagePadding={true}
                imageFramed={true}
              />
              <FeatureBlock
                kicker="DELEN"
                title="Deel jullie lijst in één klik"
                text="Maak jullie cadeaulijst openbaar of houd ‘m privé met een wachtwoord. Delen kan met een persoonlijke link of QR-code, perfect voor uitnodigingen of jullie trouwwebsite."
                bullets={[
                  'Deelbare URL met eigen naam',
                  'QR-code voor drukwerk of appjes',
                  'Privé of openbaar, jullie kiezen',
                ]}
                side="right"
                imageSrc="/images/Delen%20homepage.png"
                imageAlt="Eenvoudig delen met link of QR"
                imageFit="contain"
                imagePadding={true}
              />
            </div>
          </div>


          {/* Interactive design playground removed per request */}

          {/* Animated stats band removed per request */}

          {/* Use-cases grid removed per request */}

        </div>
      </section>

      {/* Full-width testimonials section */}
      <Testimonials />

      {/* FAQ below testimonials */}
      <div className="container mx-auto px-4 mb-24">
        <FAQ />
      </div>

      <div className="space-y-0 mb-0">
        <BottomVideoBanner />
      </div>
    </div>
  );
}

type HeroBackgroundVideoProps = React.ComponentPropsWithoutRef<'video'>;

const HeroBackgroundVideo = memo(forwardRef<HTMLVideoElement, HeroBackgroundVideoProps>(function HeroBackgroundVideo(props, ref) {
  const { className, ...rest } = props;
  return (
    <video
      {...rest}
      ref={ref}
      poster="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/hero-poster.jpg?alt=media&token=4d011d2f-254e-4f1a-8144-42e528835726"
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      className={`cover-video absolute inset-0 w-full h-[100svh] object-cover z-0 ${className ?? ''}`}
    >
      <source
        src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Trouly-hero-video.webm?alt=media&token=74e778fc-1cae-44cf-bc74-02aab3ca6155"
        type="video/webm"
      />
      <source
        src="https://firebasestorage.googleapis.com/v0/b/trouly-3c490.firebasestorage.app/o/Trouly-hero-video.mp4?alt=media&token=542e1b2f-d901-43f1-a310-25c0d9199b05"
        type="video/mp4"
      />
    </video>
  );
}));

function StepCard({ step, title, text, icon }: { step: number; title: string; text: string; icon: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.4, delay: step * 0.05 }}
      className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
    >
      <div className="absolute -top-10 -right-10 h-24 w-24 rounded-full bg-[#5E3C44]/5" />
      <div className="flex items-center gap-3 mb-3">
        <div className="h-9 w-9 rounded-full bg-[#5E3C44]/10 text-[#5E3C44] flex items-center justify-center">
          {icon}
        </div>
        <span className="text-sm font-semibold text-gray-500">Stap {step}</span>
      </div>
      <h4 className="text-lg font-semibold text-gray-900 mb-1">{title}</h4>
      <p className="text-sm text-gray-600">{text}</p>
    </motion.div>
  );
}

function PersonaShowcase() {
  const personas = useMemo(
    () => ({
      Stellen: [
        { icon: <Gift className="h-4 w-4" />, title: 'Prachtige cadeaulijst', text: 'Personaliseer met foto’s, kleuren en tekst.' },
        { icon: <ImageIcon className="h-4 w-4" />, title: 'Omslag in stijl', text: 'Kies een cover en typografie die bij jullie past.' },
        { icon: <Lock className="h-4 w-4" />, title: 'Privé of openbaar', text: 'Met wachtwoord of deelbare link, jullie kiezen.' },
      ],
      Planners: [
        { icon: <Users className="h-4 w-4" />, title: 'Gasten in één oogopslag', text: 'Overzicht, delen en samenwerken met het bruidspaar.' },
        { icon: <Type className="h-4 w-4" />, title: 'Consistente huisstijl', text: 'Kleur, font en layout overal gelijk.' },
        { icon: <Shield className="h-4 w-4" />, title: 'Veilige toegang', text: 'Jullie preview, gasten alleen wat zij mogen zien.' },
      ],
      Gasten: [
        { icon: <Heart className="h-4 w-4" />, title: 'Geven met een glimlach', text: 'Eenvoudig reserveren en een boodschap achterlaten.' },
        { icon: <QrCode className="h-4 w-4" />, title: 'Snel via QR', text: 'Scan en bekijk direct de cadeaulijst.' },
        { icon: <Calendar className="h-4 w-4" />, title: 'Alles duidelijk', text: 'Datum, informatie en wensen op één plek.' },
      ],
    }),
    []
  );

  const tabs = Object.keys(personas) as Array<keyof typeof personas>;
  const [active, setActive] = useState<keyof typeof personas>('Stellen');

  return (
    <div className="max-w-6xl mx-auto">
      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <AnimatePresence mode="wait">
          {personas[active].map((item, idx) => (
            <motion.div
              key={`${(item.title as string)}-${active}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, delay: idx * 0.04 }}
              className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="h-9 w-9 rounded-full bg-[#5E3C44]/10 text-[#5E3C44] flex items-center justify-center">
                  {item.icon}
                </div>
                <h4 className="text-base font-semibold text-gray-900">{item.title}</h4>
              </div>
              <p className="text-sm text-gray-600">{item.text}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function FeatureMarquee() {
  const items = [
    { icon: <Gift className="h-4 w-4" />, label: 'Cadeaulijst' },
    { icon: <ImageIcon className="h-4 w-4" />, label: 'Omslagfoto' },
    { icon: <Type className="h-4 w-4" />, label: 'Fonts' },
    { icon: <Sparkles className="h-4 w-4" />, label: 'Design thema’s' },
    { icon: <QrCode className="h-4 w-4" />, label: 'QR‑deling' },
    { icon: <Lock className="h-4 w-4" />, label: 'Wachtwoord' },
    { icon: <Users className="h-4 w-4" />, label: 'Gasten' },
    { icon: <Globe className="h-4 w-4" />, label: 'Website' },
  ];

  const track = [...items, ...items];

  return (
    <div className="overflow-hidden">
      <motion.div
        className="flex gap-3"
        initial={{ x: 0 }}
        animate={{ x: ['0%', '-50%'] }}
        transition={{ repeat: Infinity, ease: 'linear', duration: 18 }}
      >
        {track.map((it, idx) => (
          <div
            key={`${it.label}-${idx}`}
            className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-800 shadow-sm"
          >
            <span className="text-[#5E3C44]">{it.icon}</span>
            <span>{it.label}</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

function FeatureBlock({ kicker, title, text, bullets, side = 'left' as 'left' | 'right', imageSrc, imageAlt, imageFit = 'cover' as 'cover' | 'contain', imagePadding = false, imageFramed = true }: { kicker: string; title: string; text: string; bullets?: string[]; side?: 'left' | 'right'; imageSrc?: string; imageAlt?: string; imageFit?: 'cover' | 'contain'; imagePadding?: boolean; imageFramed?: boolean }) {
  const media = imageSrc ? (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.5 }}
      className={`order-1 ${side === 'right' ? 'lg:order-2' : 'lg:order-1'} relative overflow-hidden rounded-3xl ${imageFramed ? 'border border-gray-200 bg-white shadow-sm' : ''}`}
    >
      <div className={`aspect-[16/10] ${imageFramed ? 'bg-white' : ''} flex items-center justify-center ${imagePadding ? 'p-4' : ''}`}>
        { }
        <img
          src={imageSrc}
          alt={imageAlt || title}
          className={`max-h-full max-w-full ${imageFit === 'contain' ? 'object-contain' : 'object-cover'} ${imagePadding ? 'rounded-xl' : ''} w-full h-full`}
        />
      </div>
    </motion.div>
  ) : (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.5 }}
      className={`order-1 ${side === 'right' ? 'lg:order-2' : 'lg:order-1'} relative overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm`}
    >
      <div className="h-10 bg-gray-200/60 flex items-center gap-1 px-4">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
        <span className="ml-3 text-xs text-gray-600">Voorbeeld</span>
      </div>
      <div className="relative aspect-[16/10] bg-white">
        {/* Lightweight animated placeholders that hint at UI */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="absolute inset-0 p-6"
        >
          <div className="grid grid-rows-6 grid-cols-12 gap-3 h-full">
            <div className="col-span-7 row-span-4 rounded-2xl bg-gray-100" />
            <div className="col-span-5 row-span-2 rounded-xl bg-gray-100" />
            <div className="col-span-5 row-span-4 rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-3">
              <div className="h-4 w-28 rounded bg-gray-200" />
              <div className="h-7 w-48 rounded-full bg-gray-200" />
              <div className="h-3 w-full rounded bg-gray-100" />
              <div className="h-3 w-5/6 rounded bg-gray-100" />
              <div className="h-3 w-2/3 rounded bg-gray-100" />
              <div className="mt-3 h-9 w-full rounded-lg bg-[#5E3C44]/10" />
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );

  const copy = (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.45 }}
      className={`order-2 ${side === 'right' ? 'lg:order-1' : 'lg:order-2'} max-w-xl`}
    >
      <div className="text-sm font-semibold uppercase tracking-wider text-[#5E3C44]">{kicker}</div>
      <h3 className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">{title}</h3>
      <p className="text-gray-600 mt-3">{text}</p>
      <ul className="mt-5 space-y-2">
        {bullets?.map((b: string) => (
          <li key={b} className="flex items-center gap-2 text-sm text-gray-700">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5E3C44]" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </motion.div>
  );

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 items-center gap-10`}>
      {media}
      {copy}
    </div>
  );
}

// Metrics section removed per request

function Testimonials() {
  return (
    <section className="relative isolate z-50 py-24 md:py-48 overflow-visible bg-white">
      {/* Blob achtergrond als afbeelding */}
      <img
        src="/images/Background%20element%20blob%202.png"
        alt="Decoratieve blob"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(95vw,1100px)] max-w-none opacity-10 pointer-events-none z-0"
      />

      {/* Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-4">
        <div className="text-center mb-10 md:mb-16">
          <h2 className="text-3xl font-bold text-gray-900">Wat anderen zeggen</h2>
          <p className="mt-2 text-lg text-gray-600">
            Ervaringen van stellen die Trouly gebruiken
          </p>
        </div>

        {/* Testimonials grid */}
        <div className="grid gap-8 md:grid-cols-3">
          {/* Testimonial 1 */}
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:-translate-y-1 hover:shadow-xl transition">
            <div className="mb-4">
              <h3 className="font-semibold text-gray-900">Lisa & Tom</h3>
            </div>
            <p className="text-gray-700 italic mb-4">“Trouly maakte onze cadeaulijst persoonlijk en stijlvol. Alles voelde doordacht en precies passend bij onze bruiloft.”</p>
            <div className="text-yellow-400">★★★★★</div>
          </div>

          {/* Testimonial 2 */}
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:-translate-y-1 hover:shadow-xl transition">
            <div className="mb-4">
              <h3 className="font-semibold text-gray-900">Ana & Miguel</h3>
            </div>
            <p className="text-gray-700 italic mb-4">“Eenvoudig, elegant en helemaal ons. Onze gasten vonden het geweldig hoe persoonlijk alles aanvoelde.”</p>
            <div className="text-yellow-400">★★★★★</div>
          </div>

          {/* Testimonial 3 */}
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:-translate-y-1 hover:shadow-xl transition">
            <div className="mb-4">
              <h3 className="font-semibold text-gray-900">Sophie & Mark</h3>
            </div>
            <p className="text-gray-700 italic mb-4">“We dachten dat er in Nederland geen mooie cadeaulijst bestond tot we Trouly ontdekten. Eindelijk iets met stijl en gevoel.”</p>
            <div className="text-yellow-400">★★★★★</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const items = [
    {
      q: 'Wat is een huwelijkscadeaulijst of honeymoon registry?',
      a:
        'Een huwelijkscadeaulijst – ook wel honeymoon registry genoemd – is een moderne manier om belevenissen te delen met jullie gasten. In plaats van cadeaus kiezen jullie ervaringen die écht iets betekenen: een diner bij zonsondergang, een weekend weg of een bijzondere activiteit tijdens jullie reis. Gasten dragen bij aan momenten die jullie samen zullen herinneren.',
    },
    {
      q: 'Is het netjes om om bijdragen te vragen voor onze huwelijksreis of belevenissen?',
      a:
        'Zeker. Steeds meer stellen kiezen voor een persoonlijke online lijst. Gasten vinden het fijn om te weten dat hun bijdrage iets echts mogelijk maakt — een ervaring waar jullie later met een glimlach aan terugdenken. Trouly zorgt dat het stijlvol, oprecht en vanzelfsprekend aanvoelt.',
    },
    {
      q: 'Hoeveel belevenissen moet ik toevoegen aan onze lijst?',
      a:
        'Kies liever een aantal bijzondere belevenissen waar gasten samen aan kunnen bijdragen, in plaats van een lange lijst. Denk aan de reis naar jullie bestemming, een diner op een droomlocatie of een overnachting die jullie nooit meer vergeten. Het gaat niet om de hoeveelheid, maar om wat bij jullie past.',
    },
    {
      q: 'Hoe vertel ik onze gasten over de Trouly-lijst?',
      a:
        'Deel jullie lijst eenvoudig met een persoonlijke link of QR-code. Voeg de link toe aan jullie trouwkaart of trouwwebsite, of deel hem via WhatsApp. Zo kunnen gasten in één klik bijdragen aan jullie avontuur.',
    },
    {
      q: 'Wanneer begin ik met het maken van onze Trouly-lijst?',
      a:
        'Begin zodra jullie trouwdatum en reisplannen bekend zijn. Zo is de lijst klaar wanneer jullie trouwkaarten worden verstuurd en kunnen gasten direct bijdragen.',
    },
    {
      q: 'Zijn onze gegevens en betalingen veilig bij Trouly?',
      a:
        'Ja. Alle betalingen worden veilig verwerkt via een erkende betaalprovider. Gasten zien nooit jullie persoonlijke gegevens, en bijdragen worden beschermd volgens de hoogste veiligheidsstandaarden.',
    },
    {
      q: 'Zijn er kosten verbonden aan het gebruik van Trouly?',
      a:
        'Het aanmaken van een lijst is gratis. Wanneer jullie de lijst willen delen met gasten, betaal je eenmalig €59 om deze te activeren. Bij elke bijdrage wordt daarnaast een kleine transactiekost ingehouden voor de betaalverwerking. Geen abonnementen en geen verborgen kosten.',
    },
  ];
  return (
    <div className="mt-12 md:mt-24 max-w-3xl mx-auto">
      <h3 className="text-2xl font-semibold text-gray-900 text-center mb-6">Veelgestelde vragen</h3>
      <div className="divide-y divide-gray-200 rounded-2xl border border-gray-200 overflow-hidden">
        {items.map((it) => (
          <details key={it.q} className="group">
            <summary className="cursor-pointer list-none bg-white px-5 py-4 hover:bg-gray-50">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">{it.q}</span>
                {/* Removed numbering bubble for cleaner look */}
              </div>
            </summary>
            <div className="bg-white px-5 pb-5 text-sm text-gray-700">{it.a}</div>
          </details>
        ))}
      </div>
    </div>
  );
}

// DesignPlayground section removed per request

// AnimatedStatsBand removed per request

// UseCasesGrid removed per request
