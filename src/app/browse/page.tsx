'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly
import { formatDate } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Heart, Calendar, Gift, Search } from 'lucide-react';
import type { Couple } from '@/types';

export default function BrowsePage() {
  const [couples, setCouples] = useState<Couple[]>([]);
  const [filteredCouples, setFilteredCouples] = useState<Couple[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const supabase = useMemo(() => createSupabaseClient(), []);

  useEffect(() => {
    const fetchCouples = async () => {
      try {
        const { data, error } = await supabase
          .from('registries')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;

        setCouples(data || []);
        setFilteredCouples(data || []);
      } catch (error) {
        console.error('Error fetching couples:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCouples();
  }, [supabase]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredCouples(couples);
    } else {
      const filtered = couples.filter((couple) => {
        const title = couple.title || couple.registry_name || '';
        return (
          title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (couple.partner1_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (couple.partner2_name || '').toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
      setFilteredCouples(filtered);
    }
  }, [searchQuery, couples]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <Heart className="h-12 w-12 text-[#5E3C44] mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              Troulyen Bekijken
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Bekijk de trouwlijsten van verschillende koppels en reserveer hun favoriete cadeaus.
            </p>
          </div>

          {/* Search */}
          <div className="mb-8">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
              <Input
                type="text"
                placeholder="Zoek op namen of lijstnaam..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {filteredCouples.length === 0 ? (
            <div className="text-center py-12">
              <Gift className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              {searchQuery ? (
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    Geen resultaten gevonden
                  </h3>
                  <p className="text-gray-600">
                    Probeer een andere zoekterm of bekijk alle beschikbare lijsten.
                  </p>
                  <Button
                    onClick={() => setSearchQuery('')}
                    className="mt-4"
                    variant="outline"
                  >
                    Wis zoekopdracht
                  </Button>
                </div>
              ) : (
                <div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    Nog geen lijsten beschikbaar
                  </h3>
                  <p className="text-gray-600">
                    Er zijn nog geen publieke trouwlijsten beschikbaar om te bekijken.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCouples.map((couple) => {
                const showWeddingDate = Boolean(
                  couple.wedding_date && !couple.is_wedding_undecided
                );
                const formattedWeddingDate = couple.wedding_date
                  ? formatDate(couple.wedding_date)
                  : '';

                return (
                  <Card key={couple.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader className="text-center pb-4">
                      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Heart className="h-8 w-8 text-[#5E3C44]" />
                      </div>
                      <CardTitle className="text-lg">{couple.title || couple.registry_name}</CardTitle>
                      <CardDescription>
                        {couple.partner1_name} & {couple.partner2_name}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="pt-0 space-y-4">
                      <div
                        className={`flex items-center justify-center space-x-2 text-sm text-gray-600 transition-all duration-200 ease-in-out ${
                          showWeddingDate
                            ? 'opacity-100 translate-y-0 max-h-10'
                            : 'opacity-0 -translate-y-1 max-h-0 pointer-events-none'
                        }`}
                      >
                        {showWeddingDate && (
                          <>
                            <Calendar className="h-4 w-4" />
                            <span>{formattedWeddingDate}</span>
                          </>
                        )}
                      </div>

                      {couple.description && (
                        <p className="text-sm text-gray-600 text-center line-clamp-2">
                          {couple.description}
                        </p>
                      )}

                      <div className="pt-2">
                        <Link href={`/${couple.slug}/cadeaulijst`}>
                          <Button className="w-full bg-[#5E3C44] hover:bg-[#4A2D35] text-white">
                            <Gift className="h-4 w-4 mr-2" />
                            Bekijk lijst
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
