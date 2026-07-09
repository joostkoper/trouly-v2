import { isAdminEmailServer } from '@/lib/admin';
import { createSupabaseServerClient } from '@/lib/supabase';
import KortingscodesClient from './KortingscodesClient';

export default async function AdminKortingscodesPage() {
  const supa = await createSupabaseServerClient();
  const { data: { user } } = await supa.auth.getUser();
  if (!user || !isAdminEmailServer(user.email)) {
    return (
      <div className="mx-auto max-w-3xl px-6 lg:px-8 py-16">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-center">
          <h1 className="text-xl font-semibold text-gray-900">Geen toegang</h1>
          <p className="mt-2 text-gray-600">Deze pagina is alleen beschikbaar voor admins.</p>
        </div>
      </div>
    );
  }
  return <KortingscodesClient />;
}

