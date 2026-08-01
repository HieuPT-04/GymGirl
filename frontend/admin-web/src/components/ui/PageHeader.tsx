import type { ReactNode } from 'react';

export function PageHeader({ eyebrow, title, description, actions, compact = false }: { eyebrow: string; title: string; description?: string; actions?: ReactNode; compact?: boolean }) {
  return <header className={`relative flex flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/58 shadow-[0_10px_30px_rgba(55,35,40,.03)] backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between ${compact ? 'gap-3 px-5 py-4' : 'gap-4 px-5 py-5 md:px-6'}`}>
    <span className="absolute -right-12 -top-20 size-48 rounded-full bg-brand-100/40 blur-2xl" />
    <div className="max-w-3xl">
      <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">{eyebrow}</p>
      <h2 className={`font-extrabold tracking-[-.04em] text-ink ${compact ? 'mt-1 text-[24px] leading-tight md:text-[28px]' : 'mt-1.5 text-[28px] leading-tight md:text-[34px]'}`}>{title}</h2>
      {description ? <p className={`max-w-2xl text-[12px] text-[#786b71] ${compact ? 'mt-1.5 leading-5' : 'mt-2 leading-5'}`}>{description}</p> : null}
    </div>
    {actions ? <div className="relative flex flex-wrap gap-2">{actions}</div> : null}
  </header>;
}

export function Surface({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#e7ddd8] bg-gradient-to-b from-white to-[#fffdfc] shadow-[0_10px_30px_rgba(52,34,40,.045)] ${className}`}>{children}</section>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="grid min-h-52 place-items-center p-8 text-center"><div><strong className="text-lg">{title}</strong><p className="mt-2 text-sm text-[#8a7d82]">{description}</p></div></div>;
}
