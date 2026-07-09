import { createBrowserClient, createServerClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

const createBrowserSupabaseClient = () => createBrowserClient(supabaseUrl, supabaseAnonKey);
let browserClient: ReturnType<typeof createBrowserSupabaseClient> | null = null;

export const createSupabaseClient = () => {
  if (!browserClient) {
    browserClient = createBrowserSupabaseClient();
  }
  return browserClient;
};

export const createSupabaseServerClient = async () => {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
    },
  });
};
