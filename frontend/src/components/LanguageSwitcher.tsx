import { Globe2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '../i18n';

export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <label className={`lang-switch ${className}`} aria-label={t('header.language')}>
      <Globe2 size={16} />
      <span>{t('header.language')}</span>
      <select
        value={i18n.language}
        onChange={e => i18n.changeLanguage(e.target.value)}
      >
        {SUPPORTED_LANGUAGES.map(l => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
    </label>
  );
}
