import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_STORAGE_KEY = 'smartstayx-theme';

const applyThemeToDom = (theme) => {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
  root.setAttribute('data-theme', theme);
};

const getInitialDashboardTheme = () => {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return document.documentElement.classList.contains('light') ? 'light' : 'dark';
};

const suppressTransitionsTemporarily = () => {
  if (typeof document === 'undefined') return;
  const style = document.createElement('style');
  style.appendChild(
    document.createTextNode(
      '*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}'
    )
  );
  document.head.appendChild(style);
  window.getComputedStyle(document.body);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      style.remove();
    });
  });
};

const ThemeToggle = ({ className = '' }) => {
  const [theme, setTheme] = useState(getInitialDashboardTheme);

  useEffect(() => {
    applyThemeToDom(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [theme]);

  const isDark = theme === 'dark';

  const handleToggle = () => {
    suppressTransitionsTemporarily();
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`press-scale inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-panel text-muted transition-colors hover:bg-sunken hover:text-adaptive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
};

export default ThemeToggle;
