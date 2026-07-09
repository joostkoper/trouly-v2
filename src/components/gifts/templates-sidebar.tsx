'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Gift, ArrowLeft, Plus, type LucideIcon } from 'lucide-react';

interface TemplatesSidebarProps {
  activeItem?: string;
}

type MenuItem = { id: string; label: string; icon: LucideIcon; href: string; disabled?: boolean };

export function TemplatesSidebar({ activeItem = 'templates' }: TemplatesSidebarProps) {
  const router = useRouter();

  const menuItems: MenuItem[] = [
    {
      id: 'templates',
      label: 'Cadeau Inspiratie',
      icon: Gift,
      href: '/cadeaus/inspiratie'
    }
  ];

  return (
    <div className="w-full h-full bg-white border-l border-gray-100 py-8 px-6">
      {/* Back */}
      <div className="mb-6">
        <Button
          variant="ghost"
          size="default"
          onClick={() => router.push('/mijn-cadeaulijst')}
          className="flex items-center space-x-2 text-gray-700 hover:text-gray-900 -ml-2"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Terug</span>
        </Button>
      </div>

      {/* Header */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-1">Creëer jullie cadeaulijst</h2>
        <p className="text-sm text-gray-600">Laat je inspireren door ervaringen die iets toevoegen aan jullie verhaal.</p>
        <p className="text-sm text-gray-600">Kies uit onze suggesties of voeg iets toe dat écht bij jullie past.</p>
      </div>

      {/* Menu Items */}
      <nav className="space-y-2 mb-8">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.id;

          return (
            <button
              key={item.id}
              onClick={() => !item.disabled && router.push(item.href)}
              disabled={item.disabled}
              className={`
                w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-left transition-colors
                ${isActive
                  ? 'bg-red-50 text-red-700 font-medium'
                  : item.disabled
                    ? 'text-gray-400 cursor-not-allowed'
                    : 'text-gray-700 hover:bg-gray-50'
                }
              `}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {/* No extra labels */}
            </button>
          );
        })}
      </nav>

      {/* Create Gift Button */}
      <div className="border-t border-gray-100 pt-6">
        <Button
          onClick={() => router.push('/cadeaus/aanmaken')}
          className="w-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white rounded-lg font-medium"
        >
          <Plus className="h-4 w-4 mr-2" />
          Nieuw cadeau
        </Button>
      </div>
    </div>
  );
}
