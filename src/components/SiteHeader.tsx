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
import { mobileMenuVariants } from "@/lib/motion";

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14" stroke="var(--brass)" strokeWidth="0.9" />
      <circle
        cx="16"
        cy="16"
        r="9.5"
        stroke="var(--stone)"
        strokeWidth="0.7"
        strokeDasharray="1.6 3"
      />
      <circle cx="16" cy="16" r="4.5" stroke="var(--stone)" strokeWidth="0.7" />
      <path d="M16 3.5 L17.4 16 L16 14.6 L14.6 16 Z" fill="var(--umber)" />
      <path d="M16 28.5 L17.4 16 L16 17.4 L14.6 16 Z" fill="var(--gold)" />
      <circle cx="16" cy="16" r="1.3" fill="var(--ink)" />
    </svg>
  );
}

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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

  const navItems = navLinks.some((link) => link.to === "/support")
    ? navLinks
    : [...navLinks, { label: "Help", to: "/support" }];

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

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

  function isActive(to: string) {
    return pathname === to || pathname.startsWith(`${to}/`);
  }

  const searchField = (
    <form
      onSubmit={submitSearch}
      role="search"
      className="flex h-12 w-full items-center gap-2.5 rounded-full border border-stone bg-canvas-alt/60 pl-5 pr-1.5 transition-colors focus-within:border-brass/60"
    >
      <Search className="size-[19px] shrink-0 text-ink/45" aria-hidden="true" />
      <label htmlFor="header-search" className="sr-only">
        Search fragrances, notes or family
      </label>
      <input
        id="header-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search extraits, notes, terrain…"
        className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink/45 focus:outline-none"
      />
      <button
        type="submit"
        className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-ink px-6 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-canvas transition-colors hover:bg-umber"
      >
        Search
      </button>
    </form>
  );

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-40 border-b bg-canvas/95 backdrop-blur-md transition-all duration-500 ${
        scrolled ? "border-stone/70 shadow-soft" : "border-transparent"
      }`}
    >
      {/* Announcement bar */}
      <div className="border-b border-gold/15 bg-ink text-canvas">
        <div className="editorial-container flex h-10 items-center justify-center gap-2">
          <Sparkles className="size-4 shrink-0 text-gold" aria-hidden="true" />
          <p className="truncate text-[13px] font-medium tracking-[0.01em] text-canvas">
            {announcements[0]}
          </p>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-stone/70">
        <div className="editorial-container flex h-16 items-center gap-3 lg:h-[98px] lg:gap-6">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="-ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-ink transition-colors hover:text-brass lg:hidden"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          {/* Logo */}
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-3 leading-none"
            aria-label={`${content.brand.name} home`}
          >
            <span className="transition-transform duration-700 group-hover:rotate-[24deg]">
              <BrandMark />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-[24px] font-semibold uppercase leading-none tracking-[0.05em] text-umber sm:text-[29px]">
                {content.brand.name}
              </span>
              <span className="mt-1 text-[12px] font-medium tracking-[0.12em] text-brass uppercase sm:text-[12.5px]">
                Olfactory Cartography
              </span>
            </span>
          </Link>

          {/* Inline search (desktop) */}
          <div className="mx-auto hidden w-full max-w-[760px] flex-1 lg:block">{searchField}</div>

          {/* Utilities */}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2.5 lg:ml-0 lg:gap-6">
            <Link
              to={user ? "/account" : "/login"}
              className="inline-flex h-10 items-center gap-2 rounded-full px-1.5 text-[14px] font-medium text-ink/80 transition-colors hover:text-brass"
            >
              <User className="size-[19px]" aria-hidden="true" />
              <span className="hidden sm:inline">Account</span>
            </Link>

            <Link
              to="/orders"
              className="hidden h-10 items-center gap-2 rounded-full px-1.5 text-[14px] font-medium text-ink/80 transition-colors hover:text-brass sm:inline-flex"
            >
              <Package className="size-[19px]" aria-hidden="true" />
              <span className="hidden md:inline">Orders</span>
            </Link>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden h-10 items-center px-1.5 text-[14px] font-medium text-brass transition-colors hover:text-ink lg:inline-flex"
              >
                Admin
              </Link>
            )}

            <button
              type="button"
              onClick={openWishlist}
              aria-label={`Open wishlist, ${wishlistCount} items`}
              className="relative inline-flex min-h-10 min-w-10 items-center justify-center text-ink/80 transition-colors hover:text-brass"
            >
              <Heart className="size-[19px]" aria-hidden="true" />
              {wishlistCount > 0 && (
                <span
                  key={wishlistCount}
                  className="animate-badge-pop absolute right-0.5 top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[9px] font-semibold leading-4 text-canvas"
                >
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open shopping bag, ${bagCount} items`}
              className="inline-flex h-10 items-center gap-2 pl-1 pr-1 text-[14px] font-medium text-ink/80 transition-colors hover:text-brass"
            >
              <ShoppingBag className="size-[19px]" aria-hidden="true" />
              <span className="hidden sm:inline">Bag</span>
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-umber text-[11px] font-semibold leading-none text-canvas tabular-nums">
                {bagCount}
              </span>
            </button>
          </div>
        </div>

        {/* Search (mobile / tablet) */}
        <div className="editorial-container pb-3 lg:hidden">{searchField}</div>
      </div>

      {/* Category nav (desktop) */}
      <div className="hidden border-b border-stone/70 lg:block">
        <div className="editorial-container flex h-[52px] items-center justify-between gap-6">
          <nav aria-label="Fragrance families" className="flex items-center text-[14px]">
            <Link to="/atlas" className="font-semibold text-ink transition-colors hover:text-brass">
              All Fragrances
            </Link>
            <span className="mx-5 h-4 w-px bg-stone" aria-hidden="true" />
            {terrainTypes.map((terrain) => (
              <Link
                key={terrain}
                to="/atlas"
                search={{ terrain }}
                className="px-4 py-1 text-ink/75 transition-colors first:pl-0 hover:text-brass"
              >
                {terrainMeta[terrain].label}
              </Link>
            ))}
            <span className="mx-5 h-4 w-px bg-stone" aria-hidden="true" />
            <Link
              to="/"
              hash="discovery"
              className="font-medium text-brass transition-colors hover:text-ink"
            >
              Discovery Set
            </Link>
          </nav>

          <div className="flex items-center gap-5 text-[13.5px] text-ink/65">
            <Link to="/atlas" className="transition-colors hover:text-brass">
              Under ₹2,000
            </Link>
          </div>
        </div>
      </div>

      {/* Category nav (mobile) */}
      <div className="overflow-x-auto border-b border-stone/70 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <nav
          aria-label="Fragrance families"
          className="editorial-container flex min-w-max items-center gap-5 py-2.5 text-[13px]"
        >
          <Link to="/atlas" className="font-semibold text-ink">
            All Fragrances
          </Link>
          {terrainTypes.map((terrain) => (
            <Link
              key={terrain}
              to="/atlas"
              search={{ terrain }}
              className="text-ink/70 transition-colors hover:text-brass"
            >
              {terrainMeta[terrain].label}
            </Link>
          ))}
          <Link to="/" hash="discovery" className="font-medium text-brass">
            Discovery Set
          </Link>
          <Link to="/survey" className="text-ink/70">
            Find your scent
          </Link>
        </nav>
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
            className="max-h-[calc(100svh-var(--header-h))] overflow-y-auto border-b border-stone bg-canvas lg:hidden"
          >
            <div className="editorial-container flex flex-col py-4">
              <div className="flex flex-col">
                {navItems.map((item, index) => (
                  <Link
                    key={item.to}
                    to={siteRoute(item.to)}
                    className="group flex items-center justify-between border-b border-stone/70 py-3.5"
                  >
                    <span className="flex items-baseline gap-4">
                      <span className="text-[11px] font-medium text-brass/80">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="font-display text-[20px] font-medium leading-none text-ink transition-colors group-hover:text-brass">
                        {item.label}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 text-ink/35 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-stone pt-3">
                {user ? (
                  <>
                    <Link to="/orders" className="py-2 text-[14px] text-ink/70 hover:text-ink">
                      My Orders
                    </Link>
                    <Link to="/account" className="py-2 text-[14px] text-ink/70 hover:text-ink">
                      Account
                    </Link>
                  </>
                ) : (
                  <Link to="/login" className="py-2 text-[14px] text-ink/70 hover:text-ink">
                    Sign In
                  </Link>
                )}
                <Link to="/support" className="py-2 text-[14px] text-ink/70 hover:text-ink">
                  Help
                </Link>
                <Link to="/track" className="py-2 text-[14px] text-ink/70 hover:text-ink">
                  Track Order
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="py-2 text-[14px] text-brass hover:text-ink">
                    Admin Studio
                  </Link>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
