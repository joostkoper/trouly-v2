import { notFound, redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase';

export default async function RegistryIdRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('registries')
    .select('slug')
    .eq('id', id)
    .maybeSingle<{ slug: string | null }>();

  if (!data?.slug) {
    notFound();
  }

  redirect(`/${data.slug}/cadeaulijst`);
}
