'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Gift as GiftIcon, Plane, Mountain, BedDouble, Utensils, TrainFront, Tent, Heart, Wallet, Flower2, Landmark, ShoppingBag, Plus, Minus, ArrowLeft } from 'lucide-react';
import { TemplatesSidebar } from '@/components/gifts/templates-sidebar';
import { GiftCard } from '@/components/gifts/gift-card';
import { templateCategories } from '@/data/templates';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';

type DbTemplate = {
  id: string;
  category: string[];
  title: string;
  description: string | null;
  image_url: string | null;
  price: number | null;
  location: string | null;
  website_url: string | null;
};

type TemplateOverride = {
  template_id: string;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  is_deleted?: boolean | null;
};

type TemplateRow = {
  id: string;
  category: string | string[] | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  price: number | null;
  location: string | null;
  website_url: string | null;
};

type RegistryRow = Couple & {
  registry_members: { user_id: string; role: string }[];
};

const inferCategory = (title?: string, description?: string): string => {
  const txt = `${title || ''} ${description || ''}`.toLowerCase();
  const has = (...keys: string[]) => keys.some((k) => txt.includes(k));
  if (has('donatie', 'donation')) return 'donation';
  if (has('fonds', 'fund', 'potje', 'huwelijksreis', 'reisfonds', 'spaargeld', 'honeymoon')) return 'funds';
  if (has('restaurant', 'diner', 'lunch', 'ontbijt', 'brunch', 'culinair', 'fine dining', 'eten', 'dining')) return 'dining';
  if (has('spa', 'massage', 'wellness', 'sauna', 'ontspanning', 'relax')) return 'relaxation';
  if (has('hotel', 'resort', 'airbnb', 'overnachting', 'verblijf', 'suite', 'stays')) return 'stays';
  if (has('vlucht', 'vluchten', 'vliegen', 'ticket', 'trein', 'bus', 'vervoer', 'auto', 'huurauto', 'rental car', 'ferry', 'boot', 'transport')) return 'transport';
  if (has('strand', 'beach', 'berg', 'bergen', 'mountain', 'forest', 'bos', 'natuur', 'meer ', 'lake ', 'park', 'nature')) return 'nature';
  if (has('romantisch', 'romance', 'liefde', 'love', 'date', 'romantic')) return 'romance';
  if (has('museum', 'concert', 'theater', 'opera', 'cultureel', 'cultural', 'kunst', 'art', 'galerie', 'gallery', 'film', 'bioscoop', 'cinema')) return 'cultural';
  if (has('huis', 'home', 'keuken', 'kitchen', 'apparaat', 'appliance', 'servies', 'pannen', 'bed', 'beddengoed', 'linnen', 'handdoek', 'towel', 'bestek', 'vaas', 'meubel', 'furniture', 'essentials')) return 'essentials';
  if (has('avontuur', 'adventure', 'ballon', 'ballonvaart', 'paraglide', 'paragliding', 'duik', 'duiken', 'ski', 'snowboard', 'safari', 'trekking', 'hike', 'wandelen', 'road trip', 'zipline')) return 'adventure';
  if (has('workshop', 'proeverij', 'wijnproeverij', 'les', 'cursus', 'ervaring', 'experience', 'kookworkshop', 'kook', 'cooking class', 'schilder', 'painting', 'activity', 'activiteiten')) return 'activities';
  return 'activities';
};

const normalizeToUiCategories = (cats: unknown, title?: string, description?: string): string[] => {
  const values = Array.isArray(cats) ? cats : cats != null ? [cats] : [];
  const out = new Set<string>();
  const add = (value?: string) => {
    if (value) out.add(value);
  };
  for (const raw of values) {
    const rawStr = String(raw ?? '').trim().toLowerCase();
    if (!rawStr) continue;
    const parts = rawStr.includes(',') || rawStr.includes(';')
      ? rawStr.split(/[,;]\s*/).map((s) => s.trim()).filter(Boolean)
      : [rawStr];
    for (const v of parts) {
      if (['adventure', 'explore', 'exploration'].includes(v)) add('adventure');
      else if (['activities', 'activity'].includes(v)) add('activities');
      else if (['romantic', 'romance'].includes(v)) add('romance');
      else if (['funds', 'fund', 'honeymoon_fund', 'honeymoon', 'reisfonds', 'fonds'].includes(v)) add('funds');
      else if (['essentials', 'household', 'home'].includes(v)) add('essentials');
      else if (['dining', 'food', 'eat', 'restaurant', 'culinary'].includes(v)) add('dining');
      else if (['stays', 'stay', 'accommodation', 'accommodations', 'lodging'].includes(v)) add('stays');
      else if (['relaxation', 'spa', 'wellness', 'sauna', 'massage'].includes(v)) add('relaxation');
      else if (['culture', 'cultural', 'art', 'museum', 'theater', 'opera'].includes(v)) add('cultural');
      else if (['nature', 'outdoors', 'beach', 'mountain', 'forest', 'park'].includes(v)) add('nature');
      else if (['transport', 'travel', 'flights', 'flight', 'plane', 'train', 'bus', 'car', 'ferry', 'boat'].includes(v)) add('transport');
    }
  }
  if (out.size === 0) add(inferCategory(title, description));
  return Array.from(out);
};
import type { User } from '@supabase/supabase-js';
import type { Couple, Gift } from '@/types';
import { slugify } from '@/lib/utils';
import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';

export default function GiftTemplatesPage() {
  const [user, setUser] = useState<User | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const LOCAL_OV_KEY = 'tr_local_template_overrides_v1';
  // Sjablonen bewerken is uitgeschakeld; delete/create state omitted
  const router = useRouter();
  const searchParams = useSearchParams();
  const debugMode = (searchParams?.get('debug') === '1');
  const supabase = useMemo(() => createSupabaseClient(), []);
  const { toast, showToast, hideToast } = useToast();
  const enableOverrides = process.env.NEXT_PUBLIC_ENABLE_TEMPLATE_OVERRIDES === '1';
  const previewTimestamp = useMemo(() => new Date().toISOString(), []);
  const templateToGiftPreview = useCallback((template: DbTemplate): Gift => ({
    id: template.id,
    registry_id: couple?.id ?? 'preview',
    title: template.title,
    description: template.description ?? undefined,
    price: template.price ?? undefined,
    location: template.location ?? undefined,
    priority: 'medium',
    image_url: template.image_url ?? undefined,
    store_url: template.website_url ?? undefined,
    is_claimed: false,
    created_at: previewTimestamp,
    updated_at: previewTimestamp,
  }), [couple?.id, previewTimestamp]);

  const deriveCategory = useCallback(
    (template: DbTemplate) => template.category[0] || inferCategory(template.title, template.description ?? undefined),
    [],
  );

  const createGiftPayload = useCallback(
    (template: DbTemplate, registryId: string): Record<string, unknown> => ({
      registry_id: registryId,
      title: template.title,
      description: template.description,
      price: template.price,
      category: deriveCategory(template),
      priority: 'medium',
      image_url: template.image_url,
      store_url: template.website_url,
      location: template.location,
      is_claimed: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sort_index: Math.floor(Date.now() / 1000),
    }),
    [deriveCategory],
  );

  const insertGiftWithFallback = useCallback(
    async (initialPayload: Record<string, unknown>) => {
      let attempt = 0;
      const draft: Record<string, unknown> = { ...initialPayload };
      const removeKey = (key: string) => {
        if (key in draft) {
          delete draft[key];
          attempt += 1;
          return true;
        }
        return false;
      };

      while (attempt < 4) {
        const { error } = await supabase.from('gifts').insert(draft);
        if (!error) return true;

        const message = String(error.message ?? '');
        const code = (error as { code?: string }).code ?? '';
        if (code === '42703' || message.includes('column')) {
          if (message.includes('short_id') && removeKey('short_id')) continue;
          if (message.includes('location') && removeKey('location')) continue;
          if (message.includes('store_url') && removeKey('store_url')) continue;
          if (message.includes('sort_index') && removeKey('sort_index')) continue;
          if (message.includes('created_at') && removeKey('created_at')) continue;
          if (message.includes('updated_at') && removeKey('updated_at')) continue;
          if (message.includes('registry_id') && 'registry_id' in draft) {
            draft.couple_id = draft.registry_id;
            delete draft.registry_id;
            attempt += 1;
            continue;
          }
        }
        return false;
      }
      return false;
    },
    [supabase],
  );

  // Randomize category order (keep 'all' first, drop 'donation')
  const randomizedCategories = useMemo(() => {
    const all = templateCategories.find((c) => c.id === 'all');
    const rest = templateCategories.filter((c) => c.id !== 'all' && c.id !== 'donation');
    // Fisher-Yates shuffle
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [all!, ...rest];
  }, []);

  // Infer robust category (fixes inputs that all came in as 'donation')
  const [baseTemplates, setBaseTemplates] = useState<DbTemplate[]>([]);

  // Load templates from DB (read-only list managed by admin)
  useEffect(() => {
    const loadFromDb = async () => {
      try {
        const { data: templateRows, error } = await supabase
          .from('templates')
          .select('id, category, title, description, image_url, price, location, website_url, created_at')
          .returns<TemplateRow[]>();
        if (error) throw error;

        const normalizeRow = (row: TemplateRow): DbTemplate => ({
          id: row.id,
          category: normalizeToUiCategories(row.category, row.title ?? undefined, row.description ?? undefined),
          title: row.title ?? '',
          description: row.description ?? null,
          image_url: row.image_url ?? null,
          price: row.price ?? null,
          location: row.location ?? null,
          website_url: row.website_url ?? null,
        });

        let merged = (templateRows ?? []).map(normalizeRow);

        try {
          const raw = typeof window !== 'undefined' ? localStorage.getItem(LOCAL_OV_KEY) : null;
          if (raw) {
            const map = JSON.parse(raw) as Record<string, Partial<DbTemplate>>;
            merged = merged.map((template) => {
              const override = map[template.id];
              if (!override) return template;
              const overrideCategories = override.category;
              return {
                ...template,
                title: override.title ?? template.title,
                description: override.description ?? template.description,
                image_url: override.image_url ?? template.image_url,
                price: typeof override.price === 'number' ? override.price : template.price,
                category: Array.isArray(overrideCategories) && overrideCategories.length > 0
                  ? overrideCategories
                  : template.category,
              };
            });
          }
        } catch (storageError) {
          console.warn('Lokale template overrides konden niet worden gelezen:', storageError);
        }

        setBaseTemplates(merged);
      } catch (e) {
        console.error('Kon templates niet laden:', e);
      } finally {
        setLoading(false);
      }
    };

    void loadFromDb();
  }, [supabase]);

  // (no overrides: templates are read-only; gifts carry user edits)

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const authUser = data.user ?? null;
        setUser(authUser);

        if (!authUser) {
          router.push('/auth');
          return;
        }

        const cid = searchParams?.get('cid');
        const registryQuery = supabase
          .from('registries')
          .select('*, registry_members!inner(user_id, role)');

        let registryResult;
        if (cid) {
          registryResult = await registryQuery
            .eq('id', cid)
            .eq('registry_members.user_id', authUser.id)
            .in('registry_members.role', ['owner', 'editor'])
            .maybeSingle<RegistryRow>();
        } else {
          registryResult = await registryQuery
            .eq('registry_members.user_id', authUser.id)
            .in('registry_members.role', ['owner', 'editor'])
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle<RegistryRow>();
        }

        if (registryResult.error || !registryResult.data) {
          router.push('/onboarding');
          return;
        }

        setCouple(registryResult.data);
        setLoading(false);

        if (enableOverrides) {
          try {
            const { data: overrideRows, error: overrideError } = await supabase
              .from('template_overrides')
              .select('template_id, title, description, image_url, is_deleted')
              .returns<TemplateOverride[]>();
            if (overrideError) throw overrideError;
            const overrides = overrideRows ?? [];
            if (overrides.length > 0) {
              setBaseTemplates((prev) => prev.map((template) => {
                const override = overrides.find((item) => item.template_id === template.id && !item.is_deleted);
                if (!override) return template;
                return {
                  ...template,
                  title: override.title ?? template.title,
                  description: override.description ?? template.description,
                  image_url: override.image_url ?? template.image_url,
                };
              }));
            }
          } catch (overrideErr) {
            console.warn('Kon template overrides niet laden:', overrideErr);
          }
        }
      } catch (err) {
        console.error('Gebruiker kon niet worden geladen:', err);
      }
    };

    void getUser();
  }, [enableOverrides, router, searchParams, supabase]);

  const byCategory = activeCategory === 'all'
    ? baseTemplates
    : baseTemplates.filter((template) => template.category.includes(activeCategory));
  const q = query.trim().toLowerCase();
  const filteredTemplates = q
    ? byCategory.filter(t =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      )
    : byCategory;

  // Stable ordering rules:
  // - In 'all' category: keep Huwelijksreisfonds first, then Vluchten; others alphabetical by title
  // - In other categories: alphabetical by title
  const anchorRank = (template: DbTemplate): number => {
    const id = template.id.toLowerCase();
    const title = template.title.trim().toLowerCase();
    if (id === 'huwelijksreisfonds' || id === 'honeymoon_fund' || title === 'huwelijksreisfonds') return 0; // top-most
    if (id === 'vluchten' || id === 'flights' || title === 'vluchten') return 1; // second
    return Number.POSITIVE_INFINITY;
  };
  const alphaCmp = (a?: string | null, b?: string | null) =>
    String(a || '').localeCompare(String(b || ''), 'nl', { sensitivity: 'base' });

  const displayTemplates = useMemo(() => {
    const list = [...filteredTemplates];
    if (activeCategory === 'all') {
      return list.sort((a, b) => {
        const ra = anchorRank(a);
        const rb = anchorRank(b);
        if (ra !== rb) return ra - rb;
        return alphaCmp(a.title, b.title);
      });
    }
    return list.sort((a, b) => alphaCmp(a.title, b.title));
     
  }, [filteredTemplates, activeCategory]);

  const BlankGiftTile = () => (
    <div className="group relative w-full">
      <button
        type="button"
        onClick={() => router.push('/cadeaus/aanmaken')}
        className="w-full text-left"
      >
        <div className="relative aspect-[16/10] flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-gray-300 bg-white transition-all duration-200 ease-out hover:border-[#5E3C44] hover:bg-[#5E3C44]/5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 transition-colors duration-200 group-hover:bg-[#5E3C44]/10">
            <Plus className="h-6 w-6 text-gray-600 group-hover:text-[#5E3C44]" />
          </div>
          <p className="text-sm font-medium text-center text-gray-600 group-hover:text-[#5E3C44]">
            Cadeau toevoegen
          </p>
        </div>
      </button>
    </div>
  );

  const incrementTemplate = (templateId: string) => {
    setQuantities(prev => ({ ...prev, [templateId]: (prev[templateId] || 0) + 1 }));
  };

  const decrementTemplate = (templateId: string) => {
    setQuantities(prev => {
      const next: Record<string, number> = { ...prev };
      const v = (next[templateId] || 0) - 1;
      if (v <= 0) delete next[templateId]; else next[templateId] = v;
      return next;
    });
  };

  const totalSelected = Object.values(quantities).reduce((a, b) => a + b, 0);

  const addSelectedGifts = async () => {
    if (!couple || totalSelected === 0) return;
    try {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (authUser?.id) {
          await supabase
            .from('registry_members')
            .upsert([
              { registry_id: couple.id, user_id: authUser.id, role: 'owner' },
            ], { onConflict: 'registry_id,user_id', ignoreDuplicates: true });
        }
      } catch (membershipError) {
        if (debugMode) console.warn('Membership upsert ignored:', membershipError);
      }

      let failures = 0;
      const queue: DbTemplate[] = [];
      for (const template of filteredTemplates) {
        const qty = quantities[template.id] ?? 0;
        for (let i = 0; i < qty; i += 1) {
          queue.push(template);
        }
      }

      for (const template of queue) {
        const payload = createGiftPayload(template, couple.id);
        const succeeded = await insertGiftWithFallback(payload);
        if (!succeeded) {
          failures += 1;
          if (debugMode) {
            console.error('Insert error (multi): could not insert after fallbacks', payload);
          }
        }
      }

      if (failures > 0) {
        showToast('Sommige cadeaus konden niet worden toegevoegd. Probeer het opnieuw.');
      }
      router.push('/mijn-cadeaulijst?t=added');
    } catch (error) {
      console.error('Error adding selected gifts:', error);
      showToast('Er is een fout opgetreden bij het toevoegen van de cadeaus.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (!user || !couple) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 overflow-x-hidden scroll-smooth">
      {/* Desktop top-left logo outside the fixed-width container */}
      <div className="hidden lg:block fixed top-4 left-6 z-40">
        <Link href="/dashboard" aria-label="Ga naar dashboard">
          <Image src={troulyHeaderLogo} alt="Trouly" className="h-10 w-auto" priority />
        </Link>
      </div>
      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Main Content - 75-80% (left) */}
        <div className="flex-1 pt-3 pb-6 px-4 md:pt-6 md:pb-8 md:px-8">
          <div className="mx-auto w-full max-w-screen-2xl px-4 sm:px-6 lg:px-12 box-border">
            {/* Top brand + actions */}
            <div className="pt-0 sm:pt-1">
              {/* Logo top-left */}
              <div className="mb-2 sm:mb-4 block lg:hidden">
                <Link href="/dashboard" className="inline-flex items-center">
                  <Image src={troulyHeaderLogo} alt="Trouly" className="h-10 w-auto" priority />
                </Link>
              </div>

              {/* Back to my list */}
              <div className="mb-3">
                <Link
                  href="/mijn-cadeaulijst"
                  className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Terug
                </Link>
              </div>

              {/* Mobile quick action removed as the first placeholder already offers 'Cadeau toevoegen' */}

              {/* Search input with extra spacing below buttons */}
              <div className="relative mx-auto mb-6 w-full sm:max-w-xs md:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Zoek naar belevenissen of ideeën..."
                  className="w-full rounded-full border border-gray-300 px-4 py-2 pl-9 pr-4 focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                />
              </div>
            </div>

            {/* Kop */}
            <div className="mb-8 flex items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Laat je inspireren</h1>
                <p className="text-gray-600">Kies uit ervaringen die jullie dichter bij elkaar brengen — momenten om te beleven, niet om uit te pakken.</p>
              </div>
              <div className="flex items-center gap-2"></div>
            </div>

            {/* Categorieën met iconen (horizontaal scrollbaar) */}
              <div className="mb-8">
              <div className="flex space-x-3 overflow-x-auto scrollbar-hide whitespace-nowrap py-1">
                {randomizedCategories.map((category) => {
                  const isActive = activeCategory === category.id;
                  const Icon =
                    category.id === 'all' ? GiftIcon :
                    category.id === 'activities' ? Plane :
                    category.id === 'adventure' ? Mountain :
                    category.id === 'funds' ? Wallet :
                    category.id === 'relaxation' ? Flower2 :
                    category.id === 'cultural' ? Landmark :
                    category.id === 'dining' ? Utensils :
                    category.id === 'essentials' ? ShoppingBag :
                    category.id === 'stays' ? BedDouble :
                    category.id === 'transport' ? TrainFront :
                    category.id === 'nature' ? Tent :
                    category.id === 'romance' ? Heart :
                    GiftIcon;
                  return (
                    <button
                      key={category.id}
                      onClick={() => setActiveCategory(category.id)}
                      className={`group flex-none inline-flex flex-col items-center justify-center px-3 py-2 text-xs whitespace-nowrap transition-colors space-y-1 ${
                        isActive ? 'text-black' : 'text-gray-600 hover:text-black'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                      <span className="leading-none">{category.name}</span>
                      <span
                        className={`mt-1 block h-0.5 rounded transition-all duration-200 ${
                          isActive
                            ? 'w-6 bg-gray-400'
                            : 'w-0 bg-transparent group-hover:w-6 group-hover:bg-gray-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Templates Grid - responsive (use GiftCard to match /mijn-cadeaulijst) */}
            <div className="w-full overflow-hidden grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-6">
              {/* Blank gift tile at the start */}
              <BlankGiftTile />
              {displayTemplates.map((template) => {
                const previewGift = templateToGiftPreview(template);
                return (
                  <div key={template.id} className="relative group w-full">
                    {/* Clickable area increments quantity, with GiftCard visual */}
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => incrementTemplate(template.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter') incrementTemplate(template.id); }}
                    >
                      <GiftCard gift={previewGift} isOwner showClaimButton={false} />
                    </button>

                    {/* Editing of sjablonen disabled */}

                    

                    {/* Quantity controls */}
                    {!(quantities[template.id] > 0) ? (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); incrementTemplate(template.id); }}
                        className="absolute top-3 right-3 z-20 w-8 h-8 bg-white/90 backdrop-blur-sm hover:bg-white rounded-full flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110"
                        aria-label="Cadeau toevoegen"
                        title="Cadeau toevoegen"
                      >
                        <Plus className="h-4 w-4 text-gray-700" />
                      </button>
                    ) : (
                      <div className="absolute top-3 right-3 z-20 inline-flex items-center rounded-full bg-white/95 backdrop-blur px-2 py-1 shadow-sm border border-gray-200">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); decrementTemplate(template.id); }}
                          className="w-6 h-6 inline-flex items-center justify-center rounded-full hover:bg-gray-100"
                          aria-label="Verwijder"
                        >
                          <Minus className="h-4 w-4 text-gray-700" />
                        </button>
                        <span className="mx-2 text-sm font-semibold text-gray-900">{quantities[template.id] || 0}</span>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); incrementTemplate(template.id); }}
                          className="w-6 h-6 inline-flex items-center justify-center rounded-full hover:bg-gray-100"
                          aria-label="Toevoegen"
                        >
                          <Plus className="h-4 w-4 text-gray-700" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Blank gift tile at the end */}
              <BlankGiftTile />
            </div>

            

            {/* Floating add button */}
            {totalSelected > 0 && (
              <div className="fixed bottom-6 right-6 z-50">
                <Button onClick={addSelectedGifts} className="rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white px-5 py-3 shadow-lg">
                  Voeg {totalSelected} cadeau{totalSelected > 1 ? 's' : ''} toe
                </Button>
              </div>
            )}

            {/* Lege staat */}
            {filteredTemplates.length === 0 && (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-4">
                  <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-1">Geen sjablonen gevonden</h3>
                <p className="text-gray-500">Probeer een andere categorie te kiezen of maak een eigen cadeau.</p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - 20-25% (right) - hidden on mobile */}
        <div className="hidden lg:block lg:w-1/4 lg:min-w-[280px] lg:max-w-[320px]">
          <TemplatesSidebar activeItem="templates" />
        </div>
      </div>
      {/* Templates are read-only; edits happen on gifts after adding */}
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />

      {/* Sjablonen bewerken is uitgeschakeld */}
    </div>
  );
}
