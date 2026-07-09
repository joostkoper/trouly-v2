"use client";

import { useSearchParams } from "next/navigation";
import RegistrySuccess from "@/components/RegistrySuccess";

export default function SuccessPage() {
  const params = useSearchParams();
  const registryId = params?.get("registry") || "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-amber-50 flex items-center justify-center px-4">
      {registryId ? (
        <RegistrySuccess registryId={registryId} />
      ) : (
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-[#3E2C23] mb-2">Betaling voltooid</h1>
          <p className="text-neutral-600">Je kunt terugkeren naar het dashboard.</p>
        </div>
      )}
    </div>
  );
}

