'use client';

import Link from 'next/link';
import type { Couple } from '@/types';

interface GuestFooterProps {
  couple?: Couple;
}

export function GuestFooter({ couple }: GuestFooterProps) {
  return (
    <footer className="py-10 bg-gray-100">
      <div className="max-w-6xl mx-auto">
        {/* Main 3-Column Section */}
        <div className="grid grid-cols-3 gap-8 items-start px-6">

          {/* Left Column - Couple Names & Site Logo */}
          <div>
            {couple && (
              <div className="mb-2">
                <div className="text-xl font-semibold text-gray-900">
                  {couple.partner1_name}
                </div>
                <div className="text-xl font-semibold text-gray-900">
                  & {couple.partner2_name}
                </div>
              </div>
            )}
            <div className="text-sm text-gray-500">
              Trouly
            </div>
          </div>

          {/* Center Column - Contact */}
          <div className="flex justify-center">
            <a href="mailto:contact@trouly.nl" className="text-sm text-gray-500 hover:underline">
              Contacteer Trouly
            </a>
          </div>

          {/* Right Column - Legal Links */}
          <div className="text-right">
            <ul className="text-sm text-gray-500 space-y-1">
              <li>
                <Link href="/algemene-voorwaarden" className="hover:underline">Algemene voorwaarden</Link>
              </li>
              <li>
                <Link href="/privacybeleid" className="hover:underline">Privacybeleid</Link>
              </li>
              <li>
                <Link href="/cookiebeleid" className="hover:underline">Cookiebeleid</Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Divider Line */}
        <div className="border-t border-gray-200 my-6 mx-6"></div>

        {/* Bottom Copyright Row */}
        <div className="text-xs text-gray-400 text-center px-6">
          © 2025 Trouly
        </div>
      </div>
    </footer>
  );
}
