import React, { useEffect, useState, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon } from "lucide-react";
import { assets } from "../assets/assets";
import { useClerk, UserButton } from "@clerk/clerk-react";
import { useAppContext } from "../context/useAppContext";

// Chevron icon for dropdown triggers
const ChevronDown = ({ open }) => (
  <svg
    className={`h-3 w-3 opacity-70 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

const DashboardIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </svg>
);

const BookingsIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const AccountIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M20 21a8 8 0 0 0-16 0" />
  </svg>
);

// Navbar — Main site navigation bar with balanced 3-zone layout, theme-aware surfaces, and mobile drawer
const Navbar = () => {
  const navLinks = [
    { key: "home", path: "/", end: true },
    { key: "hotels", path: "/rooms" },
    { key: "tripPlanner", path: "/plan" },
    { key: "blog", path: "/blog" },
    { key: "about", path: "/about" },
  ];

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);

  const langRef = useRef(null);
  const currencyRef = useRef(null);
  const location = useLocation();

  const { openSignIn, openSignUp } = useClerk();
  const {
    user, navigate, isOwner, translate,
    selectedLanguage, setSelectedLanguage, languageOptions,
    selectedCurrency, setSelectedCurrency, currencyOptions,
    theme, toggleTheme,
  } = useAppContext();

  const effectiveOwner = isOwner;
  const ThemeIcon = theme === "dark" ? Sun : Moon;
  const themeLabel = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  const isHome = location.pathname === "/";
  const isHeroOverlay = isHome && !isScrolled;
  const shouldUseDarkLogo = theme === "light" && !isHeroOverlay;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
      if (currencyRef.current && !currencyRef.current.contains(e.target)) setCurrencyOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setIsMenuOpen(false);
    });
    return () => { cancelled = true; };
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleEscape = (e) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isMenuOpen]);

  // Shared surface classes adapting cleanly between hero overlay and scrolled/inner bar
  const utilityPillClass = isHeroOverlay
    ? "border-white/25 bg-black/30 text-white hover:bg-black/40 hover:border-white/40"
    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)]";

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMenuOpen]);

  const navLinkClass = ({ isActive }) =>
    `nav-link text-[12px] font-medium uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
      isHeroOverlay
        ? isActive
          ? "!text-white"
          : "!text-white/75 hover:!text-white"
        : isActive
          ? "text-[var(--text)]"
          : "text-[var(--text-muted)] hover:text-[var(--text)]"
    }`;

  const dropdownItemClass = (isActive) =>
    `w-full text-left px-3.5 py-2.5 text-xs font-medium tracking-[0.04em] transition-colors cursor-pointer ${
      isActive
        ? "text-[var(--accent)] bg-[var(--accent-soft)]/50"
        : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-sunken)]"
    }`;

  return (
    <motion.nav
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Main navigation"
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isHeroOverlay
          ? "bg-gradient-to-b from-black/60 via-black/30 to-transparent border-b border-transparent"
          : "bg-[var(--surface-panel)]/92 backdrop-blur-xl border-b border-[var(--border)] shadow-[var(--shadow-sm)]"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        {/* Left: Brand logo */}
        <Link
          to="/"
          className="flex shrink-0 items-center py-1 transition-opacity hover:opacity-90"
          aria-label="SmartStayX home"
        >
          <img
            src={shouldUseDarkLogo ? assets.logoDark : assets.logoLight}
            alt="SmartStayX"
            className="h-9 w-auto object-contain sm:h-10"
          />
        </Link>

        {/* Center: Desktop navigation */}
        <ul className="hidden lg:flex items-center justify-center gap-7 xl:gap-8">
          {navLinks.map((link) => (
            <li key={link.key}>
              <NavLink to={link.path} end={link.end} className={navLinkClass}>
                {translate(link.key)}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Right: Utility controls & authentication */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Language dropdown */}
          <div className="relative hidden md:block" ref={langRef}>
            <button
              type="button"
              onClick={() => { setLangOpen(!langOpen); setCurrencyOpen(false); }}
              className={`flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-medium uppercase tracking-[0.08em] transition-all cursor-pointer ${utilityPillClass}`}
              aria-haspopup="listbox"
              aria-expanded={langOpen}
            >
              <span>{selectedLanguage.toUpperCase()}</span>
              <ChevronDown open={langOpen} />
            </button>
            <AnimatePresence>
              {langOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-36 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-lg)] z-50"
                >
                  {languageOptions.map((lang) => (
                    <button
                      type="button"
                      key={lang.code}
                      onClick={() => { setSelectedLanguage(lang.code); setLangOpen(false); }}
                      className={dropdownItemClass(selectedLanguage === lang.code)}
                    >
                      {lang.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Currency dropdown */}
          <div className="relative hidden md:block" ref={currencyRef}>
            <button
              type="button"
              onClick={() => { setCurrencyOpen(!currencyOpen); setLangOpen(false); }}
              className={`flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-medium uppercase tracking-[0.08em] transition-all cursor-pointer ${utilityPillClass}`}
              aria-haspopup="listbox"
              aria-expanded={currencyOpen}
            >
              <span>{selectedCurrency}</span>
              <ChevronDown open={currencyOpen} />
            </button>
            <AnimatePresence>
              {currencyOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-44 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-lg)] z-50"
                >
                  {currencyOptions.map((cur) => (
                    <button
                      type="button"
                      key={cur.code}
                      onClick={() => { setSelectedCurrency(cur.code); setCurrencyOpen(false); }}
                      className={dropdownItemClass(selectedCurrency === cur.code)}
                    >
                      {cur.symbol} — {cur.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className={`press-scale hidden md:inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border transition-colors cursor-pointer ${utilityPillClass}`}
          >
            <ThemeIcon className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Divider between utility controls and auth actions */}
          <span
            aria-hidden="true"
            className={`hidden md:block h-5 w-px mx-0.5 ${isHeroOverlay ? "bg-white/20" : "bg-[var(--border)]"}`}
          />

          {/* Profile button (Clerk UserButton with Dashboard & guest links inside profile menu) */}
          {user ? (
            <div className="relative hidden md:block">
              <UserButton>
                <UserButton.MenuItems>
                  {effectiveOwner && (
                    <UserButton.Action
                      label={translate("dashboard")}
                      labelIcon={<DashboardIcon />}
                      onClick={() => navigate("/Owner")}
                    />
                  )}
                  <UserButton.Action
                    label={translate("myBookings")}
                    labelIcon={<BookingsIcon />}
                    onClick={() => navigate("/my-bookings")}
                  />
                  <UserButton.Action
                    label="My Account"
                    labelIcon={<AccountIcon />}
                    onClick={() => navigate("/my-account")}
                  />
                </UserButton.MenuItems>
              </UserButton>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <button
                type="button"
                onClick={openSignIn}
                className={`h-9 rounded-[var(--radius-md)] border px-4 text-xs font-semibold uppercase tracking-[0.1em] transition-all cursor-pointer ${
                  isHeroOverlay
                    ? "border-white/25 bg-white/10 text-white hover:bg-white/20 hover:border-white/45"
                    : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-sunken)]"
                }`}
              >
                {translate("login")}
              </button>
              <button
                type="button"
                onClick={openSignUp}
                className="h-9 rounded-[var(--radius-md)] bg-[var(--action)] px-4 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--action-text)] transition-colors hover:bg-[var(--action-hover)] cursor-pointer shadow-[var(--shadow-sm)]"
              >
                {translate("signUp")}
              </button>
            </div>
          )}

          {/* Mobile / tablet menu toggle */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className={`lg:hidden flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border transition-colors cursor-pointer ${utilityPillClass}`}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {isMenuOpen ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile & tablet navigation drawer */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-b border-[var(--border)] bg-[var(--surface-panel)]/98 backdrop-blur-xl px-4 sm:px-6 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)]"
          >
            <nav aria-label="Mobile navigation">
              <ul className="flex flex-col gap-2">
                {navLinks.map((link) => (
                  <li key={link.key}>
                    <NavLink
                      to={link.path}
                      end={link.end}
                      onClick={() => setIsMenuOpen(false)}
                      className="nav-link inline-block py-1.5 text-sm font-medium uppercase tracking-[0.14em]"
                    >
                      {translate(link.key)}
                    </NavLink>
                  </li>
                ))}
              </ul>

              {/* Mobile locale selectors */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] pt-4">
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  aria-label="Language"
                  className="luxury-select min-w-[120px] flex-1 text-xs uppercase tracking-[0.08em]"
                >
                  {languageOptions.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.label}</option>
                  ))}
                </select>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Currency"
                  className="luxury-select min-w-[120px] flex-1 text-xs uppercase tracking-[0.08em]"
                >
                  {currencyOptions.map((cur) => (
                    <option key={cur.code} value={cur.code}>{cur.symbol} — {cur.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={themeLabel}
                  className="press-scale inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                >
                  <ThemeIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Mobile auth actions */}
              <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[var(--border)] pt-4">
                {user ? (
                  <>
                    {effectiveOwner && (
                      <button
                        type="button"
                        onClick={() => { navigate("/Owner"); setIsMenuOpen(false); }}
                        className="gold-button w-full text-xs uppercase tracking-[0.14em]"
                      >
                        {translate("dashboard")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { navigate("/my-account"); setIsMenuOpen(false); }}
                      className="ghost-button flex-1 text-xs uppercase tracking-[0.12em]"
                    >
                      My Account
                    </button>
                    <button
                      type="button"
                      onClick={() => { navigate("/my-bookings"); setIsMenuOpen(false); }}
                      className="ghost-button flex-1 text-xs uppercase tracking-[0.12em]"
                    >
                      {translate("myBookings")}
                    </button>
                    <div className="flex items-center">
                      <UserButton />
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => { openSignIn(); setIsMenuOpen(false); }}
                      className="ghost-button flex-1 text-xs uppercase tracking-[0.14em]"
                    >
                      {translate("login")}
                    </button>
                    <button
                      type="button"
                      onClick={() => { openSignUp(); setIsMenuOpen(false); }}
                      className="gold-button flex-1 text-xs uppercase tracking-[0.14em]"
                    >
                      {translate("signUp")}
                    </button>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;
