'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, Check, Loader2 } from 'lucide-react';

import { createSupabaseClient } from '@/lib/supabase';
import { DEFAULT_COVER_IMAGE } from '@/lib/defaults';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';
import { slugify, generateRegistrySlug } from '@/lib/utils';
// Using canonical table name directly

type StepKey = 1 | 2 | 3;

type NotificationSettings = {
  generalEmails: boolean;
  giftUpdates: boolean;
  marketingTips: boolean;
};

type RegistryRow = {
  id: string;
};

type RegistryInsertPayload = {
  title: string;
  partner1_name: string;
  partner2_name: string;
  wedding_date: string | null;
  is_wedding_undecided: boolean;
  description: string | null;
  cover_image_url: string;
  greeting: string;
  is_public: boolean;
  service_fee_mode?: 'guest_pays' | 'owner_pays';
  service_fee_percent?: number | null;
};

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  generalEmails: true,
  giftUpdates: true,
  marketingTips: true,
};

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<StepKey>(1);

  // Step 1
  const [weddingDate, setWeddingDate] = useState('');
  const [decideLater, setDecideLater] = useState(false);
  const [storedWeddingDate, setStoredWeddingDate] = useState('');

  // Step 2
  const [myName, setMyName] = useState('');
  const [partnerName, setPartnerName] = useState('');

  // Step 3 (notification prefs)
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS,
  );

  // Load user session and guard route; redirect if already onboarded
  useEffect(() => {
    const initialize = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/auth');
          return;
        }

        const { data: couple, error } = await supabase
          .from('registries')
          .select(
            'id, partner1_name, partner2_name, wedding_date, is_wedding_undecided, registry_members!inner(user_id, role)'
          )
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner', 'editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<RegistryRow>();

        if (!error && couple) {
          router.push('/mijn-cadeaulijst');
          return;
        }

        const first = (user.user_metadata?.name || user.user_metadata?.first_name || '').trim();
        if (first) setMyName(first);

        const prefs = user.user_metadata?.notificationPreferences as
          | Partial<NotificationSettings>
          | undefined;
        if (prefs) {
          setNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, ...prefs });
        }
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [router, supabase]);

  const canContinueStep1 = decideLater || Boolean(weddingDate);
  const canContinueStep2 = Boolean(myName.trim()) && Boolean(partnerName.trim());
  const nextCtaEnabled = useMemo(() => {
    if (step === 1) return canContinueStep1;
    if (step === 2) return canContinueStep2;
    return true;
  }, [step, canContinueStep1, canContinueStep2]);

  const handleNext = () => setStep((s) => Math.min(3, s + 1) as StepKey);
  const handleBack = () => setStep((s) => Math.max(1, s - 1) as StepKey);

  const handleToggleDecideLater = (next: boolean) => {
    setDecideLater(next);
    if (next) {
      const nextStored = weddingDate || storedWeddingDate;
      setStoredWeddingDate(nextStored);
      setWeddingDate('');
    } else {
      setWeddingDate(storedWeddingDate);
    }
  };

  const handleWeddingDateChange = (value: string) => {
    setWeddingDate(value);
    setStoredWeddingDate(value);
  };

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/auth');
        return;
      }

      const baseSlugRaw = generateRegistrySlug(myName || '', partnerName || '');
      const fallbackBase =
        slugify(`${myName || 'wij'} en ${partnerName || 'wij'}`) || 'onze-trouly';
      const baseSlug = baseSlugRaw || fallbackBase;

      let uniqueSlug = baseSlug;
      for (let i = 0; i < 9; i++) {
        const { data: taken, error: takeErr } = await supabase
          .from('registries')
          .select('id')
          .eq('slug', uniqueSlug)
          .maybeSingle<{ id: string }>();

        if ((takeErr && takeErr.code === 'PGRST116') || !taken) break;
        uniqueSlug = `${baseSlug}-${i + 2}`;
      }

      const basePayload: RegistryInsertPayload = {
        title: `${myName.trim() || 'Onze'} & ${partnerName.trim() || 'Trouly'}`.trim(),
        partner1_name: myName.trim(),
        partner2_name: partnerName.trim(),
        wedding_date: decideLater ? null : weddingDate || null,
        is_wedding_undecided: decideLater,
        description: null,
        cover_image_url: DEFAULT_COVER_IMAGE,
        greeting: 'Jullie persoonlijke bericht komt hier...',
        is_public: false,
        service_fee_mode: 'guest_pays',
        service_fee_percent: 3.5,
      };

      const { data: sess } = await supabase.auth.getSession();
      const accessToken = sess?.session?.access_token || '';

      let finalSlug = uniqueSlug;
      let created = false;
      let lastErrorMessage = 'Registry create failed';

      for (let attempt = 0; attempt < 5; attempt++) {
        const payload = { ...basePayload, slug: finalSlug };
        const resp = await fetch('/api/registries/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: accessToken ? `Bearer ${accessToken}` : '',
          },
          body: JSON.stringify(payload),
        });

        if (resp.ok) {
          created = true;
          break;
        }

        const errorBody = await resp.json().catch(() => ({}));

        if (resp.status === 409 || errorBody?.code === '23505') {
          finalSlug = `${baseSlug}-${Math.random().toString(36).slice(-4)}`;
          lastErrorMessage = 'Slug already in use, retrying with alternative';
          continue;
        }

        lastErrorMessage = errorBody?.error || errorBody?.message || lastErrorMessage;
        throw new Error(lastErrorMessage);
      }

      if (!created) {
        throw new Error(lastErrorMessage);
      }

      // Do not auto-seed gifts: users should create their first gift themselves.

      const updatedMetadata = {
        ...(user.user_metadata || {}),
        notificationPreferences: notificationSettings,
      };
      await supabase.auth.updateUser({ data: updatedMetadata });

      try {
        const headers: Record<string, string> = {};
        if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
        await fetch('/api/email/couple-welcome', {
          method: 'POST',
          credentials: 'include',
          headers,
        });
        // Fire-and-forget internal admin notification
        try {
          await fetch('/api/email/admin-new-signup', {
            method: 'POST',
            credentials: 'include',
            headers,
          });
        } catch {}
      } catch (welcomeErr) {
        console.error('Welcome email failed', welcomeErr);
      }

      router.push('/mijn-cadeaulijst');
      // Keep saving=true so the spinner stays visible until navigation.
    } catch (error: unknown) {
      console.error('Onboarding failed', error);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-gray-100 via-white to-white flex items-start justify-center px-4 py-16">
      <div className="absolute top-6 left-1/2 -translate-x-1/2 lg:left-8 lg:translate-x-0 z-10 select-none">
        <Link href="/" aria-label="Ga naar home">
          <Image src={troulyHeaderLogo} alt="Trouly" className="h-8 w-auto lg:h-10" priority />
        </Link>
      </div>

      <div className="w-full max-w-2xl">
        <div className="mb-6 text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">Welkom bij Trouly</h1>
          <p className="mt-1 text-sm sm:text-base text-gray-600">
            We zetten alles klaar in drie korte stappen.
          </p>
        </div>

        <div className="mb-6">
          <div className="flex items-center gap-3">
            {[1, 2, 3].map((n) => {
              const active = step === n;
              const done = step > n;
              return (
                <div key={n} className={`flex items-center gap-3 ${n === 3 ? 'flex-none' : 'flex-1'}`}>
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                      active
                        ? 'bg-[#5E3C44] text-white'
                        : done
                        ? 'bg-[#5E3C44] text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : n}
                  </div>
                  {n < 3 && (
                    <div
                      className={`h-1 rounded-full ${
                        step > n ? 'bg-[#5E3C44]' : 'bg-gray-200'
                      } flex-1`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step panels */}
        {step === 1 && (
          <StepOne
            weddingDate={weddingDate}
            decideLater={decideLater}
            onWeddingDateChange={handleWeddingDateChange}
            onToggleDecideLater={handleToggleDecideLater}
            onNext={handleNext}
            nextCtaEnabled={nextCtaEnabled}
          />
        )}
        {step === 2 && (
          <StepTwo
            myName={myName}
            partnerName={partnerName}
            setMyName={setMyName}
            setPartnerName={setPartnerName}
            onBack={handleBack}
            onNext={handleNext}
            nextCtaEnabled={nextCtaEnabled}
          />
        )}
        {step === 3 && (
          <StepThree
            notificationSettings={notificationSettings}
            setNotificationSettings={setNotificationSettings}
            onBack={handleBack}
            onFinish={handleFinish}
            saving={saving}
          />
        )}
      </div>
    </div>
  );
}

interface StepOneProps {
  weddingDate: string;
  decideLater: boolean;
  onWeddingDateChange: (value: string) => void;
  onToggleDecideLater: (next: boolean) => void;
  onNext: () => void;
  nextCtaEnabled: boolean;
}

function StepOne({ weddingDate, decideLater, onWeddingDateChange, onToggleDecideLater, onNext, nextCtaEnabled }: StepOneProps) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-white/90 p-6 shadow-xl backdrop-blur">
      <div className="flex items-center gap-3 mb-4">
        <div className="h-10 w-10 rounded-full bg-[#5E3C44]/10 text-[#5E3C44] flex items-center justify-center">
          <Heart className="h-5 w-5" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900">Jullie grote dag komt eraan!</h2>
      </div>
      <p className="text-sm text-gray-600 mb-4">
        Op welke dag zeggen jullie ‘JA!’ tegen elkaar? Je kunt dit later altijd aanpassen.
      </p>
      <div className="space-y-4">
        <div className="space-y-1">
          <Label
            htmlFor="wedding-date"
            className={`text-sm font-medium ${decideLater ? 'text-gray-400' : 'text-gray-700'}`}
          >
            Datum
          </Label>
          <DatePicker
            id="wedding-date"
            value={weddingDate}
            onChange={onWeddingDateChange}
            disabled={decideLater}
            placeholder={decideLater ? '' : 'Selecteer datum'}
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
          <span className="text-sm text-gray-700">We beslissen later</span>
          <div className="sm:ml-auto">
            <Toggle checked={decideLater} onChange={onToggleDecideLater} />
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
        <Button
          onClick={onNext}
          disabled={!nextCtaEnabled}
          className="rounded-full bg-[#5E3C44] text-white hover:bg-[#4A2D35] w-full sm:w-auto"
        >
          Volgende
        </Button>
      </div>
    </div>
  );
}

interface StepTwoProps {
  myName: string;
  partnerName: string;
  setMyName: Dispatch<SetStateAction<string>>;
  setPartnerName: Dispatch<SetStateAction<string>>;
  onBack: () => void;
  onNext: () => void;
  nextCtaEnabled: boolean;
}

function StepTwo({ myName, partnerName, setMyName, setPartnerName, onBack, onNext, nextCtaEnabled }: StepTwoProps) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-white/90 p-6 shadow-xl backdrop-blur">
      <h2 className="text-xl font-semibold text-gray-900 mb-1">Vertel ons wie jullie zijn</h2>
      <p className="text-sm text-gray-600 mb-4">
        Vul jullie voornamen in zodat we jullie Trouly lijst persoonlijk kunnen maken. Dit kun je later altijd wijzigen.
      </p>

      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="my-name" className="text-sm font-medium text-gray-700">
            Voornaam
          </Label>
          <Input
            id="my-name"
            value={myName}
            onChange={(e) => setMyName(e.target.value)}
            placeholder="Bijv. Luca"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="partner-name" className="text-sm font-medium text-gray-700">
            Voornaam partner
          </Label>
          <Input
            id="partner-name"
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            placeholder="Bijv. Sienna"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-stretch sm:justify-between gap-3">
        <Button variant="outline" onClick={onBack} className="w-full sm:w-auto">
          Terug
        </Button>
        <Button
          onClick={onNext}
          disabled={!nextCtaEnabled}
          className="rounded-full bg-[#5E3C44] text-white hover:bg-[#4A2D35] w-full sm:w-auto"
        >
          Volgende
        </Button>
      </div>
    </div>
  );
}

interface StepThreeProps {
  notificationSettings: NotificationSettings;
  setNotificationSettings: Dispatch<SetStateAction<NotificationSettings>>;
  onBack: () => void;
  onFinish: () => void;
  saving: boolean;
}

function StepThree({ notificationSettings, setNotificationSettings, onBack, onFinish, saving }: StepThreeProps) {
  return (
    <div className="rounded-3xl border border-gray-200 bg-white/90 p-6 shadow-xl backdrop-blur">
      <h2 className="text-xl font-semibold text-gray-900 mb-1">Welke e-mails wil je ontvangen?</h2>
      <p className="text-sm text-gray-600 mb-4">
        Kies je voorkeuren. Je kunt dit later altijd aanpassen in je account.
      </p>

      <div className="space-y-4">
        <NotificationToggle
          id="general-emails"
          label="Belangrijke updates"
          description="Ontvang meldingen over jullie account en cadeaulijst, zodat je altijd op de hoogte blijft."
          value={notificationSettings.generalEmails}
          onChange={() =>
            setNotificationSettings((prev) => ({ ...prev, generalEmails: !prev.generalEmails }))
          }
        />
        <NotificationToggle
          id="gift-updates"
          label="Cadeau-activiteiten"
          description="Word automatisch geïnformeerd wanneer gasten bijdragen of een bericht achterlaten."
          value={notificationSettings.giftUpdates}
          onChange={() =>
            setNotificationSettings((prev) => ({ ...prev, giftUpdates: !prev.giftUpdates }))
          }
        />
        <NotificationToggle
          id="marketing-tips"
          label="Trouly tips & inspiratie"
          description="Krijg af en toe inspiratie, nieuws en tips om jullie lijst nog mooier te maken."
          value={notificationSettings.marketingTips}
          onChange={() =>
            setNotificationSettings((prev) => ({ ...prev, marketingTips: !prev.marketingTips }))
          }
        />
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-stretch sm:justify-between gap-3">
        <Button variant="outline" onClick={onBack} className="w-full sm:w-auto">
          Terug
        </Button>
        <Button
          onClick={onFinish}
          disabled={saving}
          className="rounded-full bg-[#5E3C44] text-white hover:bg-[#4A2D35] w-full sm:w-auto"
        >
          {saving ? (
            <span className="inline-flex items-center">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Bezig…
            </span>
          ) : (
            'Ga aan de slag'
          )}
        </Button>
      </div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-[#5E3C44]' : 'bg-gray-200'
      }`}
      aria-pressed={checked}
    >
      <span
        className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function NotificationToggle({
  id,
  label,
  description,
  value,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  value: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 rounded-xl border border-gray-200 p-4">
      <div className="sm:pr-4">
        <label htmlFor={id} className="block text-sm font-medium text-gray-900">
          {label}
        </label>
        <p className="mt-1 text-sm text-gray-600 leading-relaxed break-words">{description}</p>
      </div>
      <div className="sm:pt-1">
        <Toggle checked={value} onChange={onChange} />
      </div>
    </div>
  );
}
