'use client';

import type { ReactNode } from 'react';

type BuilderTab = 'design' | 'content';

type WebsiteBuilderSidebarProps = {
  activeTab: BuilderTab;
  onTabChange: (tab: BuilderTab) => void;
  designContent: ReactNode;
  contentContent: ReactNode;
};

export function WebsiteBuilderSidebar({ activeTab, onTabChange, designContent, contentContent }: WebsiteBuilderSidebarProps) {
  return (
    <aside className="flex h-full min-h-0 w-[340px] max-w-full shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="shrink-0 bg-white/95 px-4 py-5 backdrop-blur">
        <div className="flex items-center gap-2 rounded-full bg-gray-100 p-1 text-sm font-semibold text-gray-600">
          <button
            type="button"
            onClick={() => onTabChange('design')}
            className={`flex-1 rounded-full px-4 py-2 transition ${activeTab === 'design' ? 'bg-white text-gray-900 shadow' : ''}`}
          >
            Design
          </button>
          <button
            type="button"
            onClick={() => onTabChange('content')}
            className={`flex-1 rounded-full px-4 py-2 transition ${activeTab === 'content' ? 'bg-white text-gray-900 shadow' : ''}`}
          >
            Content
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5">
        {activeTab === 'design' ? designContent : contentContent}
      </div>
    </aside>
  );
}
