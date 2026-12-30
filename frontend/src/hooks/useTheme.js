import { useEffect } from 'react';

const THEME_KEY = 'komiknesia-theme';

export function getStoredTheme() {
  return 'light';
}

export function applyTheme() {
  document.documentElement.classList.remove('dark');
}

export const useTheme = () => {
  useEffect(() => {
    localStorage.setItem(THEME_KEY, 'light');
    applyTheme();
  }, []);

  const toggleTheme = () => {};

  return { theme: 'light', toggleTheme };
};
