"use client";

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { isAdminEmail } from '@/lib/admin';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createSupabaseClient(), []);
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let canceled = false;
    const check = async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const user = auth.user;
        if (!user || !isAdminEmail(user.email)) {
          if (!canceled) setAuthorized(false);
        } else {
          if (!canceled) setAuthorized(true);
        }
      } finally {
        if (!canceled) setLoading(false);
      }
    };
    void check();
    return () => { canceled = true; };
  }, [supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-8">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-xl font-semibold text-gray-900">Geen toegang</h1>
          <p className="mt-2 text-gray-600">Deze pagina is alleen beschikbaar voor admins.</p>
        </div>
      </div>
    );
  }

  const isActive = (href: string) => pathname === href;

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        <nav className="mb-6 flex items-center gap-2">
          {[{ href: '/admin', label: 'Overzicht' }, { href: '/admin/kortingscodes', label: 'Kortingscodes' }, { href: '/admin/emails-manager', label: 'E-mails manager' }].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-4 py-2 text-sm font-medium border transition ${
                isActive(item.href)
                  ? 'border-[#5E3C44] bg-[#5E3C44]/5 text-[#5E3C44]'
                  : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}
