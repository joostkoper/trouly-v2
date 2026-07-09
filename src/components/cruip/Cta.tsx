import Image from "next/image";
import Link from "next/link";

export default function Cta() {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div
          className="relative overflow-hidden rounded-2xl text-center shadow-xl before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-2xl before:bg-[#2A171C]"
          data-aos="zoom-y-out"
        >
          {/* Glow */}
          <div className="absolute bottom-0 left-1/2 -z-10 -translate-x-1/2 translate-y-1/2" aria-hidden="true">
            <div className="h-56 w-[480px] rounded-full border-[20px] border-[#C9A060] blur-3xl" />
          </div>
          {/* Stripes illustration */}
          <div className="pointer-events-none absolute left-1/2 top-0 -z-10 -translate-x-1/2 transform" aria-hidden="true">
            <Image className="max-w-none" src="/images/stripes-dark.svg" width={768} height={432} alt="Stripes" />
          </div>
          <div className="px-4 py-12 md:px-12 md:py-20">
            <h2 className="mb-6 border-y border-slate-700/70 text-3xl font-bold text-gray-200 md:mb-12 md:text-4xl">
              Start jullie cadeaulijst met Trouly
            </h2>
            <div className="mx-auto max-w-xs sm:flex sm:max-w-none sm:justify-center">
              <Link className="btn group mb-4 w-full bg-linear-to-t from-[#5E3C44] to-[#4A2D35] bg-[length:100%_100%] bg-[bottom] text-white shadow-sm hover:bg-[length:100%_150%] sm:mb-0 sm:w-auto" href="/aanmelden">
                <span className="relative inline-flex items-center">Maak je lijst gratis <span className="ml-1 tracking-normal text-[#E6D4AA] transition-transform group-hover:translate-x-0.5">-&gt;</span></span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
