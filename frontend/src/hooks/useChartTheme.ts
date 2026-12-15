import { useTheme } from '@/context/ThemeContext';

/** Concrete colors for Recharts (SVG attributes cannot read Tailwind classes). */
export function useChartTheme() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return {
    income: dark ? '#34d399' : '#16a34a',
    expense: dark ? '#fb7185' : '#e11d48',
    accent: dark ? '#8b5cf6' : '#7c4dff',
    accent2: dark ? '#60a5fa' : '#3b82f6',
    grid: dark ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,40,0.08)',
    axis: dark ? '#71717a' : '#8b8b9a',
    cursor: dark ? 'rgba(255,255,255,0.04)' : 'rgba(24,24,40,0.04)',
  };
}
