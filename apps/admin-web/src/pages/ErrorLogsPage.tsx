import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, Bug, Clipboard, Gauge, RotateCw, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { SearchInput, Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import {
  apiErrorMessage,
  backend,
  type BackendErrorLogDetail,
  type BackendErrorLogListItem,
  type BackendPage,
  type BackendPerformanceLog,
} from '../services/api';

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;
const HTTP_METHODS = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const HTTP_STATUSES = ['ALL', '4xx', '5xx', '400', '401', '403', '404', '500'];
const DURATION_OPTIONS = [
  { label: '500ms+', value: 500 },
  { label: '1000ms+', value: 1000 },
  { label: '2000ms+', value: 2000 },
] as const;
const SEVERITY_OPTIONS = ['ALL', 'SLOW', 'WARNING', 'CRITICAL'] as const;
type SeverityFilter = (typeof SEVERITY_OPTIONS)[number];
type TabKey = 'errors' | 'performance';

// ─── Formatters ───────────────────────────────────────────────────────────────

function formatDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value));
}

/**
 * Format duration for display.
 * < 1000ms  → "620 ms"
 * >= 1000ms → "1.45 s"
 * >= 60000ms → "1m 5s"
 */
function formatDuration(durationMs: number): string {
  if (durationMs < 1000) return `${durationMs} ms`;
  if (durationMs < 60_000) return `${(durationMs / 1000).toFixed(2)} s`;
  const minutes = Math.floor(durationMs / 60_000);
  const seconds = Math.round((durationMs % 60_000) / 1000);
  return `${minutes}m ${seconds}s`;
}

function shortException(value: string) {
  return value.split('.').at(-1) ?? value;
}

// ─── Tone helpers ─────────────────────────────────────────────────────────────

function statusTone(status?: number | null) {
  if (!status) return 'border-[#e6dad5] bg-[#f6f0ed] text-[#73666b]';
  if (status >= 500) return 'border-[#f0b7b0] bg-[#fff0ed] text-[#b13e33]';
  if (status === 401 || status === 403) return 'border-[#f4c891] bg-[#fff7e8] text-[#9a5a12]';
  if (status >= 400) return 'border-[#f2d29b] bg-[#fff9ed] text-[#8a6415]';
  return 'border-[#cfe6d9] bg-[#edf9f2] text-[#32734c]';
}

function methodTone(method?: string | null) {
  if (method === 'DELETE') return 'border-[#f0b7b0] bg-[#fff0ed] text-[#a64538]';
  if (method === 'POST' || method === 'PUT' || method === 'PATCH')
    return 'border-[#efd8e1] bg-brand-50 text-brand-500';
  return 'border-[#ded4cf] bg-white text-[#64575c]';
}

function severityTone(severity: string) {
  if (severity === 'CRITICAL') return 'border-[#f0b7b0] bg-[#fff0ed] text-[#b13e33]';
  if (severity === 'WARNING') return 'border-[#f4c891] bg-[#fff7e8] text-[#9a5a12]';
  return 'border-[#ded4cf] bg-[#f6f0ed] text-[#64575c]'; // SLOW
}

function severityLabel(severity: string) {
  if (severity === 'CRITICAL') return 'Nghiêm trọng';
  if (severity === 'WARNING') return 'Cảnh báo';
  return 'Chậm';
}

// ─── Clipboard helper ─────────────────────────────────────────────────────────

async function copyText(value: string | null | undefined, label: string) {
  if (!value) return;
  await navigator.clipboard.writeText(value);
  toast.success(`Đã sao chép ${label}`);
}

// ─── Info block (reused in both detail dialogs) ───────────────────────────────

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#94878c]">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-[#33272b]">{value}</p>
    </div>
  );
}

// ─── Skeleton rows (shared loading UI) ───────────────────────────────────────

function SkeletonRows() {
  return (
    <div className="divide-y">
      {Array.from({ length: 5 }).map((_, index) => (
        <div className="grid gap-4 p-5 md:grid-cols-[180px_1fr_90px]" key={index}>
          <div className="h-10 animate-pulse rounded-xl bg-[#f1e9e6]" />
          <div className="h-14 animate-pulse rounded-xl bg-[#f1e9e6]" />
          <div className="h-8 animate-pulse rounded-xl bg-[#f1e9e6]" />
        </div>
      ))}
    </div>
  );
}

// ─── Pagination bar (shared) ──────────────────────────────────────────────────

function PaginationBar({
  data,
  loading,
  page,
  setPage,
  itemLabel,
}: {
  data: BackendPage<unknown>;
  loading: boolean;
  page: number;
  setPage: (updater: (prev: number) => number) => void;
  itemLabel: string;
}) {
  if (data.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-[#817479]">
      <span>
        Trang {data.number + 1}/{data.totalPages} · {data.totalElements.toLocaleString('vi-VN')} {itemLabel}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={data.first || loading} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          Trước
        </Button>
        <Button variant="secondary" disabled={data.last || loading} onClick={() => setPage((p) => p + 1)}>
          Sau
        </Button>
      </div>
    </div>
  );
}

// ─── ERROR DETAIL DIALOG ──────────────────────────────────────────────────────

function ErrorDetailDialog({
  id,
  onClose,
  onDeleted,
}: {
  id: string | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [detail, setDetail] = useState<BackendErrorLogDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    backend
      .errorLog(id)
      .then(setDetail)
      .catch((error) => toast.error(apiErrorMessage(error)))
      .finally(() => setLoading(false));
  }, [id]);

  const deleteLog = async () => {
    if (!id || !window.confirm('Bạn có chắc muốn xóa nhật ký lỗi này?')) return;
    setDeleting(true);
    try {
      await backend.deleteErrorLog(id);
      toast.success('Đã xóa nhật ký lỗi');
      onDeleted();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog.Root open={Boolean(id)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-[min(820px,100%)] overflow-y-auto bg-[#f8f4f2] shadow-[-22px_0_55px_rgba(35,24,29,.18)] focus:outline-none">
          <header className="sticky top-0 z-10 border-b border-[#e6dad5] bg-[#f8f4f2]/92 px-5 py-5 backdrop-blur-xl md:px-7">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fff0ed] text-[#b13e33]">
                <Bug size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">CHI TIẾT LỖI</p>
                <Dialog.Title className="mt-1 truncate text-2xl font-extrabold">
                  {detail ? shortException(detail.exceptionType) : 'Đang tải...'}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-[12px] text-[#887b80]">
                  Stack trace chỉ hiển thị cho tài khoản Admin.
                </Dialog.Description>
              </div>
              <Button variant="danger" disabled={deleting || loading} onClick={() => void deleteLog()}>
                <Trash2 size={15} /> Xóa log
              </Button>
              <Dialog.Close
                aria-label="Đóng chi tiết lỗi"
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#dfd4cf] bg-white text-[#75686d] shadow-sm transition hover:bg-brand-50 hover:text-brand-500"
              >
                <X size={18} />
              </Dialog.Close>
            </div>
          </header>
          <div className="space-y-5 p-5 md:p-7">
            {loading || !detail ? (
              <Surface className="p-8 text-center text-sm font-semibold text-[#817479]">Đang tải chi tiết lỗi...</Surface>
            ) : (
              <>
                <Surface className="grid gap-4 p-5 md:grid-cols-2">
                  <Info label="Exception" value={detail.exceptionType} />
                  <Info label="Status" value={`${detail.statusCode ?? 'N/A'} ${detail.statusCode && detail.statusCode >= 500 ? 'Internal Server Error' : ''}`} />
                  <Info label="Request" value={`${detail.requestMethod ?? 'N/A'} ${detail.requestPath ?? ''}`} />
                  <Info label="Thời gian" value={formatDate(detail.createdAt)} />
                  <div className="md:col-span-2">
                    <Info label="Message" value={detail.message ?? 'Không có message'} />
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#94878c]">Request ID</p>
                    <div className="mt-1 flex items-center gap-2 rounded-xl border border-[#e5dad5] bg-white px-3 py-2">
                      <code className="min-w-0 flex-1 truncate text-xs text-[#4c4045]">{detail.requestId ?? 'N/A'}</code>
                      {detail.requestId ? (
                        <button
                          aria-label="Sao chép request ID"
                          className="grid size-8 place-items-center rounded-lg text-[#83767b] hover:bg-[#f5efec]"
                          onClick={() => void copyText(detail.requestId, 'request ID')}
                        >
                          <Clipboard size={14} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </Surface>
                <Surface className="overflow-hidden">
                  <div className="flex items-center justify-between border-b px-5 py-3">
                    <strong className="text-sm">Stack trace</strong>
                    <Button
                      variant="secondary"
                      disabled={!detail.stackTrace}
                      onClick={() => void copyText(detail.stackTrace, 'stack trace')}
                    >
                      <Clipboard size={15} /> Sao chép
                    </Button>
                  </div>
                  <pre className="max-h-[52vh] overflow-auto bg-[#211a1e] p-5 text-[11px] leading-5 text-[#f7efec] [tab-size:2]">
                    {detail.stackTrace ?? 'Không có stack trace.'}
                  </pre>
                </Surface>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── PERFORMANCE DETAIL DIALOG ────────────────────────────────────────────────

function PerformanceDetailDialog({
  log,
  onClose,
}: {
  log: BackendPerformanceLog | null;
  onClose: () => void;
}) {
  const threshold = 500; // matches SLOW_METHOD_THRESHOLD_MS in backend
  const exceeded = log ? log.durationMs - threshold : 0;

  return (
    <Dialog.Root open={Boolean(log)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-[min(820px,100%)] overflow-y-auto bg-[#f8f4f2] shadow-[-22px_0_55px_rgba(35,24,29,.18)] focus:outline-none">
          <header className="sticky top-0 z-10 border-b border-[#e6dad5] bg-[#f8f4f2]/92 px-5 py-5 backdrop-blur-xl md:px-7">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fff7e8] text-[#9a5a12]">
                <Gauge size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">CHI TIẾT HIỆU NĂNG</p>
                <Dialog.Title className="mt-1 truncate text-2xl font-extrabold">
                  {log ? `${log.className}.${log.methodName}` : 'Đang tải...'}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-[12px] text-[#887b80]">
                  Thông tin thực thi từ PerformanceMonitoringAspect.
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Đóng chi tiết hiệu năng"
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#dfd4cf] bg-white text-[#75686d] shadow-sm transition hover:bg-brand-50 hover:text-brand-500"
              >
                <X size={18} />
              </Dialog.Close>
            </div>
          </header>
          {log ? (
            <div className="space-y-5 p-5 md:p-7">
              <Surface className="grid gap-4 p-5 md:grid-cols-2">
                <Info label="Class" value={log.className} />
                <Info label="Method" value={log.methodName} />
                <Info label="Thời gian thực thi" value={formatDuration(log.durationMs)} />
                <div>
                  <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#94878c]">Mức độ</p>
                  <span className={`mt-1 inline-block rounded-xl border px-3 py-1 text-xs font-black ${severityTone(log.severity)}`}>
                    {severityLabel(log.severity)}
                  </span>
                </div>
                <Info label="Ghi nhận lúc" value={formatDate(log.createdAt)} />
              </Surface>

              {/* Performance bar */}
              <Surface className="p-5">
                <p className="mb-4 text-[9px] font-extrabold uppercase tracking-[.14em] text-[#94878c]">Hiệu năng</p>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#33272b]">Thời gian thực thi</span>
                    <span className="font-black text-[#b13e33]">{formatDuration(log.durationMs)}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="relative h-3 overflow-hidden rounded-full bg-[#f1e9e6]">
                    <div
                      className={`h-full rounded-full transition-all ${log.severity === 'CRITICAL' ? 'bg-[#b13e33]' : log.severity === 'WARNING' ? 'bg-[#d97706]' : 'bg-brand-500'}`}
                      style={{ width: `${Math.min((log.durationMs / Math.max(log.durationMs * 1.2, 3000)) * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#887b80]">
                    <span>Ngưỡng cảnh báo: {threshold} ms</span>
                    {exceeded > 0 ? (
                      <span className="font-semibold text-[#b13e33]">Vượt ngưỡng: +{formatDuration(exceeded)}</span>
                    ) : null}
                  </div>
                </div>
              </Surface>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── ERROR LOG PANEL ──────────────────────────────────────────────────────────

function ErrorLogPanel() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [method, setMethod] = useState('ALL');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<BackendPage<BackendErrorLogListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const queryErrorId = searchParams.get('errorId');

  useEffect(() => {
    if (queryErrorId) setSelectedId(queryErrorId);
  }, [queryErrorId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => setPage(0), [debouncedSearch, status, method]);

  const params = useMemo(() => ({
    page,
    size: PAGE_SIZE,
    sort: 'createdAt,desc',
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(status !== 'ALL' ? { status } : {}),
    ...(method !== 'ALL' ? { method } : {}),
  }), [debouncedSearch, method, page, status]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await backend.errorLogs(params));
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = data?.content ?? [];

  return (
    <>
      <Surface>
        <div className="grid gap-3 border-b p-4 lg:grid-cols-[minmax(260px,1fr)_160px_160px_auto]">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Tìm exception, request ID, API..."
          />
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            {HTTP_STATUSES.map((item) => (
              <option key={item} value={item}>{item === 'ALL' ? 'Tất cả status' : item}</option>
            ))}
          </Select>
          <Select value={method} onChange={(event) => setMethod(event.target.value)}>
            {HTTP_METHODS.map((item) => (
              <option key={item} value={item}>{item === 'ALL' ? 'Method' : item}</option>
            ))}
          </Select>
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            <RotateCw size={15} /> Tải lại
          </Button>
        </div>

        {error ? (
          <div className="grid min-h-52 place-items-center p-8 text-center">
            <div>
              <strong className="text-lg">Không thể tải nhật ký lỗi.</strong>
              <p className="mt-2 text-sm text-[#8a7d82]">{error}</p>
              <Button className="mt-4" variant="secondary" onClick={() => void load()}>
                <RotateCw size={15} /> Thử lại
              </Button>
            </div>
          </div>
        ) : null}

        {!error && loading ? <SkeletonRows /> : null}

        {!error && !loading && !rows.length ? (
          <EmptyState title="✓ Không có lỗi hệ thống" description="Chưa ghi nhận lỗi nào trong khoảng thời gian này." />
        ) : null}

        {!error && !loading && rows.length ? (
          <div className="divide-y">
            {rows.map((item) => (
              <button
                className={`grid w-full gap-4 p-5 text-left transition hover:bg-brand-50/35 md:grid-cols-[190px_1fr_82px] ${item.id === selectedId ? 'bg-brand-50/50 ring-1 ring-inset ring-brand-100' : ''}`}
                key={item.id}
                onClick={() => setSelectedId(item.id)}
              >
                <div className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff0ed] text-[#b13e33]">
                    <AlertTriangle size={16} />
                  </span>
                  <small className="pt-1 text-[#887b80]">{formatDate(item.createdAt)}</small>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-lg border px-2 py-1 text-[9px] font-extrabold ${methodTone(item.requestMethod)}`}>
                      {item.requestMethod ?? 'N/A'}
                    </span>
                    <strong className="truncate text-sm">{shortException(item.exceptionType)}</strong>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#7c6f74]">{item.message ?? 'Không có message'}</p>
                  <div className="mt-2 flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#8a7d82]">
                    <code className="max-w-full truncate">{item.requestPath ?? 'N/A'}</code>
                    <span className="max-w-full truncate">Request ID: {item.requestId ?? 'N/A'}</span>
                  </div>
                </div>
                <div className="flex items-start justify-start md:justify-end">
                  <span className={`rounded-xl border px-3 py-1.5 text-xs font-black ${statusTone(item.statusCode)}`}>
                    {item.statusCode ?? 'N/A'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {!error && data && data.totalPages > 1 ? (
          <PaginationBar data={data} loading={loading} page={page} setPage={setPage} itemLabel="lỗi" />
        ) : null}
      </Surface>

      <ErrorDetailDialog
        id={selectedId}
        onClose={() => {
          setSelectedId(null);
          if (queryErrorId) setSearchParams({});
        }}
        onDeleted={() => {
          setSelectedId(null);
          if (queryErrorId) setSearchParams({});
          void load();
        }}
      />
    </>
  );
}

// ─── PERFORMANCE LOG PANEL ────────────────────────────────────────────────────

function PerformanceLogPanel() {
  const [search, setSearch] = useState('');
  const [minDurationMs, setMinDurationMs] = useState(500);
  const [severity, setSeverity] = useState<SeverityFilter>('ALL');
  const [sort, setSort] = useState('createdAt,desc');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<BackendPage<BackendPerformanceLog> | null>(null);
  const [loading, setLoading] = useState(false); // lazy: don't load until panel is visible
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<BackendPerformanceLog | null>(null);
  const hasFetched = useRef(false);

  // Reset page when filters change
  useEffect(() => setPage(0), [minDurationMs, severity, sort]);

  const params = useMemo(() => ({
    page,
    size: PAGE_SIZE,
    sort,
  }), [page, sort]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      let result: BackendPage<BackendPerformanceLog>;
      if (severity !== 'ALL') {
        // Severity endpoint doesn't accept minDurationMs — client-side filter applied below
        result = await backend.performanceLogsBySeverity(severity, params);
      } else {
        result = await backend.performanceLogs({ ...params, minDurationMs });
      }
      setData(result);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Fetch on first render and on any param change
    hasFetched.current = true;
    void load();
  }, [params, minDurationMs, severity]); // eslint-disable-line react-hooks/exhaustive-deps

  // Client-side search filter (backend has no search endpoint for performance logs)
  const rows = useMemo(() => {
    const all = data?.content ?? [];
    if (!search.trim()) return all;
    const q = search.trim().toLowerCase();
    return all.filter(
      (item) =>
        item.className.toLowerCase().includes(q) ||
        item.methodName.toLowerCase().includes(q),
    );
  }, [data, search]);

  // Summary computed only from current page — not system-wide
  const summary = useMemo(() => {
    const all = data?.content ?? [];
    if (!all.length) return null;
    const avg = all.reduce((sum, item) => sum + item.durationMs, 0) / all.length;
    const max = Math.max(...all.map((item) => item.durationMs));
    const critical = all.filter((item) => item.severity === 'CRITICAL').length;
    return { count: all.length, avg, max, critical };
  }, [data]);

  return (
    <>
      <Surface>
        {/* Filters */}
        <div className="grid gap-3 border-b p-4 lg:grid-cols-[minmax(220px,1fr)_150px_150px_150px_auto]">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Tìm class / method..."
          />
          <Select
            value={String(minDurationMs)}
            onChange={(event) => {
              setSeverity('ALL');
              setMinDurationMs(Number(event.target.value));
            }}
            disabled={severity !== 'ALL'}
          >
            {DURATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </Select>
          <Select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as SeverityFilter)}
          >
            {SEVERITY_OPTIONS.map((item) => (
              <option key={item} value={item}>{item === 'ALL' ? 'Tất cả mức độ' : severityLabel(item)}</option>
            ))}
          </Select>
          <Select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="createdAt,desc">Mới nhất</option>
            <option value="durationMs,desc">Chậm nhất</option>
          </Select>
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            <RotateCw size={15} /> Tải lại
          </Button>
        </div>

        {/* Summary bar (current page only) */}
        {!error && summary ? (
          <div className="grid grid-cols-2 gap-px border-b bg-[#e6dad5] sm:grid-cols-4">
            {[
              { label: 'Trong trang này', value: String(summary.count) },
              { label: 'Trung bình', value: formatDuration(Math.round(summary.avg)) },
              { label: 'Chậm nhất', value: formatDuration(summary.max) },
              { label: 'Nghiêm trọng', value: String(summary.critical) },
            ].map(({ label, value }) => (
              <div key={label} className="bg-[#f8f4f2] px-5 py-3 text-center">
                <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#94878c]">{label}</p>
                <p className="mt-1 text-lg font-black text-[#33272b]">{value}</p>
              </div>
            ))}
          </div>
        ) : null}

        {/* Severity disabled note */}
        {severity !== 'ALL' && (
          <p className="border-b bg-[#fff7e8] px-4 py-2 text-[11px] text-[#9a5a12]">
            Khi lọc theo mức độ, bộ lọc thời gian bị tắt (API severity không nhận minDurationMs).
          </p>
        )}

        {error ? (
          <div className="grid min-h-52 place-items-center p-8 text-center">
            <div>
              <strong className="text-lg">Không tải được dữ liệu hiệu năng.</strong>
              <p className="mt-2 text-sm text-[#8a7d82]">{error}</p>
              <Button className="mt-4" variant="secondary" onClick={() => void load()}>
                <RotateCw size={15} /> Thử lại
              </Button>
            </div>
          </div>
        ) : null}

        {!error && loading ? <SkeletonRows /> : null}

        {!error && !loading && !rows.length ? (
          <EmptyState
            title="✓ Không phát hiện API chậm"
            description={`Không có method nào vượt ngưỡng ${severity === 'ALL' ? formatDuration(minDurationMs) : `mức độ ${severityLabel(severity)}`} trong trang hiện tại.`}
          />
        ) : null}

        {!error && !loading && rows.length ? (
          <div className="divide-y">
            {rows.map((item) => (
              <button
                className={`grid w-full gap-4 p-5 text-left transition hover:bg-brand-50/35 md:grid-cols-[190px_1fr_auto] ${selectedLog?.id === item.id ? 'bg-brand-50/50 ring-1 ring-inset ring-brand-100' : ''}`}
                key={item.id}
                onClick={() => setSelectedLog(item)}
              >
                <div className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff7e8] text-[#9a5a12]">
                    <Gauge size={16} />
                  </span>
                  <small className="pt-1 text-[#887b80]">{formatDate(item.createdAt)}</small>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-sm text-[#33272b]">
                    {item.className}.<span className="text-brand-500">{item.methodName}</span>()
                  </p>
                  <p className="mt-1 text-xs text-[#887b80]">Thời gian thực thi</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-sm font-black text-[#33272b]">{formatDuration(item.durationMs)}</span>
                  <span className={`rounded-xl border px-3 py-1 text-[10px] font-black ${severityTone(item.severity)}`}>
                    {severityLabel(item.severity)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {!error && data && data.totalPages > 1 ? (
          <PaginationBar data={data} loading={loading} page={page} setPage={setPage} itemLabel="bản ghi" />
        ) : null}
      </Surface>

      <PerformanceDetailDialog log={selectedLog} onClose={() => setSelectedLog(null)} />
    </>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

export function ErrorLogsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('errors');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="GIÁM SÁT HỆ THỐNG"
        title="Giám sát hệ thống"
        description="Theo dõi lỗi và hiệu năng xử lý của hệ thống."
      />

      {/* Tab switcher */}
      <div className="flex gap-1 rounded-2xl border border-[#e6dad5] bg-[#f8f4f2] p-1 w-fit">
        <button
          onClick={() => setActiveTab('errors')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${activeTab === 'errors' ? 'bg-white shadow-sm text-[#33272b]' : 'text-[#887b80] hover:text-[#33272b]'}`}
        >
          <AlertTriangle size={15} />
          Lỗi hệ thống
        </button>
        <button
          onClick={() => setActiveTab('performance')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${activeTab === 'performance' ? 'bg-white shadow-sm text-[#33272b]' : 'text-[#887b80] hover:text-[#33272b]'}`}
        >
          <Gauge size={15} />
          Hiệu năng API
        </button>
      </div>

      {/* Panels — keep both mounted so state is preserved on tab switch */}
      <div className={activeTab === 'errors' ? 'block' : 'hidden'}>
        <ErrorLogPanel />
      </div>
      <div className={activeTab === 'performance' ? 'block' : 'hidden'}>
        <PerformanceLogPanel />
      </div>
    </div>
  );
}
