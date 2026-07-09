'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase';
import { HelpCircle, Mail, MessageCircle, Book } from 'lucide-react';
import type { User } from '@supabase/supabase-js';

export default function HelpPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createSupabaseClient();

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);

      if (!user) {
        router.push('/auth');
        return;
      }

      setLoading(false);
    };

    getUser();
  }, [router, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#5E3C44]"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-8">

        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Help & Support</h1>
          <p className="text-gray-600">
            We&apos;re here to help you create the perfect wedding registry
          </p>
        </div>

        {/* Help Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">

          {/* FAQ */}
          <div className="bg-white p-8 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-6">
              <Book className="h-6 w-6 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Frequently Asked Questions</h2>
            <p className="text-gray-600 mb-4">
              Find answers to common questions about creating and managing your registry
            </p>
            <span className="text-blue-600 font-medium">Coming soon</span>
          </div>

          {/* Contact Support */}
          <div className="bg-white p-8 rounded-xl shadow-sm border cursor-pointer hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-6">
              <Mail className="h-6 w-6 text-green-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Contact Support</h2>
            <p className="text-gray-600 mb-4">
              Get personalized help from our support team
            </p>
            <a
              href="mailto:support@liefdeslijst.com"
              className="text-green-600 font-medium hover:text-green-700 transition-colors"
            >
              support@liefdeslijst.com
            </a>
          </div>

        </div>

        {/* Quick Help */}
        <div className="bg-white p-8 rounded-xl shadow-sm border">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Quick Help</h2>

          <div className="space-y-6">

            <div className="border-b border-gray-200 pb-6">
              <h3 className="font-medium text-gray-900 mb-2">How do I add gifts to my registry?</h3>
              <p className="text-gray-600">
                Go to your Registry page and click the &quot;Add Gift&quot; card, or browse our gift templates for inspiration.
              </p>
            </div>

            <div className="border-b border-gray-200 pb-6">
              <h3 className="font-medium text-gray-900 mb-2">How do guests view and reserve gifts?</h3>
              <p className="text-gray-600">
                Share your registry URL with guests. They can view all gifts and reserve items by clicking &quot;Reserve&quot; on any gift.
              </p>
            </div>

            <div className="border-b border-gray-200 pb-6">
              <h3 className="font-medium text-gray-900 mb-2">Can I customize my registry URL?</h3>
              <p className="text-gray-600">
                Yes! Go to Account &gt; Settings to set a custom URL slug for your registry.
              </p>
            </div>

            <div>
              <h3 className="font-medium text-gray-900 mb-2">How do I edit or delete gifts?</h3>
              <p className="text-gray-600">
                On your Registry page, hover over any gift card to see the edit and delete buttons in the top-right corner.
              </p>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}