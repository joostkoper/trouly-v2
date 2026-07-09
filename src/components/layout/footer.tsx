import Image from 'next/image';
import Link from 'next/link';

import troulyBrownTransparent from '@/../public/Logo/Logo Trouly BrownTransparant.png';

export function Footer() {
  return (
    <footer className="border-t bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <Image
              src={troulyBrownTransparent}
              alt="Trouly logo"
              className="h-10 w-auto origin-left"
              style={{ transform: 'scale(3)', transformOrigin: 'left center' }}
              priority
            />
            <p className="text-sm text-gray-600">
              De mooiste trouwcadeaulijst. Dromen, delen en herinneren.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-4">Product</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li><Link href="/hoe-werkt-het" className="hover:text-gray-900">Hoe werkt het</Link></li>
              <li><Link href="/ons-verhaal" className="hover:text-gray-900">Ons verhaal</Link></li>
              <li><Link href="/prijzen" className="hover:text-gray-900">Prijzen</Link></li>
              <li><Link href="/faq" className="hover:text-gray-900">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-4">Ontdek</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link href="/blog" className="hover:text-gray-900">Blog</Link>
              </li>
              <li>
                <Link href="/aanmelden" className="hover:text-gray-900">Start nu</Link>
              </li>
              <li>
                <a href="mailto:contact@trouly.nl" className="hover:text-gray-900">Contact</a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 mb-4">Juridisch</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li><Link href="/algemene-voorwaarden" className="hover:text-gray-900">Algemene voorwaarden</Link></li>
              <li><Link href="/privacybeleid" className="hover:text-gray-900">Privacybeleid</Link></li>
              <li><Link href="/cookiebeleid" className="hover:text-gray-900">Cookiebeleid</Link></li>
              <li>
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); if (typeof window !== 'undefined') window.dispatchEvent(new Event('trouly:open-cookie-settings')); }}
                  className="hover:text-gray-900"
                >
                  Cookie-instellingen
                </a>
              </li>
              <li><Link href="/disclaimer" className="hover:text-gray-900">Disclaimer</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t mt-8 pt-8 text-center text-sm text-gray-600">
          <p>&copy; 2025 Trouly</p>
        </div>
      </div>
    </footer>
  );
}
