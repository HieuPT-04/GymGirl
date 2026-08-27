import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'border border-[#ad194c] bg-gradient-to-b from-[#c42760] to-[#ad194c] text-white shadow-[0_10px_24px_rgba(183,32,87,.2)] hover:-translate-y-0.5 hover:shadow-[0_13px_28px_rgba(183,32,87,.25)]',
  secondary: 'border border-[#dfd4cf] bg-white text-[#33272b] shadow-[0_4px_12px_rgba(52,34,40,.04)] hover:-translate-y-0.5 hover:border-[#cdbfba] hover:bg-[#fffafb]',
  ghost: 'border border-transparent bg-transparent text-[#6f6267] hover:bg-[#f1e9e6] hover:text-[#35282d]',
  danger: 'border border-[#f5d8d1] bg-[#fff0ed] text-[#a64538] hover:-translate-y-0.5 hover:bg-[#ffe5df]',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  children: ReactNode;
  loading?: boolean;
  loadingText?: string;
};

export function Button({ variant = 'primary', className = '', children, loading = false, loadingText, disabled, ...props }: ButtonProps) {
  return <button
    aria-busy={loading}
    className={`inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-[12px] font-extrabold tracking-[-.01em] transition duration-200 disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-45 ${variants[variant]} ${className}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading ? <LoaderCircle className="animate-spin" size={15} aria-hidden="true" /> : null}
    {loading && loadingText ? loadingText : children}
  </button>;
}
