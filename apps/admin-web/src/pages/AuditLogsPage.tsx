import { FileClock } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/FormField';
import { useAdminStore } from '../store/AdminStore';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: value, time: '' };
  return { date: dateFormatter.format(date), time: timeFormatter.format(date) };
}

function splitTarget(value: string) {
  const separatorIndex = value.indexOf(' · ');
  if (separatorIndex < 0) return { type: value, id: '' };
  return {
    type: value.slice(0, separatorIndex),
    id: value.slice(separatorIndex + 3),
  };
}

function formatDetail(value: string) {
  try {
    return { text: JSON.stringify(JSON.parse(value), null, 2), isJson: true };
  } catch {
    return { text: value, isJson: false };
  }
}

export function AuditLogsPage() {
  const { auditLogs } = useAdminStore();
  const [search, setSearch] = useState('');
  const normalizedSearch = search.trim().toLowerCase();
  const rows = auditLogs.filter((item) =>
    `${item.actor} ${item.action} ${item.target} ${item.detail}`.toLowerCase().includes(normalizedSearch),
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="NHẬT KÝ HỆ THỐNG" title="Lịch sử thay đổi" />

      <Surface className="overflow-hidden">
        <div className="border-b border-[#eee5e1] p-4 md:p-5">
          <SearchInput
            className="w-full md:max-w-lg"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Tìm theo người thao tác hoặc hành động"
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="Không tìm thấy nhật ký"
            description="Thử tìm bằng người thao tác, hành động hoặc đối tượng khác."
          />
        ) : (
          <div className="divide-y divide-[#eee5e1]">
            {rows.map((item) => {
              const timestamp = formatTimestamp(item.createdAt);
              const target = splitTarget(item.target);
              const detail = formatDetail(item.detail);

              return (
                <article
                  className="grid min-w-0 gap-4 px-4 py-5 md:px-5 lg:grid-cols-[180px_minmax(180px,0.75fr)_minmax(0,1.6fr)] lg:gap-6"
                  key={item.id}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500">
                      <FileClock size={17} />
                    </span>
                    <time className="min-w-0 pt-0.5" dateTime={item.createdAt}>
                      <span className="block text-sm font-semibold text-[#655a5e]">{timestamp.date}</span>
                      {timestamp.time ? <span className="mt-0.5 block text-xs text-[#978b8f]">{timestamp.time}</span> : null}
                    </time>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#9a8d92]">Hành động</p>
                    <strong className="mt-1.5 block min-w-0 text-sm leading-5 text-ink [overflow-wrap:anywhere]">
                      {item.action}
                    </strong>
                    <p className="mt-2 min-w-0 text-xs font-semibold text-brand-500 [overflow-wrap:anywhere]">{item.actor}</p>
                  </div>

                  <div className="min-w-0">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#9a8d92]">Đối tượng</p>
                      <div className="mt-1.5 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                        <strong className="text-sm text-ink">{target.type}</strong>
                        {target.id ? (
                          <code className="min-w-0 text-[11px] font-semibold text-[#887b80] [overflow-wrap:anywhere]">{target.id}</code>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 min-w-0 rounded-xl border border-[#eee5e1] bg-[#fcf9f7] px-3.5 py-3">
                      <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-[.12em] text-[#9a8d92]">Chi tiết</p>
                      {detail.isJson ? (
                        <pre className="m-0 whitespace-pre-wrap text-[11px] leading-5 text-[#6f6468] [overflow-wrap:anywhere]">{detail.text}</pre>
                      ) : (
                        <p className="min-w-0 text-sm leading-6 text-[#6f6468] [overflow-wrap:anywhere]">{detail.text}</p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Surface>
    </div>
  );
}
