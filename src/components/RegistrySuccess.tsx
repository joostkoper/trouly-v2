"use client";

import Confetti from "react-confetti";
import { useWindowSize } from "react-use";

export default function RegistrySuccess({ registryId }: { registryId: string }) {
  const { width, height } = useWindowSize();

  return (
    <div className="text-center mt-16">
      <Confetti width={width} height={height} recycle={false} />
      <h1 className="text-3xl font-semibold text-[#3E2C23] mb-2">Gefeliciteerd! 🥂</h1>
      <p className="text-neutral-600 mb-6">
        Jullie Trouly-lijst is nu live en klaar om te delen.
      </p>
      <a
        href={`/registry/${registryId}`}
        className="bg-[#6E4B3A] hover:bg-[#5a3e2e] text-white rounded-xl py-3 px-6 font-medium"
      >
        Bekijk jullie lijst
      </a>
      <p className="text-sm text-neutral-500 mt-4">
        Je kunt je lijst altijd aanpassen in het dashboard.
      </p>
    </div>
  );
}

