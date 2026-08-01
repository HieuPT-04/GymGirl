import { Search, X } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const inputClass = 'mt-1.5 h-10 w-full rounded-xl border border-[#ddd2cd] bg-white px-3 text-[12px] font-semibold text-ink shadow-[0_2px_8px_rgba(54,35,41,.025)] outline-none transition placeholder:font-medium placeholder:text-[#aaa0a4] hover:border-[#cbbdb8] focus:border-brand-500 focus:ring-4 focus:ring-brand-500/8 disabled:cursor-not-allowed disabled:bg-[#f4efed] disabled:text-[#9b8e93]';

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return <label className="block text-[10px] font-extrabold uppercase tracking-[.08em] text-[#75686d]">{label}{children}{hint && !error ? <span className="mt-1 block normal-case tracking-normal text-[10px] font-medium text-[#9a8d92]">{hint}</span> : null}{error ? <span className="mt-1 block normal-case tracking-normal text-[10px] font-semibold text-red-600">{error}</span> : null}</label>;
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) { return <input className={`${inputClass} ${className}`} {...props} />; }
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) { return <select className={`${inputClass} ${className}`} {...props} />; }
export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className={`${inputClass} h-auto min-h-20 resize-y py-2.5 leading-5 ${className}`} {...props} />; }

export function SearchInput({ className = '', onClear, ...props }: InputHTMLAttributes<HTMLInputElement> & { onClear?: () => void }) {
  return <label className={`flex h-10 min-w-0 items-center gap-2 rounded-xl border border-[#ddd2cd] bg-white px-3 shadow-[0_2px_8px_rgba(54,35,41,.025)] transition hover:border-[#cbbdb8] focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/8 ${className}`}>
    <Search size={15} className="shrink-0 text-[#978b8f]" />
    <input className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#aaa0a4]" type="search" {...props} />
    {onClear && props.value ? <button type="button" aria-label="Xóa tìm kiếm" className="grid size-6 shrink-0 place-items-center rounded-lg text-[#9b8e93] transition hover:bg-[#f5efec] hover:text-ink" onClick={onClear}><X size={13} /></button> : null}
  </label>;
}
