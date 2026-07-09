'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { createSupabaseClient } from '@/lib/supabase';
import { isAdminEmail } from '@/lib/admin';
// Using canonical table name directly
import type { LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home as HomeIcon,
  Gift,
  Wallet,
  User as UserIcon,
  LogOut,
  ChevronRight,
  PiggyBank,
  Heart,
  Percent,
  ChevronDown,
  LayoutDashboard,
  Globe,
  Users,
} from 'lucide-react';

import troulyHeaderLogo from '@/../public/Logo/TROULY-logo-brown.png';

type MobileMenuLinkProps = {
  icon?: LucideIcon;
  label: string;
  href: string;
  description?: string;
  onNavigate: () => void;
  showDivider?: boolean;
  level?: 0 | 1;
  scroll?: boolean;
};

function MobileMenuLink({ icon: Icon, label, href, description, onNavigate, showDivider = false, level = 0, scroll }: MobileMenuLinkProps) {
  const isSecondary = level === 1;
  const paddingClasses = isSecondary ? 'pl-14 pr-6 py-3' : 'px-6 py-5';
  const labelClasses = isSecondary ? 'text-sm font-medium text-gray-800' : 'text-lg font-semibold text-gray-900';
  const descriptionClasses = isSecondary ? 'text-xs text-gray-500 mt-0.5' : 'text-sm text-gray-500 mt-1';
  const wrapperClasses = isSecondary ? 'flex flex-col' : 'flex items-start gap-4';

  return (
    <>
      <Link
        href={href}
        scroll={scroll}
        onClick={onNavigate}
        className={`flex items-center justify-between transition-colors text-gray-800 hover:text-gray-900 ${paddingClasses}`}
      >
        <span className={wrapperClasses}>
          {!isSecondary && Icon && <Icon className="h-5 w-5 text-gray-900" />}
          <span className="flex flex-col">
            <span className={labelClasses}>{label}</span>
            {!isSecondary && description && (
              <span className={descriptionClasses}>{description}</span>
            )}
          </span>
        </span>
        {!isSecondary && <ChevronRight className="h-4 w-4 text-gray-400" />}
      </Link>
      {showDivider && <div className={`border-b border-gray-200 ${isSecondary ? 'ml-14 mr-6' : 'mx-6'}`} />}
    </>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSubmenuOpen, setIsSubmenuOpen] = useState(false);
  const [isAvatarMenuOpen, setIsAvatarMenuOpen] = useState(false);
  const [partnerNames, setPartnerNames] = useState<{ partner1: string; partner2: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const supabase = createSupabaseClient();

  useEffect(() => {
    const fetchPartnerNames = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setPartnerNames(null);
          setIsAdmin(false);
          return;
        }

        const { data, error } = await supabase
          .from('registries')
          .select('partner1_name, partner2_name, registry_members!inner(user_id, role)')
          .eq('registry_members.user_id', user.id)
          .in('registry_members.role', ['owner','editor'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error('Error fetching partner names:', error);
          setPartnerNames(null);
          return;
        }

        if (data) {
          setPartnerNames({ partner1: data.partner1_name, partner2: data.partner2_name });
        } else {
          setPartnerNames(null);
        }

        setIsAdmin(isAdminEmail(user.email));
      } catch (error) {
        console.error('Unexpected error fetching partner names:', error);
        setPartnerNames(null);
        setIsAdmin(false);
      }
    };

    fetchPartnerNames();
  }, [supabase]);

  const submenuRef = useRef<HTMLDivElement | null>(null);
  const avatarMenuRef = useRef<HTMLDivElement | null>(null);
  const submenuCloseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarCloseTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Robust scroll lock for mobile overlays (prevents background scroll, iOS-friendly)
  useEffect(() => {
    const shouldLock = isMobileMenuOpen || isSubmenuOpen;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior as string;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyWidth = body.style.width;
    const prevBodyPaddingRight = body.style.paddingRight;
    let scrollY = 0;

    if (shouldLock) {
      // Compute scrollbar compensation only for desktop; on mobile it's often 0
      const scrollBar = window.innerWidth - html.clientWidth;
      scrollY = window.scrollY || window.pageYOffset || 0;
      // Lock root scrolling
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      // Lock body at current position to prevent iOS background scroll
      body.style.position = 'fixed';
      body.style.top = `-${scrollY}px`;
      body.style.width = '100%';
      if (scrollBar > 0) body.style.paddingRight = `${scrollBar}px`;
      body.style.overflow = 'hidden';
    } else {
      // Restore
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll || '';
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.width = prevBodyWidth;
      body.style.paddingRight = prevBodyPaddingRight;
      // Restore scroll position
      const y = parseInt((prevBodyTop || '0').replace(/[^-\d]/g, ''), 10);
      if (!Number.isNaN(y) && y) window.scrollTo(0, -y);
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll || '';
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.width = prevBodyWidth;
      body.style.paddingRight = prevBodyPaddingRight;
      const y = parseInt((prevBodyTop || '0').replace(/[^-\d]/g, ''), 10);
      if (!Number.isNaN(y) && y) window.scrollTo(0, -y);
    };
  }, [isMobileMenuOpen, isSubmenuOpen]);

  const clearSubmenuTimeout = () => {
    if (submenuCloseTimeout.current) {
      clearTimeout(submenuCloseTimeout.current);
      submenuCloseTimeout.current = null;
    }
  };

  const scheduleSubmenuClose = () => {
    clearSubmenuTimeout();
    submenuCloseTimeout.current = setTimeout(() => {
      setIsSubmenuOpen(false);
    }, 120);
  };

  const clearAvatarTimeout = () => {
    if (avatarCloseTimeout.current) {
      clearTimeout(avatarCloseTimeout.current);
      avatarCloseTimeout.current = null;
    }
  };

  const scheduleAvatarClose = () => {
    clearAvatarTimeout();
    avatarCloseTimeout.current = setTimeout(() => {
      setIsAvatarMenuOpen(false);
    }, 120);
  };

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsSubmenuOpen(false);
    setIsAvatarMenuOpen(false);
    clearSubmenuTimeout();
    clearAvatarTimeout();
  }, [pathname]);

  useEffect(() => {
    if (!isSubmenuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (submenuRef.current && !submenuRef.current.contains(event.target as Node)) {
        setIsSubmenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSubmenuOpen]);

  useEffect(() => {
    if (!isAvatarMenuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(event.target as Node)) {
        setIsAvatarMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAvatarMenuOpen]);

  useEffect(() => {
    return () => {
      clearSubmenuTimeout();
      clearAvatarTimeout();
    };
  }, []);

  // Close overlays on resize/orientation/tab hide to avoid stuck menus on iOS
  useEffect(() => {
    const onResize = () => {
      setIsMobileMenuOpen(false);
      setIsSubmenuOpen(false);
    };
    const onVisibility = () => {
      if (document.hidden) {
        setIsMobileMenuOpen(false);
        setIsSubmenuOpen(false);
        setIsAvatarMenuOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const isActive = (path: string) => pathname === path;

  const baseDesktopLink = 'inline-flex items-center gap-2 pb-1 transition-colors';

  const getLinkClass = (path: string) => {
    if (isActive(path)) {
      return `${baseDesktopLink} text-gray-900 font-semibold`;
    }

    return `${baseDesktopLink} text-gray-600 hover:text-gray-900`;
  };

  const toggleMobileMenu = () => {
    setIsSubmenuOpen(false);
    setIsMobileMenuOpen((prev) => !prev);
    clearSubmenuTimeout();
    clearAvatarTimeout();
  };

  const handleSignOut = async () => {
    setIsMobileMenuOpen(false);
    setIsSubmenuOpen(false);
    setIsAvatarMenuOpen(false);
    clearSubmenuTimeout();
    clearAvatarTimeout();
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const menuItems = [
    {
      title: 'Cadeaulijst',
      subtitle: 'Jullie persoonlijke cadeaulijst',
      href: '/mijn-cadeaulijst',
      icon: Gift,
    },
    {
      title: 'Ontvangen bijdragen',
      subtitle: 'Bekijk en volg alle bijdragen',
      href: '/dashboard/ontvangen-bijdragen',
      icon: PiggyBank,
    },
    {
      title: 'Betaalmethoden',
      subtitle: 'Koppel Stripe en kies hoe gasten hun bijdrage kunnen overmaken',
      href: '/mijn-cadeaulijst?overlay=betaalmethoden',
      icon: Wallet,
    },
    {
      title: 'Bedanktekst',
      subtitle: 'Automatisch bedankberichten sturen',
      href: '/dashboard/bedankjes',
      icon: Heart,
    },
    {
      title: 'Servicekosten',
      subtitle: 'Beheer de instellingen voor servicekosten',
      href: '/dashboard/servicekosten',
      icon: Percent,
    },
  ];

  const submenuWrapper = {
    hidden: { opacity: 0, y: 6, transition: { duration: 0.06, ease: 'easeIn' } },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.12, ease: 'easeOut', when: 'beforeChildren' as const },
    },
  };

  const submenuGrid = {
    hidden: {
      transition: { staggerChildren: 0 },
    },
    show: {
      transition: { staggerChildren: 0.05 },
    },
  };

  const submenuItem = {
    hidden: {
      opacity: 0,
      y: 12,
      transition: { duration: 0.1, ease: 'easeIn' },
    },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.18, ease: 'easeOut' },
    },
  };

  const partnerInitial = (partnerNames?.partner1 || '?').charAt(0).toUpperCase();

  return (
    <div className="mb-0 pb-0 border-none">
      <nav className="bg-white mb-0 pb-0 border-b border-gray-100 relative z-40">
        <div className="relative flex items-center px-4 sm:px-6 lg:px-8 h-16">
          <Link href="/dashboard" className="flex items-center">
            <Image
              src={troulyHeaderLogo}
              alt="Trouly"
              className="h-8 w-auto"
              priority
            />
          </Link>

          <nav
            className="hidden lg:flex absolute left-1/2 -translate-x-1/2 gap-x-8 text-base font-medium"
            onMouseEnter={clearSubmenuTimeout}
            onMouseLeave={scheduleSubmenuClose}
          >
            <Link
              href="/dashboard"
              className={getLinkClass('/dashboard')}
              onMouseEnter={scheduleSubmenuClose}
              onFocus={scheduleSubmenuClose}
            >
              <HomeIcon className="h-5 w-5 text-gray-900" />
              <span>Home</span>
            </Link>
            <Link
              href="/website/builder"
              className={getLinkClass('/website/builder')}
              onMouseEnter={scheduleSubmenuClose}
              onFocus={scheduleSubmenuClose}
            >
              <Globe className="h-5 w-5 text-gray-900" />
              <span>Website</span>
            </Link>
            <Link
              href="/mijn-cadeaulijst"
              onMouseEnter={() => {
                clearSubmenuTimeout();
                setIsSubmenuOpen(true);
              }}
              onFocus={() => {
                clearSubmenuTimeout();
                setIsSubmenuOpen(true);
              }}
              className={`group ${baseDesktopLink} ${
                isSubmenuOpen || pathname.startsWith('/dashboard') || pathname.startsWith('/mijn-cadeaulijst')
                  ? 'text-gray-900 font-semibold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Gift className="h-5 w-5 text-gray-900" />
              <span>Cadeaulijst</span>
              <ChevronDown className={`h-4 w-4 transition group-hover:rotate-180 ${isSubmenuOpen ? 'rotate-180' : ''}`} />
            </Link>
            <span className="inline-flex items-center gap-2 pb-1 text-gray-400 cursor-not-allowed">
              <Users className="h-5 w-5 text-gray-300" />
              <span>Guests/RSVP</span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-gray-400">Coming soon</span>
            </span>
            {isAdmin && (
              <Link
                href="/admin"
                className={getLinkClass('/admin')}
                onMouseEnter={scheduleSubmenuClose}
                onFocus={scheduleSubmenuClose}
              >
                <LayoutDashboard className="h-5 w-5 text-gray-900" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-4">
            <button
              type="button"
              onClick={toggleMobileMenu}
              className="text-2xl text-gray-700 hover:text-gray-900 transition-colors lg:hidden"
              aria-label="Open navigatie"
            >
              ≡
            </button>

            <div
              className="relative hidden lg:flex z-50"
              ref={avatarMenuRef}
              onMouseEnter={() => {
                clearAvatarTimeout();
                setIsAvatarMenuOpen(true);
              }}
              onMouseLeave={scheduleAvatarClose}
            >
              <button
                type="button"
                onClick={() => {
                  clearAvatarTimeout();
                  setIsAvatarMenuOpen(false);
                  router.push('/account');
                }}
                onFocus={() => {
                  clearAvatarTimeout();
                  setIsAvatarMenuOpen(true);
                }}
                className="w-10 h-10 rounded-full border border-gray-300 bg-white text-gray-700 font-semibold flex items-center justify-center hover:bg-gray-50 transition-colors"
                aria-label="Open gebruikersmenu"
              >
                {partnerInitial}
              </button>

              {isAvatarMenuOpen && (
                <div className="absolute right-0 top-12 z-50 w-48 rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
                  <Link
                    href="/account"
                    onClick={() => {
                      clearAvatarTimeout();
                      setIsAvatarMenuOpen(false);
                    }}
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Account
                  </Link>
                  <Link
                    href="/help"
                    onClick={() => {
                      clearAvatarTimeout();
                      setIsAvatarMenuOpen(false);
                    }}
                    className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Help
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isSubmenuOpen && (
            <motion.div
              key="desktop-submenu"
              initial="hidden"
              animate="show"
              exit="hidden"
              variants={submenuWrapper}
              className="hidden md:block absolute left-1/2 top-20 z-40 w-[560px] -translate-x-1/2"
              ref={submenuRef}
              onMouseEnter={clearSubmenuTimeout}
              onMouseLeave={scheduleSubmenuClose}
            >
              <motion.div
                variants={submenuGrid}
                className="grid grid-cols-2 gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
              >
                {menuItems.map(({ title, subtitle, href, icon: Icon }) => (
                  <motion.div key={title} variants={submenuItem}>
                    <Link
                      href={href}
                      onClick={(e) => {
                        clearSubmenuTimeout();
                        setIsSubmenuOpen(false);
                        if (title === 'Betaalmethoden') {
                          e.preventDefault();
                          router.push('/mijn-cadeaulijst?overlay=betaalmethoden', { scroll: false });
                        }
                      }}
                      className="flex h-full flex-col rounded-xl border border-gray-200 p-4 shadow-sm transition-colors hover:bg-gray-50"
                    >
                      <Icon className="h-6 w-6 text-[#5E3C44]" />
                      <h3 className="mt-3 text-base font-semibold text-gray-900">{title}</h3>
                      <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
                    </Link>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {isMobileMenuOpen && !isSubmenuOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-white lg:hidden overscroll-contain">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <Image src={troulyHeaderLogo} alt="Trouly" className="h-8 w-auto" priority />
              <button
                type="button"
                onClick={toggleMobileMenu}
                className="text-3xl text-gray-700 hover:text-gray-900 transition-colors"
                aria-label="Sluit navigatie"
              >
                ×
              </button>
            </div>

            <div className="px-6 pt-6">
              <p className="font-semibold text-2xl">
                {partnerNames
                  ? `Hi, ${partnerNames.partner1} & ${partnerNames.partner2}`
                  : 'Hi!'}
              </p>
              <p className="text-lg text-gray-500">Fijn dat jullie er zijn!</p>
            </div>

            <nav className="flex-1 flex flex-col text-lg mt-6 overflow-y-auto overscroll-contain">
              {isAdmin && (
                <MobileMenuLink icon={HomeIcon} label="Admin" href="/admin" onNavigate={() => setIsMobileMenuOpen(false)} showDivider={false} />
              )}
              <MobileMenuLink icon={HomeIcon} label="Home" href="/dashboard" onNavigate={() => setIsMobileMenuOpen(false)} showDivider={false} />
              <div className="border-b border-gray-200 mx-6 my-2" />
              <MobileMenuLink icon={Globe} label="Website" href="/website/builder" onNavigate={() => setIsMobileMenuOpen(false)} showDivider={false} />
              <div className="flex flex-col">
                <MobileMenuLink icon={Gift} label="Cadeaulijst" href="/mijn-cadeaulijst" onNavigate={() => setIsMobileMenuOpen(false)} showDivider={false} />
                <div className="mt-1 flex flex-col">
                  <MobileMenuLink label="Ontvangen bijdragen" description="Volg alle bijdragen" href="/dashboard/ontvangen-bijdragen" onNavigate={() => setIsMobileMenuOpen(false)} level={1} showDivider={false} />
                  <MobileMenuLink
                    label="Betaalmethoden"
                    description="Koppel Stripe en kies betaalopties"
                    href={'/mijn-cadeaulijst?overlay=betaalmethoden'}
                    scroll={false}
                    onNavigate={() => { setIsMobileMenuOpen(false); }}
                    level={1}
                    showDivider={false}
                  />
                  <MobileMenuLink label="Bedanktekst" description="Stuur bedankjes" href="/dashboard/bedankjes" onNavigate={() => setIsMobileMenuOpen(false)} level={1} showDivider={false} />
                  <MobileMenuLink label="Servicekosten" description="Beheer servicekosten" href="/dashboard/servicekosten" onNavigate={() => setIsMobileMenuOpen(false)} level={1} showDivider={false} />
                </div>
              </div>
              <div className="px-6 py-3 text-xs uppercase tracking-[0.2em] text-gray-400">Guests/RSVP (coming soon)</div>
              <div className="border-b border-gray-200 mx-6 my-3" />
              <MobileMenuLink icon={UserIcon} label="Account" href="/account" onNavigate={() => setIsMobileMenuOpen(false)} showDivider={false} />
              <div className="border-b border-gray-200 mx-6 my-3" />
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center justify-between px-6 py-5 text-gray-800 hover:text-gray-900 transition-colors"
              >
                <span className="flex items-center gap-4">
                  <LogOut className="h-5 w-5 text-[#5E3C44]" />
                  <span className="text-lg font-semibold">Uitloggen</span>
                </span>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </button>
            </nav>
          </div>
        )}

        {isSubmenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-white flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsSubmenuOpen(false)}
                  className="text-2xl text-gray-700 hover:text-gray-900 transition-colors"
                  aria-label="Sluit submenu"
                >
                  ×
                </button>
                <p className="text-lg font-semibold">Cadeaulijst menu</p>
              </div>
            </div>
            <div className="px-6 pt-6 pb-10 overflow-y-auto">
              <div className="grid grid-cols-1 gap-4">
                {menuItems.map(({ title, subtitle, href, icon: Icon }) => (
                  <Link
                    key={title}
                    href={href}
                    onClick={() => {
                      clearSubmenuTimeout();
                      setIsSubmenuOpen(false);
                      setIsMobileMenuOpen(false);
                    }}
                    className="rounded-xl border border-gray-200 p-5 shadow-sm hover:bg-gray-50 transition-colors flex items-start gap-4"
                  >
                    <Icon className="h-6 w-6 text-[#5E3C44]" />
                    <span>
                      <span className="block text-base font-semibold text-gray-900">{title}</span>
                      <span className="mt-1 block text-sm text-gray-500">{subtitle}</span>
                    </span>
                  </Link>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-6 w-full flex items-center justify-center gap-3 rounded-full border border-black/40 bg-white hover:bg-gray-50 text-gray-900 py-3 px-6 text-base font-semibold transition-colors"
              >
                <LogOut className="h-5 w-5" />
                Uitloggen
              </button>
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}
