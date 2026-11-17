export type ThemeId = "roxo" | "azul" | "laranja" | "escuro" | "verde" | "rosa";

export const THEMES: { id: ThemeId; label: string; swatch: string }[] = [
  { id: "roxo", label: "Roxo Moderno", swatch: "linear-gradient(135deg,#7025F5,#087BF5)" },
  { id: "azul", label: "Azul Digital", swatch: "linear-gradient(135deg,#087BF5,#3FB8F5)" },
  { id: "laranja", label: "Laranja Vibrante", swatch: "linear-gradient(135deg,#F2711C,#FFB23F)" },
  { id: "escuro", label: "Modo Escuro", swatch: "linear-gradient(135deg,#090D27,#2A1A6E)" },
  { id: "verde", label: "Verde Natureza", swatch: "linear-gradient(135deg,#1FAA59,#2EC4A6)" },
  { id: "rosa", label: "Rosa Elegante", swatch: "linear-gradient(135deg,#E8487F,#E36BD0)" },
];

const KEY = "zen_theme";

export interface ThemePrefs {
  theme: ThemeId;
  dark: boolean;
}

export function readThemePrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ThemePrefs;
  } catch {
    /* ignore */
  }
  return { theme: "roxo", dark: false };
}

export function applyTheme(prefs: ThemePrefs) {
  const root = document.documentElement;
  root.dataset["theme"] = prefs.theme === "escuro" ? "roxo" : prefs.theme;
  root.classList.toggle("dark", prefs.dark || prefs.theme === "escuro");
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

/** Inline script run before paint to avoid a theme flash. */
export const THEME_BOOT_SCRIPT = `try{var p=JSON.parse(localStorage.getItem('${KEY}')||'{}');var t=p['theme']||'roxo';document.documentElement.dataset.theme=t==='escuro'?'roxo':t;if(p.dark||t==='escuro')document.documentElement.classList.add('dark')}catch(e){}`;
