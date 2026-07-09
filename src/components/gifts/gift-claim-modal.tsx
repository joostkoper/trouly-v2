'use client';

import { useState } from 'react';
import { createSupabaseClient } from '@/lib/supabase';
import { Gift } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Heart, X } from 'lucide-react';

interface GiftClaimModalProps {
  gift: Gift;
  onClose: () => void;
  onSuccess: () => void;
}

export function GiftClaimModal({ gift, onClose, onSuccess }: GiftClaimModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const supabase = createSupabaseClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Naam en e-mailadres zijn verplicht');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { error: updateError } = await supabase
        .from('gifts')
        .update({
          is_claimed: true,
          claimed_by_name: name.trim(),
          claimed_by_email: email.trim(),
          claimed_at: new Date().toISOString(),
        })
        .eq('id', gift.id);

      if (updateError) throw updateError;

      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Heart className="h-5 w-5 text-[#5E3C44]" />
              <CardTitle>Cadeau reserveren</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <CardDescription>
            Je reserveert: <strong>{gift.title}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Je naam *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Je volledige naam"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Je e-mailadres *</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="je@email.nl"
                required
              />
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
              Door dit cadeau te reserveren laat je het bruidspaar weten dat je dit
              cadeau gaat geven. Het wordt als &apos;gereserveerd&apos; gemarkeerd voor andere gasten.
            </div>

            {error && (
              <div className="text-sm text-[#5E3C44] bg-red-50 p-3 rounded-md">
                {error}
              </div>
            )}

            <div className="flex space-x-3">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? 'Reserveren...' : 'Reserveren'}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                Annuleren
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}