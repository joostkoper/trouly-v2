'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import type { User } from '@supabase/supabase-js';
import type { Couple } from '@/types';

type AccountFormState = {
  firstName: string;
  partnerName: string;
  email: string;
  partnerEmail: string;
  registrySlug: string;
  weddingDate: string;
};

type NotificationPreferences = {
  generalEmails: boolean;
  giftUpdates: boolean;
  marketingTips: boolean;
};

type AccountSettingsSnapshot = {
  firstName: string;
  partnerName: string;
  partnerEmail: string;
  registrySlug: string;
  weddingDate: string;
  stillDeciding: boolean;
  storedWeddingDate: string;
};

const INITIAL_ACCOUNT_FORM: AccountFormState = {
  firstName: '',
  partnerName: '',
  email: '',
  partnerEmail: '',
  registrySlug: '',
  weddingDate: '',
};

const createSettingsSnapshot = (
  form: AccountFormState,
  stillDeciding: boolean,
  storedWeddingDate: string,
): AccountSettingsSnapshot => ({
  firstName: form.firstName,
  partnerName: form.partnerName,
  partnerEmail: form.partnerEmail,
  registrySlug: form.registrySlug,
  weddingDate: form.weddingDate,
  stillDeciding,
  storedWeddingDate,
});

const areSettingsSnapshotsEqual = (a: AccountSettingsSnapshot, b: AccountSettingsSnapshot) =>
  a.firstName === b.firstName &&
  a.partnerName === b.partnerName &&
  a.partnerEmail === b.partnerEmail &&
  a.registrySlug === b.registrySlug &&
  a.weddingDate === b.weddingDate &&
  a.stillDeciding === b.stillDeciding &&
  a.storedWeddingDate === b.storedWeddingDate;

type TabKey = 'Instellingen' | 'Meldingen';

const TABS: TabKey[] = ['Instellingen', 'Meldingen'];

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stillDeciding, setStillDeciding] = useState(false);
  const [storedWeddingDate, setStoredWeddingDate] = useState('');
  const [slugError, setSlugError] = useState('');
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('Instellingen');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const [formData, setFormData] = useState<AccountFormState>({
    ...INITIAL_ACCOUNT_FORM,
  });
  const [savedSettingsSnapshot, setSavedSettingsSnapshot] = useState<AccountSettingsSnapshot>(
    () => createSettingsSnapshot(INITIAL_ACCOUNT_FORM, false, ''),
  );
  const [hasSettingsChanges, setHasSettingsChanges] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState<NotificationPreferences>(() => ({
    generalEmails: true,
    giftUpdates: true,
    marketingTips: true,
  }));
  const [savedNotificationSettings, setSavedNotificationSettings] = useState<NotificationPreferences>(() => ({
    generalEmails: true,
    giftUpdates: true,
    marketingTips: true,
  }));
  const [hasNotificationChanges, setHasNotificationChanges] = useState(false);
  const notificationPreferenceKeys: Array<keyof NotificationPreferences> = ['generalEmails', 'giftUpdates', 'marketingTips'];
  const areNotificationSettingsEqual = (
    a: NotificationPreferences,
    b: NotificationPreferences,
  ) => notificationPreferenceKeys.every((key) => a[key] === b[key]);

  const createCurrentSettingsSnapshot = (
    nextForm: AccountFormState = formData,
    nextStillDeciding: boolean = stillDeciding,
    nextStoredWeddingDate: string = storedWeddingDate,
  ) => createSettingsSnapshot(nextForm, nextStillDeciding, nextStoredWeddingDate);

  const updateSettingsDirtyState = (
    nextForm: AccountFormState = formData,
    nextStillDeciding: boolean = stillDeciding,
    nextStoredWeddingDate: string = storedWeddingDate,
  ) => {
    const nextSnapshot = createSettingsSnapshot(nextForm, nextStillDeciding, nextStoredWeddingDate);
    setHasSettingsChanges(!areSettingsSnapshotsEqual(nextSnapshot, savedSettingsSnapshot));
  };

  const handleFormFieldChange = (field: keyof AccountFormState) => (value: string) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      updateSettingsDirtyState(next, stillDeciding, storedWeddingDate);
      return next;
    });
  };
  const { toast, showToast, hideToast } = useToast();

  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);

  useEffect(() => {
    const loadUserAndCouple = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setUser(user);

        if (!user) {
          router.push('/auth');
          return;
        }

              const { data: coupleData, error: coupleError } = await supabase
          .from('registries')
          .select('*, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!coupleError && coupleData) {
          const weddingDate = coupleData.wedding_date || '';
          const undecided = coupleData.is_wedding_undecided ?? !weddingDate;

          const nextForm: AccountFormState = {
            firstName: coupleData.partner1_name || user.user_metadata?.name || user.user_metadata?.first_name || '',
            partnerName: coupleData.partner2_name || '',
            email: user.email || '',
            partnerEmail: '',
            registrySlug: coupleData.slug || '',
            weddingDate: undecided ? '' : weddingDate,
          };

          setCouple(coupleData);
          setStoredWeddingDate(weddingDate);
          setStillDeciding(undecided);
          setFormData(nextForm);

          const snapshot = createSettingsSnapshot(nextForm, undecided, weddingDate);
          setSavedSettingsSnapshot(snapshot);
          setHasSettingsChanges(false);
        }
      } catch (error) {
        console.error('Error loading account data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUserAndCouple();
  }, [router, supabase]);

  // Realtime sync for wedding date: keep in step with other views
  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`account-registry:${couple.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'registries', filter: `id=eq.${couple.id}` },
        (payload) => {
          const next = payload.new as Partial<Couple>;
          const nextWedding = (next.wedding_date as string | null) || '';
          const nextUndecided = Boolean(next.is_wedding_undecided ?? !nextWedding);

          setStillDeciding(nextUndecided);
          setStoredWeddingDate(nextWedding);
          setFormData((prev) => {
            const merged: AccountFormState = { ...prev, weddingDate: nextUndecided ? '' : nextWedding };
            const snapshot = createSettingsSnapshot(merged, nextUndecided, nextWedding);
            setSavedSettingsSnapshot(snapshot);
            setHasSettingsChanges(false);
            return merged;
          });
        },
      )
      .subscribe();

    return () => {
      try { supabase.removeChannel(channel); } catch {}
    };
  }, [couple?.id, supabase]);

  useEffect(() => {
    if (!user) {
      const defaults = { generalEmails: true, giftUpdates: true, marketingTips: true };
      setNotificationSettings(defaults);
      setSavedNotificationSettings(defaults);
      setHasNotificationChanges(false);
      return;
    }

    const prefs = user.user_metadata?.notificationPreferences as Partial<typeof notificationSettings> | undefined;
    if (prefs) {
      const merged = {
        generalEmails: true,
        giftUpdates: true,
        marketingTips: true,
        ...prefs,
      };
      setNotificationSettings(merged);
      setSavedNotificationSettings(merged);
      setHasNotificationChanges(false);
    } else {
      const defaults = { generalEmails: true, giftUpdates: true, marketingTips: true };
      setNotificationSettings(defaults);
      setSavedNotificationSettings(defaults);
      setHasNotificationChanges(false);
    }
  }, [user]);

  const validateSlugFormat = (slug: string) => /^[a-z0-9-]*$/.test(slug);

  const checkSlugAvailability = async (slug: string) => {
    if (!slug || slug.length < 3) {
      setSlugError('');
      return true;
    }

    setCheckingSlug(true);
    setSlugError('');

    try {
      const { data, error } = await supabase
        .from('registries')
        .select('id')
        .eq('slug', slug)
        .neq('id', couple?.id || '')
        .single();

      if (data && !error) {
        setSlugError('Deze URL is al bezet.');
        return false;
      }

      if (error && error.code !== 'PGRST116') {
        console.error('Error checking slug:', error);
      }

      return true;
    } catch (error) {
      console.error('Error checking slug availability:', error);
      return true;
    } finally {
      setCheckingSlug(false);
    }
  };

  const handleSlugChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.toLowerCase();
    if (!validateSlugFormat(value) && value !== '') {
      return;
    }

    setFormData((prev) => {
      const next = { ...prev, registrySlug: value };
      updateSettingsDirtyState(next, stillDeciding, storedWeddingDate);
      return next;
    });
    setSlugError('');

    if (value.length >= 3) {
      void checkSlugAvailability(value);
    }
  };

  const handleNotificationToggle = (
    key: keyof NotificationPreferences,
    label: string,
  ) => {
    setNotificationSettings((prev) => {
      const nextValue = !prev[key];
      const nextSettings = {
        ...prev,
        [key]: nextValue,
      };
      showToast(
        `${label} ${nextValue ? 'ingeschakeld' : 'uitgeschakeld'}. Vergeet niet op "Meldingen opslaan" te klikken.`
      );
      setHasNotificationChanges(!areNotificationSettingsEqual(nextSettings, savedNotificationSettings));
      return nextSettings;
    });
  };

  const handleSaveNotifications = async () => {
    if (savingNotifications || !hasNotificationChanges) {
      return;
    }

    setSavingNotifications(true);
    const startTime = Date.now();
    const settingsToSave = { ...notificationSettings };

    try {
      if (!user) {
        throw new Error('Geen gebruiker gevonden. Log opnieuw in en probeer het nog eens.');
      }

      const updatedMetadata = {
        ...(user.user_metadata || {}),
        notificationPreferences: settingsToSave,
      };

      const { data, error } = await supabase.auth.updateUser({
        data: updatedMetadata,
      });

      if (error) {
        throw error;
      }

      if (data?.user) {
        setUser(data.user);
      }

      showToast('Meldingen zijn succesvol bijgewerkt.');
      setSavedNotificationSettings(settingsToSave);
      const stillDirty = !areNotificationSettingsEqual(notificationSettings, settingsToSave);
      setHasNotificationChanges(stillDirty);
    } catch (error: unknown) {
      console.error('Error updating notification settings:', error);
      const message =
        error instanceof Error
          ? `Opslaan mislukt: ${error.message}`
          : 'Er is een fout opgetreden bij het opslaan van je meldingen.';
      showToast(message);
    } finally {
      const elapsed = Date.now() - startTime;
      if (elapsed < 1000) {
        await new Promise((resolve) => setTimeout(resolve, 1000 - elapsed));
      }
      setSavingNotifications(false);
    }
  };

  const handleToggleStillDeciding = async (next: boolean) => {
    setStillDeciding(next);

    if (next) {
      const nextStoredDate = formData.weddingDate || storedWeddingDate;
      setStoredWeddingDate(nextStoredDate);
      const nextForm = { ...formData, weddingDate: '' };
      setFormData(nextForm);
      updateSettingsDirtyState(nextForm, next, nextStoredDate);
      // Persist immediately so other views sync via realtime
      try {
        if (couple?.id) {
          await supabase.from('registries').update({ is_wedding_undecided: true, wedding_date: nextStoredDate || null }).eq('id', couple.id);
        }
      } catch {}
    } else {
      const nextForm = { ...formData, weddingDate: storedWeddingDate };
      setFormData(nextForm);
      updateSettingsDirtyState(nextForm, next, storedWeddingDate);
      try {
        if (couple?.id) {
          await supabase.from('registries').update({ is_wedding_undecided: false, wedding_date: storedWeddingDate || null }).eq('id', couple.id);
        }
      } catch {}
    }
  };

  const handleWeddingDateChange = (value: string) => {
    const nextForm = { ...formData, weddingDate: value };
    setFormData(nextForm);
    setStoredWeddingDate(value);
    updateSettingsDirtyState(nextForm, stillDeciding, value);
  };

  const ToggleSwitch = ({ checked }: { checked: boolean }) => (
    <span
      aria-hidden
      className={`pointer-events-none relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${
        checked ? 'bg-[#5E3C44]' : 'bg-gray-200'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </span>
  );

  const handleSave = async () => {
    if (saving || !hasSettingsChanges) {
      return;
    }

    if (!user || !couple) {
      showToast('Log opnieuw in en probeer het nog eens.');
      return;
    }

    const formSnapshot: AccountFormState = { ...formData };
    const stillDecidingSnapshot = stillDeciding;
    const storedWeddingDateSnapshot = storedWeddingDate;

    if (formSnapshot.registrySlug && !validateSlugFormat(formSnapshot.registrySlug)) {
      setSlugError('Alleen kleine letters, cijfers en koppeltekens zijn toegestaan.');
      return;
    }

    if (formSnapshot.registrySlug && formSnapshot.registrySlug.length < 3) {
      setSlugError('URL moet minimaal 3 tekens bevatten.');
      return;
    }

    setSaving(true);
    const startTime = Date.now();

    try {
      if (formSnapshot.registrySlug) {
        const isAvailable = await checkSlugAvailability(formSnapshot.registrySlug);
        if (!isAvailable) {
          return;
        }
      }

      const { error } = await supabase
        .from('registries')
        .update({
          partner1_name: formSnapshot.firstName,
          partner2_name: formSnapshot.partnerName,
          slug: formSnapshot.registrySlug || null,
          wedding_date: storedWeddingDateSnapshot || null,
          is_wedding_undecided: stillDecidingSnapshot,
          updated_at: new Date().toISOString(),
        })
        .eq('id', couple.id);

      if (error) {
        if (error.code === '23505') {
          setSlugError('Deze URL is al in gebruik.');
          return;
        }
        throw error;
      }

      setCouple({
        ...couple,
        partner1_name: formSnapshot.firstName,
        partner2_name: formSnapshot.partnerName,
        slug: formSnapshot.registrySlug || undefined,
        wedding_date: storedWeddingDateSnapshot || undefined,
        is_wedding_undecided: stillDecidingSnapshot,
      });

      const savedSnapshot = createSettingsSnapshot(
        formSnapshot,
        stillDecidingSnapshot,
        storedWeddingDateSnapshot,
      );
      setSavedSettingsSnapshot(savedSnapshot);

      const latestSnapshot = createCurrentSettingsSnapshot();
      setHasSettingsChanges(!areSettingsSnapshotsEqual(latestSnapshot, savedSnapshot));

      showToast('Je gegevens zijn succesvol opgeslagen!');
    } catch (error: unknown) {
      console.error('Error saving account data:', error);
      const message =
        error instanceof Error
          ? `Fout: ${error.message}`
          : 'Er is een fout opgetreden bij het opslaan van je gegevens.';
      showToast(message);
    } finally {
      const elapsed = Date.now() - startTime;
      if (elapsed < 1000) {
        await new Promise((resolve) => setTimeout(resolve, 1000 - elapsed));
      }
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount) {
      return;
    }

    setDeletingAccount(true);

    try {
      const response = await fetch('/api/account/delete', {
        method: 'POST',
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const errorMessage = errorBody?.error || 'Er is een fout opgetreden bij het verwijderen van je account.';
        throw new Error(errorMessage);
      }

      showToast('Account verwijderd. We melden je af…');
      await supabase.auth.signOut();
      setShowDeleteConfirm(false);

      setTimeout(() => {
        router.push('/');
      }, 1200);
    } catch (error: unknown) {
      console.error('Error deleting account:', error);
      const message =
        error instanceof Error
          ? `Verwijderen mislukt: ${error.message}`
          : 'Er is een fout opgetreden bij het verwijderen van je account.';
      showToast(message);
    } finally {
      setDeletingAccount(false);
    }
  };

  const InputField = ({
    id,
    label,
    value,
    onChange,
    disabled = false,
    placeholder,
    helper,
    type = 'text',
  }: {
    id: string;
    label: string;
    value: string;
    onChange?: (value: string) => void;
    disabled?: boolean;
    placeholder?: string;
    helper?: string;
    type?: string;
  }) => (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className={`w-full rounded-md border-gray-300 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44] ${
          disabled ? 'cursor-not-allowed bg-gray-50 text-gray-500' : ''
        }`}
      />
      {helper && <p className="text-xs text-gray-500">{helper}</p>}
    </div>
  );

  const NotificationToggle = ({
    id,
    label,
    description,
    value,
    onChange,
    disabled = false,
  }: {
    id: string;
    label: string;
    description: string;
    value: boolean;
    onChange: () => void;
    disabled?: boolean;
  }) => (
    <div className="flex items-start justify-between gap-6 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex-1">
        <Label htmlFor={id} className="text-sm font-medium text-gray-900">
          {label}
        </Label>
        <p className="mt-1 text-sm text-gray-500">{description}</p>
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={value}
        aria-disabled={disabled}
        disabled={disabled}
        onClick={() => {
          if (disabled) {
            return;
          }
          onChange();
        }}
        className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full transition-colors duration-200 ${
          value ? 'bg-[#5E3C44]' : 'bg-gray-200'
        } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <span
          className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
            value ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
        <span className="sr-only">{label}</span>
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#5E3C44]" />
      </div>
    );
  }

  if (!user || !couple) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white" data-no-footer="true">
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <h1 className="text-3xl font-semibold text-gray-900 mb-6">Account</h1>

        {/* No global verify banner here. Verification is only enforced when making a list public. */}

        <div className="border-b border-gray-200 mb-8">
          <nav className="flex space-x-6 overflow-x-auto">
            {TABS.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`pb-3 text-sm whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-b-2 border-[#5E3C44] font-semibold text-gray-900'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </nav>
        </div>

        {activeTab === 'Instellingen' && (
          <div className="space-y-10">
            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-800"><span className="font-bold text-gray-900">Namen</span></h2>
                <p className="text-sm text-gray-500">Deze namen verschijnen overal in jullie Trouly-ervaring: op jullie cadeaulijst en in gedeelde berichten.</p>
              </div>
              <InputField
                id="firstName"
                label="Voornaam"
                value={formData.firstName}
                onChange={handleFormFieldChange('firstName')}
              />
              <InputField
                id="partnerName"
                label="Voornaam partner"
                value={formData.partnerName}
                onChange={handleFormFieldChange('partnerName')}
              />
            </section>

            <div className="border-b border-gray-200" />

            <section className="space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-900">EMAIL</h2>
              <InputField
                id="email"
                label="E-mailadres"
                value={formData.email}
                disabled
                helper="Alleen zichtbaar voor jou"
              />
              <InputField
                id="partnerEmail"
                label="E-mailadres partner"
                value={formData.partnerEmail}
                onChange={handleFormFieldChange('partnerEmail')}
                helper="Optioneel"
              />
            </section>

            <div className="border-b border-gray-200" />

            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-800">
                  <span className="font-bold text-gray-900">Trouly URL</span>
                </h2>
                <p className="text-sm text-gray-500">
                  Kies een eenvoudige adresnaam om jullie pagina te delen met gasten. Gebruik geen spaties, speciale tekens of emoji&apos;s.
                </p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="registrySlug" className="sr-only">
                  Trouly URL
                </Label>
                <div className="flex items-center">
                  <span className="rounded-l-md border border-r-0 border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-500">
                    trouly.com/
                  </span>
                  <Input
                    id="registrySlug"
                    type="text"
                    value={formData.registrySlug}
                    onChange={handleSlugChange}
                    placeholder="jullie-lijst"
                    className={`flex-1 rounded-l-none border-gray-300 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44] ${slugError ? 'border-[#5E3C44]' : ''}`}
                  />
                  {checkingSlug && (
                    <div className="ml-2 text-xs text-gray-500">Bezig met controleren…</div>
                  )}
                </div>
                {slugError ? (
                  <p className="text-xs text-[#5E3C44] mt-1">{slugError}</p>
                ) : (
                  <p className="text-xs text-gray-500 mt-1">
                    Het aanpassen van jullie URL wijzigt ook de QR-code. Eerder gedeelde of geprinte QR-codes werken daarna niet meer.
                  </p>
                )}
              </div>
            </section>

            <div className="border-b border-gray-200" />

            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-800">
                  <span className="font-bold text-gray-900">Trouwdatum</span>
                </h2>
                <p className="text-sm text-gray-500">
                  Vul jullie trouwdatum in om gasten een vriendelijke herinnering te geven voor jullie grote dag. Je kunt dit altijd aanpassen of verwijderen.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Label htmlFor="weddingDate" className="text-sm font-medium text-gray-700">
                    Trouwdatum
                  </Label>
                  <button
                    type="button"
                    onClick={() => handleToggleStillDeciding(!stillDeciding)}
                    aria-pressed={stillDeciding}
                    className="inline-flex items-center gap-3 rounded-md px-2 py-1 focus:outline-none"
                  >
                    <span className="text-sm text-gray-600">We beslissen later</span>
                    <ToggleSwitch checked={stillDeciding} />
                  </button>
                </div>
                <DatePicker
                  id="weddingDate"
                  value={formData.weddingDate}
                  onChange={handleWeddingDateChange}
                  disabled={stillDeciding}
                  placeholder={stillDeciding ? '' : 'Selecteer datum'}
                />
              </div>
            </section>

            <div className="border-b border-gray-200" />

            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold uppercase tracking-wide text-gray-900">ACCOUNT VERWIJDEREN</h2>
                <p className="text-sm text-gray-500">
                  Verwijder jullie account, persoonlijke gegevens en informatie voorgoed uit Trouly.
                </p>
              </div>

              {showDeleteConfirm ? (
                <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4">
                  <p className="text-sm text-red-700">
                    Deze actie kan niet ongedaan worden gemaakt. Weet je zeker dat je je account voor altijd wilt verwijderen?
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto"
                      onClick={() => setShowDeleteConfirm(false)}
                      disabled={deletingAccount}
                    >
                      Annuleren
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto border border-gray-300 bg-white text-gray-900 hover:bg-gray-100"
                      onClick={handleDeleteAccount}
                      disabled={deletingAccount}
                    >
                      {deletingAccount ? 'Bezig…' : 'Voor altijd verwijderen'}
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto border border-gray-300 bg-white text-gray-900 hover:bg-gray-100"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  Account verwijderen
                </Button>
              )}
            </section>

            <div className="border-b border-gray-200" />
          </div>
        )}

        {activeTab === 'Meldingen' && (
          <section className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-900">Meldingen</h2>
              <p className="text-sm text-gray-500">
                Kies welke e-mails en meldingen jullie willen ontvangen. Je kunt deze instellingen op elk moment aanpassen.
              </p>
            </div>

            <div className="space-y-4">
              <NotificationToggle
                id="general-emails"
                label="Belangrijke updates"
                description="Ontvang meldingen over jullie account en cadeaulijst, zodat je altijd op de hoogte blijft."
                value={notificationSettings.generalEmails}
                onChange={() => handleNotificationToggle('generalEmails', 'Belangrijke updates')}
                disabled={savingNotifications}
              />
              <NotificationToggle
                id="gift-updates"
                label="Cadeau-activiteiten"
                description="Word automatisch geïnformeerd wanneer gasten bijdragen of een bericht achterlaten."
                value={notificationSettings.giftUpdates}
                onChange={() => handleNotificationToggle('giftUpdates', 'Cadeau-activiteiten')}
                disabled={savingNotifications}
              />
              <NotificationToggle
                id="marketing-tips"
                label="Trouly tips & inspiratie"
                description="Krijg af en toe inspiratie, nieuws en tips om jullie lijst nog mooier te maken."
                value={notificationSettings.marketingTips}
                onChange={() => handleNotificationToggle('marketingTips', 'Trouly tips & inspiratie')}
                disabled={savingNotifications}
              />
            </div>
          </section>
        )}

        <div className="mt-10 flex items-center gap-4">
          {activeTab === 'Instellingen' ? (
            <div className="relative">
              <Button
                onClick={handleSave}
                disabled={saving || !hasSettingsChanges}
                className={`rounded-full bg-[#5E3C44] px-6 py-2 text-white hover:bg-[#4A2D35] transition-all duration-150 disabled:bg-gray-200 disabled:text-gray-500 disabled:hover:bg-gray-200 disabled:opacity-100 ${
                  saving ? 'pr-10' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span>{saving ? 'Wijzigingen opslaan…' : 'Wijzigingen opslaan'}</span>
                </span>
              </Button>
              {saving && (
                <span className="absolute inset-y-0 right-3 flex items-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />
                </span>
              )}
            </div>
          ) : (
            <div className="relative">
              <Button
                onClick={handleSaveNotifications}
                disabled={savingNotifications || !hasNotificationChanges}
                className={`rounded-full bg-[#5E3C44] px-6 py-2 text-white hover:bg-[#4A2D35] transition-all duration-150 disabled:bg-gray-200 disabled:text-gray-500 disabled:hover:bg-gray-200 disabled:opacity-100 ${
                  savingNotifications ? 'pr-10' : ''
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span>{savingNotifications ? 'Meldingen opslaan…' : 'Meldingen opslaan'}</span>
                </span>
              </Button>
              {savingNotifications && (
                <span className="absolute inset-y-0 right-3 flex items-center">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      <Toast
        message={toast.message}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}
