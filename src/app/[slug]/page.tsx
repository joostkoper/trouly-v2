'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { WebsiteRenderer } from '@/components/wedding/WebsiteRenderer';
import { WebsitePreviewBanner } from '@/components/wedding/website-preview-banner';
import { PrivateWebsiteNotice } from '@/components/wedding/private-website-notice';
import { ExitPreviewButton } from '@/components/layout/exit-preview-button';
import type { WeddingSite, WeddingSiteSection, WeddingSiteTheme } from '@/types/wedding-site';

type WebsiteBundle = {
  site: WeddingSite;
  theme: WeddingSiteTheme | null;
  sections: WeddingSiteSection[];
  registry: {
    id: string;
    slug?: string | null;
    partner1_name?: string | null;
    partner2_name?: string | null;
    wedding_date?: string | null;
    cover_image_url?: string | null;
  } | null;
  preview?: boolean;
};

type PrivateResponse = {
  status: 'private';
  requiresPassword: boolean;
  siteId?: string | null;
};

export default function WeddingSitePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const previewParam = searchParams?.get('preview') === 'true';

  const [bundle, setBundle] = useState<WebsiteBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [verifyingPassword, setVerifyingPassword] = useState(false);

  useEffect(() => {
    if (!slug) return;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      setBundle(null);
      setRequiresPassword(false);
      setPasswordError('');
      try {
        const url = `/api/wedding-sites/public/${slug}${previewParam ? '?preview=true' : ''}`;
        const res = await fetch(url, { method: 'GET' });
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        const data = (await res.json()) as WebsiteBundle | PrivateResponse;
        if ('status' in data && data.status === 'private') {
          setRequiresPassword(Boolean(data.requiresPassword));
          return;
        }
        setBundle(data as WebsiteBundle);
      } catch (error) {
        console.warn('Error loading wedding website', error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [previewParam, slug]);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!passwordInput.trim()) {
      setPasswordError('Voer jullie wachtwoord in.');
      return;
    }

    setVerifyingPassword(true);
    setPasswordError('');

    try {
      const res = await fetch(`/api/wedding-sites/public/${slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput.trim() }),
      });
      if (!res.ok) {
        if (res.status === 401) {
          setPasswordError('Onjuist wachtwoord. Probeer het opnieuw.');
        } else {
          setPasswordError('Er ging iets mis. Probeer het opnieuw.');
        }
        return;
      }
      const data = (await res.json()) as WebsiteBundle;
      setBundle(data);
      setRequiresPassword(false);
      setPasswordInput('');
    } catch (error) {
      console.warn('Error verifying website password', error);
      setPasswordError('Er ging iets mis. Probeer het opnieuw.');
    } finally {
      setVerifyingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (notFound) {
    return <PrivateWebsiteNotice />;
  }

  if (requiresPassword && !bundle) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-100 via-white to-white flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white/90 p-8 shadow-xl backdrop-blur">
          <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#5E3C44]/10 text-[#5E3C44]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 text-center">Deze website is privé.</h1>
          <p className="mt-2 text-center text-sm text-gray-600">Vraag het wachtwoord om de website te bekijken.</p>

          <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="website-password" className="text-sm font-medium text-gray-700">
                Wachtwoord
              </label>
              <input
                id="website-password"
                type="password"
                value={passwordInput}
                onChange={(event) => setPasswordInput(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-[#5E3C44] focus:ring-[#5E3C44]"
                placeholder="Wachtwoord"
                autoComplete="off"
              />
              {passwordError && (
                <p className="mt-2 text-sm text-red-500">{passwordError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyingPassword}
              className="w-full rounded-full bg-[#5E3C44] text-white hover:bg-[#4A2D35] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {verifyingPassword ? 'Controleren…' : 'Ontgrendel website'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!bundle) {
    return <PrivateWebsiteNotice />;
  }

  return (
    <>
      {bundle.preview ? (
        <WebsitePreviewBanner
          site={bundle.site}
          onSiteUpdated={(next) => setBundle((prev) => (prev ? { ...prev, site: next } : prev))}
        />
      ) : null}
      <WebsiteRenderer
        site={bundle.site}
        theme={bundle.theme}
        sections={bundle.sections}
        registry={bundle.registry}
      />
      {bundle.preview ? <ExitPreviewButton href="/website/builder" /> : null}
    </>
  );
}
