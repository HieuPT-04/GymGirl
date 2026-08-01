import type { ReactNode } from 'react';

type Tone = 'berry' | 'success' | 'warning' | 'neutral';
const tones: Record<Tone, string> = {
  berry: 'border border-[#f1ccda] bg-[#fbeaf0] text-[#9f1948]',
  success: 'border border-[#cfe7dc] bg-[#e8f4ee] text-[#287358]',
  warning: 'border border-[#f4d8ce] bg-[#fff0e9] text-[#a04d3d]',
  neutral: 'border border-[#e2d9d5] bg-[#f3efed] text-[#6e6367]',
};

export function StatusBadge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[.03em] ${tones[tone]}`}>{children}</span>;
}
