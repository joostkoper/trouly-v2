import Link from 'next/link';
import { Heart } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-24 h-24 mx-auto mb-8 bg-gray-200 rounded-full flex items-center justify-center">
          <Heart className="h-12 w-12 text-gray-400" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Pagina niet gevonden</h1>
        <p className="text-gray-600 mb-8">De pagina die je zoekt bestaat niet of is verplaatst.</p>
        <Link
          href="/"
          className="bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-6 py-3 rounded-lg font-medium transition-colors"
        >
          Ga naar de homepage
        </Link>
      </div>
    </div>
  );
}

