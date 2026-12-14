import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronRight,
  Heart,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { siteRoute, useSiteContent } from "@/lib/content";
import { computeTotalCount, useCartStore } from "@/store/cart";
import { useWishlistStore } from "@/store/wishlist";
import { EASE_EDITORIAL, mobileMenuVariants } from "@/lib/motion";

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14" stroke="var(--brass)" strokeWidth="1" />
      <circle cx="16" cy="16" r="9" stroke="var(--stone)" strokeWidth="0.8" strokeDasharray="2 3" />
      <path d="M16 5 L18.5 16 L16 14 L13.5 16 Z" fill="var(--olive)" />
      <path d="M16 27 L18.5 16 L16 18 L13.5 16 Z" fill="var(--brass)" />
      <circle cx="16" cy="16" r="1.4" fill="var(--ink)" />
    </svg>
  );
}

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [query, setQuery] = useState("");
  const headerRef = useRef<HTMLElement | null>(null);

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const items = useCartStore((s) => s.items);
  const openCart = useCartStore((s) => s.openCart);
  const wishlistItems = useWishlistStore((s) => s.items);
  const openWishlist = useWishlistStore((s) => s.openWishlist);
  const { user, isAdmin } = useAuth();
  const content = useSiteContent();
  const announcements = content.announcements;
  const navLinks = content.navLinks;
  const terrainTypes = content.terrainTypes;
  const terrainMeta = content.terrainMeta;

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = window.setInterval(
      () => setAnnouncementIndex((prev) => (prev + 1) % Math.max(1, announcements.length)),
      4200,
    );
    return () => window.clearInterval(timer);
  }, [announcements.length]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof window === "undefined") return;
    const update = () =>
      document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [mobileOpen]);

  const bagCount = hydrated ? computeTotalCount(items) : 0;
  const wishlistCount = hydrated ? wishlistItems.length : 0;

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const text = query.trim();
    void navigate({
      to: "/atlas",
      search: text ? { q: text } : {},
    });
    setMobileOpen(false);
  }

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-40 border-b border-stone bg-canvas/95 backdrop-blur-md transition-shadow duration-300 ${
        scrolled ? "shadow-soft" : ""
      }`}
    >
      {/* Announcement ticker */}
      <div className="bg-olive text-canvas">
        <div className="editorial-container flex h-8 items-center justify-center gap-3 text-center">
          <Sparkles className="hidden size-3 text-brass sm:block" aria-hidden="true" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={announcementIndex}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
              className="mono-label text-[10px] tracking-[0.14em] text-canvas/90"
            >
              {announcements[announcementIndex]}
            </motion.span>
          </AnimatePresence>
          <span className="hidden items-center gap-1 text-brass/80 md:flex">
            <span className="size-0.5 rounded-full bg-brass/60" aria-hidden="true" />
            <span className="mono-label text-[10px] tracking-[0.14em]">New batch live</span>
          </span>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-stone/70">
        <div className="editorial-container">
          <div className="flex h-16 items-center gap-3 md:h-[72px] md:gap-6">
            <Link
              to="/"
              className="group flex shrink-0 items-center gap-2.5"
              aria-label={`${content.brand.name} home`}
            >
              <span className="transition-transform duration-300 group-hover:rotate-[18deg]">
                <BrandMark />
              </span>
              <span className="hidden flex-col leading-none sm:flex">
                <span className="font-display text-[23px] font-normal tracking-[-0.01em] text-ink">
                  {content.brand.name}
                </span>
                <span className="mono-label mt-1 text-[10px] uppercase tracking-[0.22em] text-brass">
                  {content.brand.tagline}
                </span>
              </span>
            </Link>

            {/* Desktop search */}
            <form
              onSubmit={submitSearch}
              role="search"
              className="group hidden min-w-0 flex-1 md:block"
            >
              <label htmlFor="header-search" className="sr-only">
                Search territories, notes or terrain
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink/45 transition-colors group-focus-within:text-olive"
                  aria-hidden="true"
                />
                <input
                  id="header-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search extraits, notes, terrain…"
                  className="h-11 w-full rounded-sm border border-stone bg-canvas-alt/70 pl-11 pr-24 font-sans text-[14px] text-ink placeholder:text-ink/45 transition-all duration-200 focus:border-olive focus:bg-canvas focus:outline-none focus:ring-2 focus:ring-olive/15"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 inline-flex h-8 -translate-y-1/2 items-center rounded-sm bg-olive px-4 text-[10px] font-medium uppercase tracking-[0.16em] text-canvas transition-colors hover:bg-ink"
                >
                  Search
                </button>
              </div>
            </form>

            <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
              <Link
                to={user ? "/account" : "/login"}
                className={`inline-flex min-h-11 items-center gap-2 rounded-sm px-2.5 transition-colors hover:bg-canvas-alt md:px-3 ${
                  pathname === "/account" || pathname === "/login" ? "text-olive" : "text-ink/80"
                }`}
              >
                <User className="size-[18px]" aria-hidden="true" />
                <span className="hidden text-[12px] font-medium md:inline">
                  {user ? "Account" : "Sign in"}
                </span>
              </Link>

              {user && (
                <Link
                  to="/orders"
                  className={`hidden min-h-11 items-center gap-2 rounded-sm px-3 transition-colors hover:bg-canvas-alt sm:inline-flex ${
                    pathname.startsWith("/orders") ? "text-olive" : "text-ink/80"
                  }`}
                >
                  <Package className="size-[18px]" aria-hidden="true" />
                  <span className="hidden text-[12px] font-medium lg:inline">Orders</span>
                </Link>
              )}

              {isAdmin && (
                <Link
                  to="/admin"
                  className="mono-label hidden min-h-11 items-center px-2 text-ink/70 transition-colors hover:text-olive lg:inline-flex"
                >
                  Admin
                </Link>
              )}

              <button
                type="button"
                onClick={openWishlist}
                aria-label={`Open wishlist, ${wishlistCount} items`}
                className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm text-ink/80 transition-colors hover:bg-canvas-alt hover:text-olive"
              >
                <Heart className="size-[19px]" aria-hidden="true" />
                {wishlistCount > 0 && (
                  <span
                    key={wishlistCount}
                    className="animate-badge-pop absolute right-0 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-semibold leading-4 text-canvas"
                  >
                    {wishlistCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={openCart}
                aria-label={`Open shopping bag, ${bagCount} items`}
                className="relative inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-ink transition-colors hover:bg-canvas-alt hover:text-olive sm:px-3"
              >
                <ShoppingBag className="size-[19px]" aria-hidden="true" />
                <span className="hidden text-[12px] font-medium md:inline">Bag</span>
                <span
                  key={bagCount}
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-olive px-1.5 py-0.5 text-[10px] font-semibold leading-4 text-canvas"
                >
                  {bagCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileOpen}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm text-ink transition-colors hover:bg-canvas-alt md:hidden"
              >
                {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>

          {/* Mobile search */}
          <form onSubmit={submitSearch} role="search" className="pb-3 md:hidden">
            <label htmlFor="header-search-mobile" className="sr-only">
              Search territories, notes or terrain
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/45"
                aria-hidden="true"
              />
              <input
                id="header-search-mobile"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search extraits, notes, terrain…"
                className="h-11 w-full rounded-sm border border-stone bg-canvas-alt/70 pl-10 pr-4 font-sans text-[14px] text-ink placeholder:text-ink/45 focus:border-olive focus:bg-canvas focus:outline-none"
              />
            </div>
          </form>
        </div>
      </div>

      {/* Category rail */}
      <div className="hidden border-b border-stone/70 bg-canvas md:block">
        <div className="editorial-container">
          <nav
            aria-label="Territory categories"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto py-1.5"
          >
            <Link
              to="/atlas"
              className="mono-label shrink-0 rounded-sm px-3 py-2 text-ink/70 transition-colors hover:bg-canvas-alt hover:text-olive"
            >
              All Territories
            </Link>
            <span className="mx-1 h-4 w-px shrink-0 bg-stone" aria-hidden="true" />
            {terrainTypes.map((terrain) => (
              <Link
                key={terrain}
                to="/atlas"
                search={{ terrain }}
                className="mono-label shrink-0 rounded-sm px-3 py-2 text-ink/70 transition-colors hover:bg-canvas-alt hover:text-olive"
              >
                {terrainMeta[terrain].label}
              </Link>
            ))}
            <span className="mx-1 h-4 w-px shrink-0 bg-stone" aria-hidden="true" />
            <Link
              to="/survey"
              className="mono-label shrink-0 rounded-sm px-3 py-2 text-brass transition-colors hover:bg-canvas-alt hover:text-olive"
            >
              {content.categoryRail.discoverySet.label}
            </Link>
            <Link
              to="/atlas"
              search={{ sort: "price-asc" }}
              className="mono-label ml-auto hidden shrink-0 rounded-full px-3 py-2 text-ink/70 transition-colors hover:bg-canvas-alt hover:text-olive lg:inline-flex"
            >
              {content.categoryRail.underLabel}
            </Link>
          </nav>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.nav
            key="mobile-nav"
            variants={mobileMenuVariants}
            initial="closed"
            animate="open"
            exit="closed"
            aria-label="Mobile"
            className="overflow-hidden border-t border-stone bg-canvas md:hidden"
          >
            <div className="editorial-container flex flex-col gap-1 py-4">
              {navLinks.map((item) => {
                const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.to}
                    to={siteRoute(item.to)}
                    className={`flex items-center justify-between rounded-md px-3 py-3 text-[15px] font-medium transition-colors ${
                      active ? "bg-canvas-alt text-olive" : "text-ink hover:bg-canvas-alt"
                    }`}
                  >
                    {item.label}
                    <ChevronRight className="size-4 text-ink/40" aria-hidden="true" />
                  </Link>
                );
              })}
              <div className="my-2 h-px bg-stone" aria-hidden="true" />
              <div className="flex flex-wrap gap-2 px-1 pb-1">
                {terrainTypes.map((terrain) => (
                  <Link
                    key={terrain}
                    to="/atlas"
                    search={{ terrain }}
                    className="rounded-sm border border-stone px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/70 transition-colors hover:border-olive hover:text-olive"
                  >
                    {terrainMeta[terrain].label}
                  </Link>
                ))}
              </div>
              <div className="my-2 h-px bg-stone" aria-hidden="true" />
              {user ? (
                <>
                  <Link
                    to="/orders"
                    className="flex items-center justify-between rounded-md px-3 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-canvas-alt"
                  >
                    My Orders
                    <ChevronRight className="size-4 text-ink/40" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/account"
                    className="flex items-center justify-between rounded-md px-3 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-canvas-alt"
                  >
                    Account
                    <ChevronRight className="size-4 text-ink/40" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <Link
                  to="/login"
                  className="flex items-center justify-between rounded-md px-3 py-3 text-[15px] font-medium text-ink transition-colors hover:bg-canvas-alt"
                >
                  Sign In
                  <ChevronRight className="size-4 text-ink/40" aria-hidden="true" />
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  className="mono-label rounded-md px-3 py-3 text-brass transition-colors hover:bg-canvas-alt"
                >
                  Admin Studio
                </Link>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
