'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createSupabaseClient } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
// Card components not used in this file
import { X, Save, Eye, UploadCloud } from 'lucide-react';
import type { Gift } from '@/types';

const editGiftSchema = z.object({
  title: z.string().min(1, 'Titel is verplicht'),
  description: z.string().optional(),
  price: z.number().optional().or(z.literal(0)),
  // category removed
  priority: z.enum(['low', 'medium', 'high']),
  image_url: z.string().url('Ongeldige URL').optional().or(z.literal('')),
  store_url: z.string().url('Ongeldige URL').optional().or(z.literal('')),
});

type EditGiftFormData = z.infer<typeof editGiftSchema>;

interface EditGiftProps {
  gift: Gift;
  onClose: () => void;
  onSuccess: (updatedGift: Gift) => void;
  onPreview?: (gift: Gift) => void;
}

export function EditGift({ gift, onClose, onSuccess, onPreview }: EditGiftProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewData, setPreviewData] = useState<Gift>(gift);
  const [previewImageError, setPreviewImageError] = useState(false);
  const supabase = useMemo(() => createSupabaseClient(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPreviewImageError(false);
  }, [previewData.image_url]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue
  } = useForm<EditGiftFormData>({
    resolver: zodResolver(editGiftSchema),
    defaultValues: {
      title: gift.title,
      description: gift.description || '',
      price: gift.price || undefined,
      // category removed
      priority: gift.priority,
      image_url: gift.image_url || '',
      store_url: gift.store_url || '',
    }
  });

  // Watch form changes for live preview
  const watchedTitle = watch('title');
  const watchedDescription = watch('description');
  const watchedPrice = watch('price');
  // category removed
  const watchedPriority = watch('priority');
  const watchedImageUrl = watch('image_url');
  const watchedStoreUrl = watch('store_url');

  useEffect(() => {
    setPreviewData({
      ...gift,
      title: watchedTitle || gift.title,
      description: watchedDescription || gift.description || undefined,
      price: watchedPrice || gift.price || undefined,
      // category removed
      priority: watchedPriority || gift.priority,
      image_url: watchedImageUrl || gift.image_url || undefined,
      store_url: watchedStoreUrl || gift.store_url || undefined,
    });
  }, [
    gift,
    watchedTitle,
    watchedDescription,
    watchedPrice,
    watchedPriority,
    watchedImageUrl,
    watchedStoreUrl
  ]);

  const onSubmit = async (data: EditGiftFormData) => {
    setLoading(true);
    setError('');

    try {
      const updateData = {
        title: data.title,
        description: data.description || null,
        price: data.price || null,
        priority: data.priority,
        image_url: data.image_url || null,
        store_url: data.store_url || null,
        updated_at: new Date().toISOString(),
      };

      const { data: updatedGift, error: updateError } = await supabase
        .from('gifts')
        .update(updateData)
        .eq('id', gift.id)
        .select()
        .single();

      if (updateError) throw updateError;

      onSuccess(updatedGift);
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">

          {/* Form Section */}
          <div className="p-6 border-r border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Cadeau bewerken</h2>
                <p className="text-gray-600">Wijzig de details van dit cadeau</p>
              </div>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="h-5 w-5" />
              </Button>
            </div>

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
                      fd.append('coupleId', gift.registry_id);
                      fd.append('giftId', gift.id);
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
                <Button type="submit" disabled={loading} className="flex-1">
                  <Save className="h-4 w-4 mr-2" />
                  {loading ? 'Opslaan...' : 'Opslaan'}
                </Button>
                {onPreview && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onPreview(previewData)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Preview
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={onClose}>
                  Annuleren
                </Button>
              </div>
            </form>
          </div>

          {/* Live Preview Section */}
          <div className="p-6 bg-gray-50">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Live Preview</h3>

            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              {previewData.image_url && !previewImageError ? (
                <div className="aspect-video w-full overflow-hidden relative">
                  <Image
                    src={previewData.image_url}
                    alt={previewData.title}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 70vw"
                    onError={() => setPreviewImageError(true)}
                  />
                </div>
              ) : (
                <div className="aspect-video w-full overflow-hidden bg-gray-100 flex items-center justify-center">
                  <span className="text-xs text-gray-500">Geen afbeelding</span>
                </div>
              )}

              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-lg font-semibold text-gray-900 line-clamp-2">
                    {previewData.title || 'Titel...'}
                  </h4>
                  <div className="flex flex-col items-end ml-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      previewData.priority === 'high'
                        ? 'bg-red-100 text-red-800'
                        : previewData.priority === 'medium'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {previewData.priority === 'high' ? 'Hoog' :
                       previewData.priority === 'medium' ? 'Medium' : 'Laag'}
                    </span>
                    {previewData.price && (
                      <span className="text-lg font-semibold text-green-600 mt-1">
                        €{previewData.price}
                      </span>
                    )}
                  </div>
                </div>

                {previewData.description && (
                  <p className="text-sm text-gray-600 mb-3 line-clamp-3">
                    {previewData.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {previewData.store_url && (
                    <Button variant="outline" size="sm" disabled>
                      Bekijk in winkel
                    </Button>
                  )}
                  <Button size="sm" disabled className="bg-[#5E3C44] text-white">
                    Reserveren
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
