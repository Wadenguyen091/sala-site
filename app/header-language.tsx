'use client';

import { Asset } from './sections';
import './header-language.css';

export type HeaderLanguageValue = 'VN' | 'EN';

export function HeaderLanguage({
  value,
  onChange,
  tone = 'light',
}: {
  value: HeaderLanguageValue;
  onChange: (value: HeaderLanguageValue) => void;
  tone?: 'light' | 'dark';
}) {
  return (
    <details
      className="header-language"
      data-tone={tone}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}
    >
      <summary aria-label={`Ngôn ngữ: ${value}`}>
        {value}
        <Asset
          name={
            tone === 'dark'
              ? 'dev/header-language-chevron-dark.svg'
              : 'dev/menu-language-chevron.svg'
          }
          eager
        />
      </summary>
      <div className="header-language-options">
        {(['VN', 'EN'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={(event) => {
              onChange(option);
              const selector = event.currentTarget.closest('details');
              if (!selector) return;
              selector.open = false;
              selector.querySelector('summary')?.focus();
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </details>
  );
}
