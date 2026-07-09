'use client';

import { Couple } from '@/types';
import Image from 'next/image';
import { formatDate } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, Heart, Users } from 'lucide-react';

interface CoupleProfileProps {
  couple: Couple;
  isOwner?: boolean;
}

export function CoupleProfile({ couple, isOwner = false }: CoupleProfileProps) {
  const showWeddingDate = Boolean(couple.wedding_date && !couple.is_wedding_undecided);
  const formattedWeddingDate = couple.wedding_date ? formatDate(couple.wedding_date) : '';

  return (
    <Card className="w-full">
      <CardHeader className="text-center pb-4">
        <div className="flex justify-center mb-4">
          {couple.photo_url ? (
            <div className="relative w-24 h-24">
              <Image
                src={couple.photo_url}
                alt={`${couple.partner1_name} & ${couple.partner2_name}`}
                fill
                className="rounded-full object-cover"
                sizes="96px"
              />
            </div>
          ) : (
            <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center">
              <Heart className="h-8 w-8 text-[#5E3C44]" />
            </div>
          )}
        </div>
        <CardTitle className="text-2xl text-gray-900">
          {couple.title || couple.registry_name}
        </CardTitle>
        <CardDescription className="text-lg text-gray-600">
          {couple.partner1_name} & {couple.partner2_name}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div
          className={`flex items-center justify-center space-x-2 text-gray-600 transition-all duration-200 ease-in-out ${
            showWeddingDate ? 'opacity-100 translate-y-0 max-h-10' : 'opacity-0 -translate-y-1 max-h-0 pointer-events-none'
          }`}
        >
          {formattedWeddingDate && (
            <>
              <Calendar className="h-4 w-4" />
              <span>{formattedWeddingDate}</span>
            </>
          )}
        </div>

        {couple.description && (
          <div className="text-center">
            <p className="text-gray-700 leading-relaxed max-w-2xl mx-auto">
              {couple.description}
            </p>
          </div>
        )}

        <div className="flex items-center justify-center space-x-4 pt-4">
          <div className="flex items-center space-x-1 text-sm text-gray-500">
            <Users className="h-4 w-4" />
            <span>Gemaakt op {formatDate(couple.created_at)}</span>
          </div>
        </div>

        {isOwner && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
            <h4 className="font-medium text-blue-900 mb-2">Voor jullie gasten:</h4>
            <p className="text-sm text-blue-700">
              Deel deze link met jullie gasten: <br />
              <code className="bg-white px-2 py-1 rounded text-xs">
                {typeof window !== 'undefined' && couple.slug && `${window.location.origin}/${couple.slug}/cadeaulijst`}
              </code>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
