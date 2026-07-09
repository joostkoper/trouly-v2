'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Search, Loader2, ChevronRight, ChevronLeft, UploadCloud } from 'lucide-react';
import { fetchCombinedImages, type ImageResult } from '@/lib/images';
import { createSupabaseClient } from '@/lib/supabase';
// Using canonical table name directly

interface BackdropSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  coupleId: string; // ignored when skipPersistence=true
  onImageSelected?: (imageUrl: string) => void;
  skipPersistence?: boolean; // if true, do not update DB; just return selected URL
  hideUpload?: boolean; // hide the upload button/flow
  uploadEndpoint?: string; // optional custom endpoint for uploads
  title?: string; // header title override
  subtitle?: string; // header subtitle override
  searchPlaceholder?: string; // search input placeholder override
  loadingLabel?: string; // loading caption override
}

const POPULAR_CATEGORIES = [
  'Wedding', 'Engagement', 'Couple', 'Romantic', 'Love', 'Bouquet', 'Florals', 'Ceremony', 'Reception', 'Honeymoon',
  'Beach', 'Ocean', 'Tropical', 'Island', 'Sunset', 'Mountain', 'Forest', 'Garden', 'Vineyard', 'Chateau',
  'City', 'Urban', 'Vintage', 'Boho', 'Minimal', 'Classic', 'Luxury', 'Travel', 'Adventure', 'Paradise'
];

export function BackdropSelectorModal({
  isOpen,
  onClose,
  coupleId,
  onImageSelected,
  skipPersistence = false,
  hideUpload = false,
  uploadEndpoint,
  title,
  subtitle,
  searchPlaceholder,
  loadingLabel,
}: BackdropSelectorModalProps) {
  const [images, setImages] = useState<ImageResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('wedding');
  const [selecting, setSelecting] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('Wedding');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [uploading, setUploading] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [catPage, setCatPage] = useState(0);
  const [catsPerPage, setCatsPerPage] = useState(10);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadedKeysRef = useRef<Set<string>>(new Set());
  const loadedPagesRef = useRef<Set<string>>(new Set());

  const supabase = createSupabaseClient();

  // Load initial images when modal opens
  useEffect(() => {
    if (isOpen) {
      // Reset state on open
      setImages([]);
      setPage(1);
      setHasMore(true);
      loadImages('wedding', 1, false);
      loadedKeysRef.current = new Set();
      loadedPagesRef.current = new Set();
    }
  }, [isOpen]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    // Cleanup function to restore scrolling when component unmounts
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const loadImages = async (query: string, pageNum: number = 1, append: boolean = false) => {
    setLoading(true);
    setInitialLoading(!append && pageNum === 1);
    setLoadingMore(append);
    setError('');

    try {
      const pageKey = `${query}::${pageNum}`;
      if (loadedPagesRef.current.has(pageKey)) {
        // Already loaded this page; avoid duplicate fetch/append
        return;
      }
      loadedPagesRef.current.add(pageKey);

      const fetchedImages = await fetchCombinedImages(query, pageNum);
      // Global dedup across the session
      const unique = fetchedImages.filter((img) => {
        const k = `${img.source}-${img.id}`;
        if (loadedKeysRef.current.has(k)) return false;
        loadedKeysRef.current.add(k);
        return true;
      });

      if (append) {
        setImages(prev => [...prev, ...unique]);
        setHasMore(unique.length > 0);
      } else {
        setImages(unique);
        setHasMore(unique.length > 0);
        // Prefetch next page in background for smoother endless feel
        const nextPage = pageNum + 1;
        const nextKey = `${query}::${nextPage}`;
        if (!loadedPagesRef.current.has(nextKey)) {
          try {
            loadedPagesRef.current.add(nextKey);
            const bg = await fetchCombinedImages(query, nextPage);
            const bgUnique = bg.filter((img) => {
              const k = `${img.source}-${img.id}`;
              if (loadedKeysRef.current.has(k)) return false;
              loadedKeysRef.current.add(k);
              return true;
            });
            if (bgUnique.length) {
              setImages(prev => [...prev, ...bgUnique]);
            }
          } catch {}
        }
      }
    } catch (err) {
      setError('Failed to load images. Please try again.');
      console.error('Error loading images:', err);
    } finally {
      setLoading(false);
      setInitialLoading(false);
      setLoadingMore(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setImages([]);
      setPage(1);
      setHasMore(true);
      loadImages(searchQuery.trim(), 1, false);
      setActiveCategory(''); // Clear active category when searching
    }
  };

  const handleCategoryClick = (category: string) => {
    setActiveCategory(category);
    setSearchQuery(category.toLowerCase());
    setImages([]);
    setPage(1);
    setHasMore(true);
    loadImages(category.toLowerCase(), 1, false);
    loadedKeysRef.current = new Set();
    loadedPagesRef.current = new Set();
  };

  const handleImageSelect = async (image: ImageResult) => {
    if (selecting) return; // Prevent multiple selections

    setSelecting(image.id);

    try {
      if (skipPersistence) {
        onImageSelected?.(image.full);
        onClose();
      } else {
        // Update the couple's cover image in Supabase
        const { error } = await supabase
          .from('registries')
          .update({ cover_image_url: image.full })
          .eq('id', coupleId);

        if (error) {
          throw error;
        }

        // Notify parent component of the selection
        onImageSelected?.(image.full);

        // Close the modal
        onClose();
      }
    } catch (err) {
      console.error('Error updating cover image:', err);
      setError('Failed to update cover image. Please try again.');
    } finally {
      setSelecting(null);
    }
  };

  // Infinite scroll observer
  useEffect(() => {
    if (!isOpen) return;
    const rootEl = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!rootEl || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && !loadingMore && hasMore) {
          const nextPage = page + 1;
          setPage(nextPage);
          loadImages(searchQuery.trim() || 'wedding', nextPage, true);
        }
      },
      { root: rootEl, rootMargin: '1000px', threshold: 0.01 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isOpen, page, loadingMore, hasMore, searchQuery]);

  // Fallback scroll event to trigger loading when near bottom (in case observer misses)
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      if (loadingMore || !hasMore) return;
      const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 800;
      if (nearBottom) {
        const nextPage = page + 1;
        setPage(nextPage);
        loadImages(searchQuery.trim() || 'wedding', nextPage, true);
      }
    };
    el.addEventListener('scroll', onScroll);
    return () => el.removeEventListener('scroll', onScroll);
  }, [isOpen, page, loadingMore, hasMore, searchQuery]);

  // Responsive categories per page
  useEffect(() => {
    const compute = () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      let n = 10;
      if (w < 380) n = 5; else if (w < 480) n = 6; else if (w < 640) n = 7; else if (w < 768) n = 8; else if (w < 1024) n = 9; else n = 10;
      setCatsPerPage(n);
      setCatPage(0);
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, []);

  const maxCatPage = Math.max(0, Math.ceil(POPULAR_CATEGORIES.length / catsPerPage) - 1);
  const visibleCategories = POPULAR_CATEGORIES.slice(catPage * catsPerPage, (catPage + 1) * catsPerPage);
  const handleCatRight = () => setCatPage((p) => Math.min(maxCatPage, p + 1));
  const handleCatLeft = () => setCatPage((p) => Math.max(0, p - 1));

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const onUploadClick = () => {};

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-6"
      onClick={handleBackdropClick}
    >
      <div ref={scrollRef} className="bg-white rounded-2xl shadow-2xl w-[96%] max-w-6xl h-[95vh] max-h-screen overflow-y-auto border border-gray-100">

        {/* Header with Title */}
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-[#5E3C44]/10 via-[#E8D7DA]/30 to-transparent" />
          <div className="flex items-center justify-between p-6 border-b border-gray-200 relative">
            <div>
              <h2 className="text-xl md:text-2xl font-semibold text-gray-900">{title || 'Omslagfoto'}</h2>
              <p className="text-sm text-gray-600 mt-1">{subtitle || 'Kies of upload een prachtige omslagfoto voor jullie pagina.'}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              aria-label="Sluiten"
              title="Sluiten"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Sticky Search + Upload Row */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-gray-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <form onSubmit={handleSearch} className="flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder || "Zoek naar omslagfoto's..."}
                className="w-full rounded-full border border-gray-300 bg-white px-4 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
              />
            </form>
            {!hideUpload && (
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              // Client guard
              if (!['image/jpeg','image/jpg','image/png','image/webp','image/avif'].includes(file.type)) {
                setError('Alleen JPG, PNG of WebP toegestaan');
                return;
              }
              if (file.size > 10 * 1024 * 1024) {
                setError('Bestand te groot (max 10MB)');
                return;
              }
              setError('');
              setUploading(true);
              try {
                const fd = new FormData();
                fd.append('file', file);
                fd.append('coupleId', coupleId);
                const endpoint = uploadEndpoint || (skipPersistence ? '/api/upload-image' : '/api/upload-cover');
                const res = await fetch(endpoint, { method: 'POST', body: fd });
                const json = await res.json();
                if (!res.ok) throw new Error(json?.error || 'Uploaden mislukt');
                onImageSelected?.(json.publicUrl);
                onClose();
              } catch (er: unknown) {
                console.error('Upload error:', er);
                const message = er instanceof Error ? er.message : 'Uploaden mislukt. Probeer het opnieuw.';
                setError(message);
              } finally {
                setUploading(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }
            }} />)}
            {!hideUpload && (
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="px-4 py-2 ml-2 rounded-full border border-gray-300 bg-white hover:bg-gray-50 transition-colors whitespace-nowrap text-sm inline-flex items-center gap-2 disabled:opacity-60"
                title="Upload foto"
                aria-label="Upload foto"
              >
                <UploadCloud className="h-4 w-4" />
                {uploading ? 'Uploaden…' : 'Upload foto'}
              </button>
            )}
          </div>
          <div className="mt-2 text-[11px] text-gray-500">Max 10MB • JPG, PNG, WebP of AVIF</div>
        </div>

        {/* Popular Categories */}
        <div className="px-6 py-3 border-b border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-gray-800">Populaire categorieën</h3>
            <div className="flex items-center gap-2">
              {catPage > 0 && (
                <button onClick={handleCatLeft} className="p-1.5 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50" title="Vorige set">
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              {catPage < maxCatPage && (
                <button onClick={handleCatRight} className="p-1.5 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50" title="Volgende set">
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-nowrap overflow-hidden">
            {visibleCategories.map((category) => (
              <button
                key={category}
                onClick={() => handleCategoryClick(category)}
                className={`px-4 py-1.5 rounded-full border text-xs md:text-sm transition-colors cursor-pointer ${
                  activeCategory === category
                    ? 'bg-black text-white border-black'
                    : 'border-gray-300 hover:bg-gray-100'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Loading State */}
        {initialLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
            <span className="ml-2 text-gray-600">{loadingLabel || "Omslagfoto's laden…"}</span>
          </div>
        )}

        {/* Image Grid */}
        {images.length > 0 && (
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {images.map((image) => (
                <div key={`${image.source}-${image.id}`} className="group ani-fade-in">
                  <div
                    className="relative cursor-pointer overflow-hidden rounded-lg"
                    onClick={() => handleImageSelect(image)}
                  >
                    <img
                      src={image.url}
                      alt={image.alt}
                      className="w-full h-60 object-cover hover:opacity-80 transition-opacity duration-200"
                      loading="lazy"
                    />

                    {/* Selection Loading Overlay */}
                    {selecting === image.id && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-white" />
                      </div>
                    )}

                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200 flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <div className="bg-white text-gray-900 px-4 py-2 rounded-full font-medium shadow-lg">
                          Select
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Photographer Credit */}
                  <p className="mt-2 text-xs text-gray-500">
                    Photo by {image.photographer}
                  </p>
                </div>
              ))}
              {/* Loading more indicator */}
              {loadingMore && (
                <div className="col-span-full flex items-center justify-center py-6 text-gray-500">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" /> Meer laden…
                </div>
              )}
              {/* Infinite scroll sentinel */}
              <div ref={sentinelRef} className="h-6 col-span-full" />
            </div>
          </div>
        )}

        {/* No Results */}
        {!loading && images.length === 0 && !error && (
          <div className="text-center py-16 text-gray-500">
            <p className="text-lg">No backdrops found</p>
            <p className="text-sm mt-1">Try searching for something different</p>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-gray-200">
          <p className="text-xs text-gray-400 text-center py-4">
            Images provided by Pexels and Unsplash
          </p>
        </div>

      </div>
    </div>
  );
}
