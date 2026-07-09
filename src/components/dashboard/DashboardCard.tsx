"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

type DashboardCardProps = {
  title: string;
  description: string;
  icon: ReactNode;
  href: string;
  onClick?: () => void;
};

export default function DashboardCard({ title, description, icon, href, onClick }: DashboardCardProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-all duration-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#5E3C44]/30 h-[160px] flex items-start justify-between"
    >
      <div className="flex flex-col items-start text-left">
        <div className="mb-3">{icon}</div>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        <p className="mt-1 text-xs text-gray-600 max-w-[28ch]">{description}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-gray-400" />
    </Link>
  );
}
