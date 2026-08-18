import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getConfig, setTheme as persistTheme } from '../services/config';
import type { AppTheme } from './types';

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => Promise<void>;
}

const DEFAULT_THEME: AppTheme = 'watercolor';
const THEME_BOOT_TIMEOUT_MS = 800;
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function applyTheme(theme: AppTheme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
}

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<AppTheme>(DEFAULT_THEME);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    applyTheme(DEFAULT_THEME);

    const bootTimeout = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, THEME_BOOT_TIMEOUT_MS);

    void getConfig()
      .then((config) => {
        if (cancelled) return;
        applyTheme(config.theme);
        setThemeState(config.theme);
      })
      .catch(() => {
        if (cancelled) return;
        applyTheme(DEFAULT_THEME);
        setThemeState(DEFAULT_THEME);
      })
      .finally(() => {
        window.clearTimeout(bootTimeout);
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(bootTimeout);
    };
  }, []);

  const setTheme = useCallback(
    async (nextTheme: AppTheme) => {
      if (nextTheme === theme) return;

      const previousTheme = theme;
      applyTheme(nextTheme);
      setThemeState(nextTheme);

      try {
        await persistTheme(nextTheme);
      } catch (error) {
        applyTheme(previousTheme);
        setThemeState(previousTheme);
        throw error;
      }
    },
    [theme]
  );

  const value = useMemo(() => ({ theme, setTheme }), [setTheme, theme]);

  if (!ready) {
    return <div className="theme-boot-surface" role="status" aria-label="正在加载应用外观" />;
  }

  return (
    <ThemeContext.Provider value={value}>
      <div className="app-theme-surface">{children}</div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
