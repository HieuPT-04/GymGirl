import { FileClock } from 'lucide-react';
import { useState } from 'react';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/FormField';
import { useAdminStore } from '../store/AdminStore';

export function AuditLogsPage() {
  const { auditLogs } = useAdminStore();
  const [search, setSearch] = useState('');
  const rows = auditLogs.filter((item) => `${item.actor} ${item.action} ${item.target} ${item.detail}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="space-y-6"><PageHeader eyebrow="NHẬT KÝ HỆ THỐNG" title="Lịch sử thay đổi" />
    <Surface><div className="border-b p-4"><SearchInput className="max-w-md" value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch('')} placeholder="Tìm theo người thao tác hoặc hành động" /></div><div className="divide-y">{rows.map((item) => <article className="grid gap-4 p-5 md:grid-cols-[170px_180px_1fr]" key={item.id}><div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500"><FileClock size={16} /></span><small className="pt-1 text-[#887b80]">{item.createdAt}</small></div><div><strong className="text-sm">{item.action}</strong><p className="mt-1 text-xs text-brand-500">{item.actor}</p></div><div><strong className="text-sm">{item.target}</strong><p className="mt-1 text-sm leading-6 text-[#7c6f74]">{item.detail}</p></div></article>)}</div></Surface>
  </div>;
}
