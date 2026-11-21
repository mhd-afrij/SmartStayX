import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { assets } from "../assets/assets";
import { useClerk, UserButton } from "@clerk/clerk-react";
import { useAppContext } from "../context/AppContext";

// Sun icon for light mode indicator
const SunIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);

// Moon icon for dark mode indicator
const MoonIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

// Navbar — Main site navigation bar with links, auth state, theme toggle, and mobile menu
const Navbar = () => {
  // Primary navigation destinations.
  const navLinks = [
    { key: "home", path: "/" },
    { key: "hotels", path: "/rooms" },
    { key: "tripPlanner", path: "/trip-planner" },
    { key: "blog", path: "/blog" },
    { key: "about", path: "/about" },
  ];

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);

  const langRef = useRef(null);
  const currencyRef = useRef(null);

  const { openSignIn, openSignUp } = useClerk();
  const {
    user, navigate, isOwner, translate,
    selectedLanguage, setSelectedLanguage, languageOptions,
    selectedCurrency, setSelectedCurrency, currencyOptions,
    theme, toggleTheme,
  } = useAppContext();

  const ownerEmail = user?.primaryEmailAddress?.emailAddress?.toLowerCase();
  const effectiveOwner = isOwner || ownerEmail === "mbmafrij@gmail.com";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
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

  // Shared dropdown item class builder
  const dropdownItemClass = (isActive) =>
    `w-full text-left px-3.5 py-2.5 text-xs uppercase tracking-[0.1em] transition-colors ${
      isActive
        ? "text-[var(--color-gold)] bg-white/6"
        : "text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-white/6"
    }`;

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-0 left-0 z-50 w-full flex h-16 items-center justify-between px-4 md:px-8 lg:px-12 transition-all duration-300 ${
        isScrolled
          ? "bg-[var(--color-bg)]/92 backdrop-blur-xl shadow-[0_4px_40px_rgba(0,0,0,0.28)] border-b border-[var(--color-border)]"
          : "bg-transparent"
      }`}
    >
      {/* Brand logo */}
      <Link to="/" className="flex-shrink-0">
        <img
          src={assets.logo}
          alt="SmartStayX"
          className="h-12 w-auto object-contain"
          style={{ filter: theme === "light" ? "invert(1)" : "none" }}
        />
      </Link>

      {/* Desktop navigation */}
      <div className="hidden md:flex items-center gap-6 flex-1 justify-center overflow-hidden">
        {navLinks.map((link, i) => (
          <a
            key={i}
            href={link.path}
            className="nav-link text-sm font-medium uppercase tracking-[0.18em] whitespace-nowrap"
          >
            {translate(link.key)}
          </a>
        ))}
      </div>

      {/* Right-side controls: Language, Currency, Theme Toggle, Auth */}
      <div className="flex items-center gap-2">

        {/* Language dropdown */}
        <div className="relative hidden md:block" ref={langRef}>
          <button
            onClick={() => { setLangOpen(!langOpen); setCurrencyOpen(false); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs uppercase tracking-[0.12em] text-[var(--color-muted)] hover:text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-gold)]/40 rounded-lg transition-all"
          >
            <span>{selectedLanguage.toUpperCase()}</span>
            <svg className={`w-3 h-3 transition-transform ${langOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          <AnimatePresence>
            {langOpen && (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-36 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl shadow-2xl backdrop-blur-xl overflow-hidden z-50"
              >
                {languageOptions.map((lang) => (
                  <button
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
            onClick={() => { setCurrencyOpen(!currencyOpen); setLangOpen(false); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs uppercase tracking-[0.12em] text-[var(--color-muted)] hover:text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-gold)]/40 rounded-lg transition-all"
          >
            <span>{selectedCurrency}</span>
            <svg className={`w-3 h-3 transition-transform ${currencyOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          <AnimatePresence>
            {currencyOpen && (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-40 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl shadow-2xl backdrop-blur-xl overflow-hidden z-50"
              >
                {currencyOptions.map((cur) => (
                  <button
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

        {/* ── Theme Toggle Button ── */}
        <motion.button
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          whileTap={{ scale: 0.9 }}
          whileHover={{ scale: 1.05 }}
          className="flex items-center justify-center w-8 h-8 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-gold)] hover:border-[var(--color-gold)] hover:bg-[var(--color-gold)]/10 transition-all duration-200 shadow-sm"
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={theme}
              initial={false}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 30, scale: 0.7 }}
              transition={{ duration: 0.2 }}
              className="flex items-center justify-center"
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </motion.span>
          </AnimatePresence>
        </motion.button>

        {user && effectiveOwner && (
          <button
            onClick={() => navigate("/Owner")}
            className="hidden md:block px-5 py-2 gold-button text-xs uppercase tracking-[0.18em]"
          >
            {translate("dashboard")}
          </button>
        )}

        {user ? (
          <>
            <span className="hidden md:block text-xs text-[var(--color-muted)] mr-1">
              Hi, {user.firstName || user.primaryEmailAddress?.emailAddress?.split('@')[0] || 'Guest'}
            </span>
            <button
              onClick={() => navigate("/my-account")}
              className="hidden md:block px-3 py-1.5 text-xs uppercase tracking-[0.12em] text-[var(--color-muted)] hover:text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-gold)]/40 rounded-lg transition-all"
            >
              My Account
            </button>
            <button
              onClick={() => navigate("/my-bookings")}
              className="hidden md:block px-3 py-1.5 text-xs uppercase tracking-[0.12em] text-[var(--color-muted)] hover:text-[var(--color-text)] border border-[var(--color-border)] hover:border-[var(--color-gold)]/40 rounded-lg transition-all"
            >
              {translate("myBookings")}
            </button>
            <UserButton />
          </>
        ) : (
          <div className="hidden md:flex gap-2">
            <button
              onClick={openSignIn}
              className="px-4 py-2 ghost-button text-xs uppercase tracking-[0.18em]"
            >
              {translate("login")}
            </button>
            <button
              onClick={openSignUp}
              className="px-5 py-2 gold-button text-xs uppercase tracking-[0.18em]"
            >
              {translate("signUp")}
            </button>
          </div>
        )}

        {/* Mobile menu toggle */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="md:hidden text-[var(--color-muted)] hover:text-[var(--color-text)] transition-colors"
          aria-label="Open menu"
        >
          {isMenuOpen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="absolute top-full left-0 w-full bg-[var(--color-bg)]/98 backdrop-blur-xl border-b border-[var(--color-border)] px-6 py-6 md:hidden"
          >
            <div className="flex flex-col gap-4">
              {navLinks.map((link, i) => (
                <a
                  key={i}
                  href={link.path}
                  onClick={() => setIsMenuOpen(false)}
                  className="nav-link text-sm uppercase tracking-[0.18em]"
                >
                  {translate(link.key)}
                </a>
              ))}

              {/* Mobile theme toggle row */}
              <div className="flex items-center justify-between pt-3 border-t border-[var(--color-border)]">
                <span className="text-xs uppercase tracking-[0.12em] text-[var(--color-muted)]">
                  {theme === "dark" ? "Dark Mode" : "Light Mode"}
                </span>
                <button
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="flex items-center justify-center w-9 h-9 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-gold)] hover:border-[var(--color-gold)] transition-all"
                >
                  {theme === "dark" ? <SunIcon /> : <MoonIcon />}
                </button>
              </div>

              <div className="flex gap-3 pt-2 border-t border-[var(--color-border)]">
                <div className="flex gap-2 flex-1">
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="flex-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-xs uppercase tracking-[0.1em] text-[var(--color-text)] outline-none focus:border-[var(--color-gold)]/50"
                  >
                    {languageOptions.map((lang) => (
                      <option key={lang.code} value={lang.code}>{lang.label}</option>
                    ))}
                  </select>
                  <select
                    value={selectedCurrency}
                    onChange={(e) => setSelectedCurrency(e.target.value)}
                    className="flex-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-xs uppercase tracking-[0.1em] text-[var(--color-text)] outline-none focus:border-[var(--color-gold)]/50"
                  >
                    {currencyOptions.map((cur) => (
                      <option key={cur.code} value={cur.code}>{cur.symbol} — {cur.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2 border-t border-[var(--color-border)]">
                {user ? (
                  <>
                    <button
                      onClick={() => { navigate("/my-account"); setIsMenuOpen(false); }}
                      className="ghost-button flex-1 px-4 py-3 text-xs uppercase tracking-[0.18em]"
                    >
                      My Account
                    </button>
                    <button
                      onClick={() => { navigate("/my-bookings"); setIsMenuOpen(false); }}
                      className="ghost-button flex-1 px-4 py-3 text-xs uppercase tracking-[0.18em]"
                    >
                      {translate("myBookings")}
                    </button>
                    <UserButton />
                  </>
                ) : (
                  <>
                    <button onClick={openSignIn} className="ghost-button flex-1 px-4 py-3 text-xs uppercase tracking-[0.18em]">{translate("login")}</button>
                    <button onClick={openSignUp} className="gold-button flex-1 px-4 py-3 text-xs uppercase tracking-[0.18em]">{translate("signUp")}</button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};

export default Navbar;
