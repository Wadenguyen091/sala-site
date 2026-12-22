import type { ComponentPropsWithoutRef } from 'react';
import { Asset } from './sections';
import './sala-primary-button.css';

type SalaPrimaryButtonProps = ComponentPropsWithoutRef<'button'> & {
  loading?: boolean;
};

export function SalaPrimaryButton({
  children,
  className = '',
  disabled,
  loading = false,
  type = 'button',
  ...props
}: SalaPrimaryButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`sala-primary-button ${className}`.trim()}
      aria-busy={loading || undefined}
      disabled={loading || disabled}
    >
      <span className="sala-primary-button-content">
        <Asset
          className="sala-primary-button-arrow"
          name="dev/register-cta-chevron.svg"
        />
        {children}
        <Asset
          className="sala-primary-button-arrow"
          name="dev/register-cta-chevron.svg"
        />
      </span>
      {loading && (
        <Asset
          className="sala-primary-button-spinner"
          name="dev/sala-primary-spinner.svg"
        />
      )}
    </button>
  );
}
