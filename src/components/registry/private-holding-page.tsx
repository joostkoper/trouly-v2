import Link from 'next/link';
import { Heart } from 'lucide-react';

interface PrivateHoldingPageProps {
  className?: string;
}

export function PrivateHoldingPage({ className = '' }: PrivateHoldingPageProps) {
  return (
    <div className={`fixed inset-0 h-screen w-screen bg-cover bg-center relative z-50 ${className}`}
         style={{
           backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url('https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80')`
         }}>
      {/* Logo in top-left */}
      <div className="absolute top-0 left-0 p-6 z-10">
        <Link href="/" className="flex items-center space-x-2 text-white hover:text-gray-200 transition-colors">
          <Heart className="h-6 w-6 text-[#5E3C44]" />
          <span className="font-bold text-xl">Trouly</span>
        </Link>
      </div>

      {/* Centered content */}
      <div className="flex items-center justify-center h-full">
        <div className="text-center px-6">
          {/* Main title */}
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-6"
              style={{ textShadow: '0 2px 4px rgba(0, 0, 0, 0.3)' }}>
            Onze liefdeslijst is nog in voorbereiding
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-gray-200 font-light">
            (Nog even geduld — het wordt het wachten waard!)
          </p>
        </div>
      </div>
    </div>
  );
}