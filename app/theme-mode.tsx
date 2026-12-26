import { DesignSystemProvider, type ThemeMode, tokens } from "@wildchild/design-system";
import type { CSSProperties } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

const COOKIE_KEY = "ntm_theme_mode";

type ThemeModeContextValue = { mode: ThemeMode; setMode: (mode: ThemeMode) => void };

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

/** Reads the theme mode cookie so the server renders the chosen mode. */
export function readThemeCookie(cookieHeader: string | null): ThemeMode | null {
  const value = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_KEY}=`))
    ?.slice(COOKIE_KEY.length + 1);
  return value === "light" || value === "dark" ? value : null;
}

/**
 * A few of the design system's semantic colours (and its monospace font and corner) as CSS
 * variables, for app styles written in CSS (editor boxes, inline code) rather than through components.
 */
function surfaceVariables(mode: ThemeMode): CSSProperties {
  const color = tokens.semantic.default[mode].color;
  return {
    "--ds-page": color.background,
    "--ds-surface-lowest": color.surfaceContainerLowest,
    "--ds-outline-variant": color.outlineVariant,
    "--ds-on-surface-variant": color.onSurfaceVariant,
    "--ds-primary": color.primary,
    "--ds-secondary": color.secondary,
    "--ds-secondary-container": color.secondaryContainer,
    "--ds-warning": color.warning,
    "--ds-warning-container": color.warningContainer,
    "--ds-success": color.success,
    "--ds-success-container": color.successContainer,
    "--ds-error": color.error,
    "--ds-error-container": color.errorContainer,
    "--ds-info": color.info,
    "--ds-info-container": color.infoContainer,
    "--ds-surface-container": color.surfaceContainer,
    "--ds-surface-container-high": color.surfaceContainerHigh,
    "--ds-on-surface": color.onSurface,
    "--ds-monospace": tokens.primitives.typography.monospaceFontFamily,
    "--ds-corner": `${tokens.primitives.shape.corner.md}px`,
  } as CSSProperties;
}

/**
 * `persist`: remember the mode in the theme cookie (default). Error pages pass `false`: they show the
 * mode, they never choose it.
 */
export function AppThemeProvider({
  children,
  initialMode,
  persist = true,
}: {
  children: React.ReactNode;
  initialMode: ThemeMode;
  persist?: boolean;
}) {
  const [mode, setMode] = useState<ThemeMode>(initialMode);

  useEffect(() => {
    if (persist) document.cookie = `${COOKIE_KEY}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, [mode, persist]);

  const value = useMemo(() => ({ mode, setMode }), [mode]);

  return (
    <ThemeModeContext.Provider value={value}>
      <DesignSystemProvider mode={mode}>
        <div className="theme-vars" style={surfaceVariables(mode)}>
          {children}
        </div>
      </DesignSystemProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeModeContextValue {
  const context = useContext(ThemeModeContext);
  if (!context) throw new Error("useThemeMode must be used within AppThemeProvider.");
  return context;
}

/** Theme-aware UI that can also render in isolated tests and SSR fallbacks. */
export function useThemeModeOrLight(): ThemeModeContextValue {
  return useContext(ThemeModeContext) ?? { mode: "light", setMode: () => {} };
}
