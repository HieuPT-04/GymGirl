import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button';

export function ConfirmDialog({ trigger, title, description, confirmLabel = 'Xác nhận', onConfirm }: { trigger: ReactNode; title: string; description: string; confirmLabel?: string; onConfirm: () => void }) {
  return <Dialog.Root><Dialog.Trigger asChild>{trigger}</Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-[#211a1e]/45 backdrop-blur-[2px]" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#e7ddd9] bg-white p-6 shadow-2xl"><Dialog.Close className="absolute right-4 top-4 rounded-lg p-1 text-[#8a7d82] hover:bg-[#f5efec]"><X size={18} /></Dialog.Close><Dialog.Title className="pr-8 text-xl font-bold text-[#271e22]">{title}</Dialog.Title><Dialog.Description className="mt-2 text-sm leading-6 text-[#7d7075]">{description}</Dialog.Description><div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Quay lại</Button></Dialog.Close><Dialog.Close asChild><Button onClick={onConfirm}>{confirmLabel}</Button></Dialog.Close></div></Dialog.Content></Dialog.Portal></Dialog.Root>;
}
