import {Moon, Sun} from 'lucide-react';
import {messages} from '../../i18n';
import {setTheme, useTheme} from './theme';

export function ThemeToggle() {
  const theme = useTheme();
  const label = messages('core').themeToggle[theme === 'light' ? 'toDark' : 'toLight'];
  const Icon = theme === 'light' ? Moon : Sun;
  return <button type="button" className="theme-toggle" aria-label={label} title={label}
    data-theme-active={theme} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
    <Icon size={18} aria-hidden="true" />
  </button>;
}
