'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { formatDate, formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { X, Heart, ExternalLink, CheckCircle } from 'lucide-react';
import type { Gift } from '@/types';

interface GiftPreviewProps {
  gift: Gift;
  onClose: () => void;
  onClaim?: (gift: Gift, claimerInfo: { name: string; email: string }) => void;
  showClaimForm?: boolean;
}

export function GiftPreview({ gift, onClose, onClaim, showClaimForm = false }: GiftPreviewProps) {
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimerName, setClaimerName] = useState('');
  const [claimerEmail, setClaimerEmail] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [imageSrc, setImageSrc] = useState(gift.image_url ?? null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageSrc(gift.image_url ?? null);
    setImageError(false);
  }, [gift.image_url]);

  const priorityColors = {
    low: 'bg-gray-100 text-gray-800',
    medium: 'bg-blue-100 text-blue-800',
    high: 'bg-red-100 text-red-800'
  };

  const priorityLabels = {
    low: 'Lage prioriteit',
    medium: 'Gemiddelde prioriteit',
    high: 'Hoge prioriteit'
  };

  const handleClaim = async () => {
    if (!claimerName.trim() || !claimerEmail.trim()) return;

    setClaiming(true);
    try {
      await onClaim?.(gift, {
        name: claimerName.trim(),
        email: claimerEmail.trim()
      });
      setShowClaimModal(false);
    } catch (error) {
      console.error('Error claiming gift:', error);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="relative">
          {imageSrc && !imageError ? (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-t-lg">
              <Image
                src={imageSrc}
                alt={gift.title}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 70vw"
                onError={() => {
                  if (imageSrc) {
                    setImageSrc(null);
                    setImageError(true);
                  }
                }}
              />
            </div>
          ) : (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-t-lg bg-gray-100 flex items-center justify-center">
              <span className="text-xs text-gray-500">Geen afbeelding</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="absolute top-4 right-4 bg-white/90 hover:bg-white shadow-sm"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-6">
          {/* Title and Priority */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{gift.title}</h1>
              <Badge className={priorityColors[gift.priority]}>
                {priorityLabels[gift.priority]}
              </Badge>
            </div>
            {gift.price && (
              <div className="text-right ml-4">
                <div className="text-2xl font-bold text-green-600">
                  {formatPrice(gift.price)}
                </div>
                <div className="text-sm text-gray-500">Geschatte prijs</div>
              </div>
            )}
          </div>

          {/* Description */}
          {gift.description && (
            <div className="mb-6">
              <p className="text-gray-700 leading-relaxed">{gift.description}</p>
            </div>
          )}

          {/* Status */}
          <div className="mb-6">
            {gift.is_claimed ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-green-900">Dit cadeau is gereserveerd</h3>
                    <p className="text-sm text-green-700">
                      Gereserveerd door {gift.claimed_by_name}
                      {gift.claimed_at && (
                        <span className="block">
                          op {formatDate(gift.claimed_at)}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <Heart className="h-5 w-5 text-blue-600 flex-shrink-0" />
                  <div>
                    <h3 className="font-medium text-blue-900">Dit cadeau is nog beschikbaar!</h3>
                    <p className="text-sm text-blue-700">
                      Reserveer dit cadeau om het bruidspaar te laten weten dat jij dit gaat geven.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            {gift.store_url && (
              <Button
                variant="outline"
                onClick={() => window.open(gift.store_url!, '_blank')}
                className="flex-1"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Bekijk in winkel
              </Button>
            )}

            {!gift.is_claimed && showClaimForm && (
              <Button
                onClick={() => setShowClaimModal(true)}
                className="flex-1 bg-[#5E3C44] hover:bg-[#4A2D35] text-white"
              >
                <Heart className="h-4 w-4 mr-2" />
                Cadeau reserveren
              </Button>
            )}
          </div>

          {/* Additional Info */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="text-sm text-gray-500">
              <p className="mb-2">
                💡 <strong>Tips voor gasten:</strong> Door een cadeau te reserveren voorkom je dat
                meerdere mensen hetzelfde geven. Het bruidspaar wordt op de hoogte gebracht van
                jouw reservering.
              </p>
            </div>
          </div>
        </div>

        {/* Claim Modal */}
        {showClaimModal && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Heart className="h-5 w-5 text-[#5E3C44]" />
                  <span>Cadeau reserveren</span>
                </CardTitle>
                <CardDescription>
                  Je reserveert: <strong>{gift.title}</strong>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Je naam *</label>
                    <Input
                      value={claimerName}
                      onChange={(e) => setClaimerName(e.target.value)}
                      placeholder="Je volledige naam"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Je e-mailadres *</label>
                    <Input
                      type="email"
                      value={claimerEmail}
                      onChange={(e) => setClaimerEmail(e.target.value)}
                      placeholder="je@email.nl"
                      required
                    />
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                    Door dit cadeau te reserveren laat je het bruidspaar weten dat je dit
                    cadeau gaat geven. Het wordt als &apos;gereserveerd&apos; gemarkeerd voor andere gasten.
                  </div>

                  <div className="flex space-x-3">
                    <Button
                      onClick={handleClaim}
                      disabled={claiming || !claimerName.trim() || !claimerEmail.trim()}
                      className="flex-1"
                    >
                      {claiming ? 'Reserveren...' : 'Reserveren'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowClaimModal(false)}
                    >
                      Annuleren
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
