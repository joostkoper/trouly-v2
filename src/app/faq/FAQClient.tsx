'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { DM_Serif_Display } from 'next/font/google';

const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400' });

type FAQ = { q: string; a: string };
import { Gift as GiftIcon, Wallet, Heart, ShieldCheck, Landmark } from 'lucide-react';

export type IconId = 'gift' | 'wallet' | 'heart' | 'shield' | 'landmark';
export type FAQCategory = { title: string; items: FAQ[]; icon?: IconId };

export default function FAQClient({ categories }: { categories: FAQCategory[] }) {
  const flatItems: FAQ[] = categories.flatMap((c) => c.items);
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: flatItems.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: it.a,
      },
    })),
  };

  return (
    <main className="text-[#333]">
      {/* Hero with breadcrumb */}
      <section className="bg-gradient-to-b from-gray-100 to-white">
        <div className="mx-auto max-w-3xl px-6 md:px-0 py-10 md:py-16">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span>FAQ</span>
          </nav>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <h1 className={`${dmSerif.className} text-[#5E3C44] text-3xl md:text-4xl leading-tight mb-4`}>
              Veelgestelde vragen
            </h1>
            <p className="text-lg leading-relaxed">
              Alles overzichtelijk op één plek. Staat je vraag er niet tussen? Neem gerust contact met ons op.
            </p>
          </motion.div>
        </div>
      </section>

      {/* FAQ list by category */}
      <div className="mx-auto max-w-3xl px-6 md:px-0 mt-16 mb-24 space-y-12">
        {categories.map((cat) => (
          <motion.section
            key={cat.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <h2 className={`${dmSerif.className} text-[#5E3C44] text-2xl md:text-3xl leading-tight mb-4 flex items-center gap-2`}>
              {cat.icon === 'gift' && <GiftIcon className="h-6 w-6 text-[#5E3C44]" aria-hidden />}
              {cat.icon === 'wallet' && <Wallet className="h-6 w-6 text-[#5E3C44]" aria-hidden />}
              {cat.icon === 'heart' && <Heart className="h-6 w-6 text-[#5E3C44]" aria-hidden />}
              {cat.icon === 'shield' && <ShieldCheck className="h-6 w-6 text-[#5E3C44]" aria-hidden />}
              {cat.icon === 'landmark' && <Landmark className="h-6 w-6 text-[#5E3C44]" aria-hidden />}
              <span>{cat.title}</span>
            </h2>
            {cat.items.map((it, idx) => (
              <div key={it.q} className={idx === 0 ? 'py-4' : 'py-4 border-t border-gray-200/60'}>
                <h3 className={`${dmSerif.className} text-[#5E3C44] text-xl md:text-2xl leading-tight mb-2`}>
                  {it.q}
                </h3>
                <div className="space-y-3">
                  {it.a.split(/\n\n+/).map((para, i) => (
                    <p key={i} className="leading-relaxed">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </motion.section>
        ))}
      </div>

      {/* SEO structured data */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
    </main>
  );
}
