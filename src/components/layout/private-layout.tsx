import Link from 'next/link';
import { Heart } from 'lucide-react';

interface PrivateLayoutProps {
  children: React.ReactNode;
}

export function PrivateLayout({ children }: PrivateLayoutProps) {
  return (
    <div className="min-h-screen">
      {/* Logo in top-left */}
      <div className="absolute top-0 left-0 p-6 z-10">
        <Link href="/" className="flex items-center space-x-2 text-white hover:text-gray-200 transition-colors">
          <Heart className="h-6 w-6 text-[#5E3C44]" />
          <span className="font-bold text-xl">Trouly</span>
        </Link>
      </div>

      {/* Content */}
      {children}
    </div>
  );
}