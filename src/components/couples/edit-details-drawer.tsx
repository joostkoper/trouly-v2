'use client';

import { useEffect, useState } from 'react';

import { Couple } from '@/types';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SidePanel } from '@/components/ui/side-panel';
import { Toast } from '@/components/ui/toast';
import { useToast } from '@/hooks/useToast';
import { DatePicker } from '@/components/ui/date-picker';

type EditDetailsPayload = Partial<Couple> & { __storedWeddingDate?: string | null };

interface EditDetailsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  couple: Couple;
  onSave: (updatedData: EditDetailsPayload) => Promise<void>;
}

export function EditDetailsDrawer({
  isOpen,
  onClose,
  couple,
  onSave,
}: EditDetailsDrawerProps) {
  const supabase = createSupabaseClient();
  const [formData, setFormData] = useState({
    partner1_name: couple.partner1_name || '',
    partner2_name: couple.partner2_name || '',
    wedding_date: couple.wedding_date || '',
    greeting: couple.greeting || '',
  });
  const [saving, setSaving] = useState(false);
  const [isUndecided, setIsUndecided] = useState(Boolean(couple.is_wedding_undecided));
  const [storedWeddingDate, setStoredWeddingDate] = useState(couple.wedding_date || '');
  const { toast, showToast, hideToast } = useToast();

  // Initialize form when the drawer opens or when the active registry changes (by id).
  // Do NOT depend on updated_at to avoid wiping unsaved edits when other fields update (e.g., toggling date).
  useEffect(() => {
    if (!isOpen) return;
    const nextIsUndecided = Boolean(couple.is_wedding_undecided);
    const nextStoredDate = couple.wedding_date || '';

    setIsUndecided(nextIsUndecided);
    setStoredWeddingDate(nextStoredDate);
    setFormData({
      partner1_name: couple.partner1_name || '',
      partner2_name: couple.partner2_name || '',
      wedding_date: nextIsUndecided ? '' : nextStoredDate,
      greeting: couple.greeting || '',
    });
  }, [isOpen, couple.id, couple.partner1_name, couple.partner2_name, couple.wedding_date, couple.greeting, couple.is_wedding_undecided]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaving(true);
    try {
      await onSave({
        partner1_name: formData.partner1_name,
        partner2_name: formData.partner2_name,
        wedding_date: storedWeddingDate || null,
        is_wedding_undecided: isUndecided,
        greeting: formData.greeting,
        __storedWeddingDate: storedWeddingDate || null,
      });
      onClose();
    } catch (error) {
      console.error('Error saving details:', error);
      showToast('Er is een fout opgetreden bij het opslaan.');
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    if (field === 'wedding_date') {
      setStoredWeddingDate(value);
    }
  };

  const handleToggleUndecided = async () => {
    const next = !isUndecided;
    setIsUndecided(next);
    if (next) {
      const nextStored = formData.wedding_date || storedWeddingDate;
      setStoredWeddingDate(nextStored);
      setFormData((form) => ({ ...form, wedding_date: '' }));
      try {
        await supabase
          .from('registries')
          .update({ is_wedding_undecided: true, wedding_date: nextStored || null })
          .eq('id', couple.id);
      } catch {
        // ignore; panel save will still persist
      }
    } else {
      setFormData((form) => ({ ...form, wedding_date: storedWeddingDate }));
      try {
        await supabase
          .from('registries')
          .update({ is_wedding_undecided: false, wedding_date: storedWeddingDate || null })
          .eq('id', couple.id);
      } catch {
        // ignore
      }
    }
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

  return (
    <SidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Over ons"
      description="Werk jullie Trouly-profiel bij"
      footer={(
        <Button
          type="submit"
          form="edit-details-form"
          disabled={saving}
          className="w-full rounded-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white py-3 font-medium"
        >
          {saving ? 'Opslaan…' : 'Opslaan'}
        </Button>
      )}
    >
      <>
        <form id="edit-details-form" onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="partner1_name" className="text-sm font-medium text-gray-700">
              Voornaam
            </Label>
            <Input
              id="partner1_name"
              type="text"
              value={formData.partner1_name}
              onChange={(event) => handleInputChange('partner1_name', event.target.value)}
              className="w-full"
              placeholder="Vul je voornaam in"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="partner2_name" className="text-sm font-medium text-gray-700">
              Voornaam partner
            </Label>
            <Input
              id="partner2_name"
              type="text"
              value={formData.partner2_name}
              onChange={(event) => handleInputChange('partner2_name', event.target.value)}
              className="w-full"
              placeholder="Vul de voornaam van je partner in"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label
                htmlFor="wedding_date"
                className={`text-sm font-medium ${isUndecided ? 'text-gray-400' : 'text-gray-700'}`}
              >
                Trouwdatum
              </Label>
              <button
                type="button"
                onClick={handleToggleUndecided}
                aria-pressed={isUndecided}
                className="inline-flex items-center gap-3 rounded-md px-2 py-1 focus:outline-none"
              >
                <span className="text-sm text-gray-600">We beslissen later</span>
                <ToggleSwitch checked={isUndecided} />
              </button>
            </div>
            <DatePicker
              id="wedding_date"
              value={formData.wedding_date}
              onChange={(value) => handleInputChange('wedding_date', value)}
              disabled={isUndecided}
              placeholder={isUndecided ? '' : 'Selecteer datum'}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="greeting" className="text-sm font-medium text-gray-700">
                Persoonlijk bericht
              </Label>
              <span className="text-xs text-gray-500">{`${formData.greeting.length}/400 tekens gebruikt`}</span>
            </div>
            <Textarea
              id="greeting"
              value={formData.greeting}
              onChange={(event) => handleInputChange('greeting', event.target.value.slice(0, 400))}
              className="w-full min-h-[160px] resize-none"
              maxLength={400}
              placeholder="Schrijf een persoonlijk bericht voor jullie gasten..."
            />
          </div>
        </form>
        <Toast
          message={toast.message}
          isVisible={toast.isVisible}
          onClose={hideToast}
        />
      </>
    </SidePanel>
  );
}
