'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { UploadCloud } from 'lucide-react';
import { useRef } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Gift as GiftIcon } from 'lucide-react';
import type { Gift } from '@/types';

const giftSchema = z.object({
  title: z.string().min(1, 'Titel is verplicht'),
  description: z.string().optional(),
  price: z.number().optional(),
  // category removed
  priority: z.enum(['low', 'medium', 'high']),
  image_url: z.string().url('Ongeldige URL').optional().or(z.literal('')),
  store_url: z.string().url('Ongeldige URL').optional().or(z.literal('')),
});

type GiftFormData = z.infer<typeof giftSchema>;

interface GiftFormProps {
  coupleId: string;
  gift?: Gift | null;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function GiftForm({ coupleId, gift, onSuccess, onCancel }: GiftFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const supabase = createSupabaseClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { register, handleSubmit, formState: { errors }, setValue } = useForm<GiftFormData>({
    resolver: zodResolver(giftSchema),
    defaultValues: gift ? {
      title: gift.title,
      description: gift.description || '',
      price: gift.price || undefined,
      // category removed
      priority: gift.priority,
      image_url: gift.image_url || '',
      store_url: gift.store_url || '',
    } : {
      priority: 'medium',
    }
  });

  const onSubmit = async (data: GiftFormData) => {
    setLoading(true);
    setError('');

    try {
      const giftData = {
        registry_id: coupleId,
        title: data.title,
        description: data.description || null,
        price: data.price || null,
        priority: data.priority,
        image_url: data.image_url || null,
        store_url: data.store_url || null,
        sort_index: Math.floor(Date.now() / 1000),
      };

      if (gift) {
        const { error: updateError } = await supabase
          .from('gifts')
          .update(giftData)
          .eq('id', gift.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('gifts')
          .insert(giftData);
        if (insertError) throw insertError;
      }

      onSuccess?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
    } finally {
      setLoading(false);
    }
  };

  const priorityOptions = [
    { value: 'low', label: 'Laag - leuk om te hebben' },
    { value: 'medium', label: 'Medium - zou fijn zijn' },
    { value: 'high', label: 'Hoog - heel graag willen' },
  ];

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center space-x-2">
          <GiftIcon className="h-5 w-5 text-blue-500" />
          <CardTitle>{gift ? 'Cadeau bewerken' : 'Nieuw cadeau toevoegen'}</CardTitle>
        </div>
        <CardDescription>
          Voeg een nieuw cadeau toe aan jullie Trouly
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">Titel *</label>
            <Input
              {...register('title')}
              placeholder="Wat is het cadeau?"
              className={errors.title ? 'border-[#5E3C44]' : ''}
            />
            {errors.title && (
              <p className="text-sm text-[#5E3C44]">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Beschrijving</label>
            <textarea
              {...register('description')}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="Vertel meer over dit cadeau..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Prioriteit *</label>
              <select
                {...register('priority')}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {priorityOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.priority && (
                <p className="text-sm text-[#5E3C44]">{errors.priority.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Geschatte prijs (€)</label>
            <Input
              {...register('price', { valueAsNumber: true })}
              type="number"
              step="0.01"
              placeholder="25.00"
              className="max-w-xs"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Afbeelding</label>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <Input
                {...register('image_url')}
                type="url"
                placeholder="https://example.com/image.jpg"
                className="sm:flex-1"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!['image/jpeg','image/jpg','image/png','image/webp','image/avif'].includes(file.type)) {
                    setError('Alleen JPG, PNG, WebP of AVIF toegestaan');
                    return;
                  }
                  if (file.size > 10 * 1024 * 1024) {
                    setError('Bestand te groot (max 10MB)');
                    return;
                  }
                  setError('');
                  const fd = new FormData();
                  fd.append('file', file);
                  fd.append('coupleId', coupleId);
                  try {
                    const res = await fetch('/api/upload-gift-image', { method: 'POST', body: fd });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json?.error || 'Uploaden mislukt');
                    setValue('image_url', json.publicUrl, { shouldValidate: true, shouldDirty: true });
                  } catch (er: unknown) {
                    const msg = er instanceof Error ? er.message : 'Uploaden mislukt';
                    setError(msg);
                  } finally {
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="whitespace-nowrap"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud className="h-4 w-4 mr-2" /> Upload foto
              </Button>
            </div>
            <p className="text-[11px] text-gray-500">Max 10MB • JPG, PNG, WebP of AVIF</p>
            {errors.image_url && (
              <p className="text-sm text-[#5E3C44]">{errors.image_url.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Winkel link</label>
            <Input
              {...register('store_url')}
              type="url"
              placeholder="https://example.com/product"
            />
            {errors.store_url && (
              <p className="text-sm text-[#5E3C44]">{errors.store_url.message}</p>
            )}
          </div>

          {error && (
            <div className="text-sm text-[#5E3C44] bg-red-50 p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="flex space-x-3 pt-4">
            <Button type="submit" disabled={loading}>
              {loading ? 'Opslaan...' : gift ? 'Bijwerken' : 'Toevoegen'}
            </Button>
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Annuleren
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
