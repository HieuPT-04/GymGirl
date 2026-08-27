import { CheckCircle2, ClipboardClock, Ruler, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Field, Select, Textarea } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import type { BodyMeasures } from '../types/admin';

const statusLabel = {
  PENDING: 'Chờ PT đo lại',
  SUBMITTED: 'Chờ Admin duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã trả lại',
} as const;

const statusTone = (status: keyof typeof statusLabel) =>
  status === 'APPROVED' ? 'success' : status === 'SUBMITTED' ? 'warning' : 'berry';

export function AssessmentsPage() {
  const { assessments, customers, packages, coaches, assignAssessmentCoach, approveAssessment, rejectAssessment } = useAdminStore();
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [processingAction, setProcessingAction] = useState<'assign' | 'reject' | 'approve' | null>(null);
  const selected = assessments.find((item) => item.id === selectedId) ?? assessments[0];

  useEffect(() => {
    if (!selectedId && assessments[0]) setSelectedId(assessments[0].id);
  }, [assessments, selectedId]);

  const runAction = async (action: 'assign' | 'reject' | 'approve', operation: () => Promise<unknown>) => {
    if (processingAction) return;
    setProcessingAction(action);
    try {
      await operation();
    } finally {
      setProcessingAction(null);
    }
  };
  useEffect(() => {
    const assessment = assessments.find((item) => item.id === selectedId) ?? assessments[0];
    setAssigneeId(assessment?.assignedCoachId ?? '');
  }, [assessments, selectedId]);

  if (!selected) {
    return <div className="space-y-6">
      <PageHeader eyebrow="ĐÁNH GIÁ CUỐI GÓI" title="Kết quả cuối chu kỳ" />
      <Surface className="grid min-h-72 place-items-center p-8 text-center">
        <div><ClipboardClock className="mx-auto text-[#c4b7bb]" size={34} /><h3 className="mt-4 font-extrabold">Chưa có khách cần đánh giá</h3><p className="mt-1 text-sm text-[#8b7e83]">Khách hoàn thành đủ số buổi của gói sẽ tự động xuất hiện tại đây.</p></div>
      </Surface>
    </div>;
  }

  const customer = customers.find((item) => item.id === selected.customerId);
  const selectedPackage = packages.find((item) => item.id === selected.packageId);
  const coach = coaches.find((item) => item.id === selected.assignedCoachId);
  const fields: Array<{ key: keyof BodyMeasures; label: string; unit: string }> = [
    { key: 'weight', label: 'Cân nặng', unit: 'kg' },
    { key: 'chest', label: 'Vòng ngực', unit: 'cm' },
    { key: 'waist', label: 'Vòng eo', unit: 'cm' },
    { key: 'hip', label: 'Vòng mông', unit: 'cm' },
  ];

  return <div className="space-y-6">
    <PageHeader eyebrow="ĐÁNH GIÁ CUỐI GÓI" title="Duyệt kết quả cuối chu kỳ" description="PT chịu trách nhiệm nhập số đo. Admin kiểm tra, duyệt hoặc trả lại kèm lý do." />
    <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
      <Surface className="h-fit p-4">
        <div className="flex items-center justify-between px-2 pb-4"><div><h3 className="font-bold">Danh sách đánh giá</h3><p className="mt-1 text-xs text-[#8b7e83]">Đồng bộ trực tiếp từ Backend</p></div><StatusBadge tone="berry">{assessments.filter((item) => item.status === 'SUBMITTED').length} chờ duyệt</StatusBadge></div>
        <div className="grid gap-2">{assessments.map((item) => {
          const person = customers.find((entry) => entry.id === item.customerId);
          const itemPackage = packages.find((entry) => entry.id === item.packageId);
          return <button key={item.id} onClick={() => { setSelectedId(item.id); setReason(item.status === 'REJECTED' ? item.nextStep ?? '' : ''); }} className={`rounded-2xl border p-4 text-left transition ${selected.id === item.id ? 'border-brand-500 bg-brand-50 shadow-[0_7px_20px_rgba(183,32,87,.08)]' : 'bg-white hover:bg-[#fbf8f7]'}`}>
            <div className="flex items-start justify-between gap-3"><div><strong>{person?.name ?? 'Khách hàng'}</strong><p className="mt-1 text-xs text-[#8b7e83]">{itemPackage ? `${itemPackage.completedSessions}/${itemPackage.totalSessions} buổi` : 'Đã hoàn tất gói'}</p></div><StatusBadge tone={statusTone(item.status)}>{statusLabel[item.status]}</StatusBadge></div>
          </button>;
        })}</div>
      </Surface>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b bg-[#251c21] p-6 text-white md:flex-row md:items-center md:justify-between">
          <div><p className="text-[10px] font-bold tracking-[.16em] text-[#ff866f]">PHIẾU ĐO CUỐI GÓI{selectedPackage ? ` · ${selectedPackage.totalSessions} BUỔI` : ''}</p><h3 className="mt-2 text-2xl font-bold">{customer?.name ?? 'Khách hàng'}</h3><p className="mt-1 text-sm text-white/55">{coach ? `PT thực hiện: ${coach.name}` : 'PT buổi cuối hoặc PT được Admin chỉ định'}</p></div>
          <StatusBadge tone={statusTone(selected.status)}>{statusLabel[selected.status]}</StatusBadge>
        </div>
        <div className="p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{fields.map(({ key, label, unit }) => {
            const start = selected.before[key];
            const end = selected.after?.[key];
            const delta = end === undefined ? null : end - start;
            return <div className="rounded-2xl border bg-[#fbf8f7] p-4" key={key}>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#817479]"><Ruler size={14} /> {label}</div>
              <p className="mt-3 text-xs text-[#95898d]">Đầu gói <strong className="text-ink">{start} {unit}</strong></p>
              {end === undefined ? <p className="mt-2 text-sm font-bold text-[#aa9da1]">Chưa có số đo cuối</p> : <><strong className="mt-1 block text-2xl">{end} {unit}</strong><small className={delta !== null && delta <= 0 ? 'text-emerald-700' : 'text-[#a85140]'}>{delta !== null && delta > 0 ? '+' : ''}{delta?.toFixed(1)} thay đổi</small></>}
            </div>;
          })}</div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border p-4"><p className="text-[10px] font-extrabold tracking-[.12em] text-[#8b7e83]">NHẬN XÉT CỦA PT</p><p className="mt-2 text-sm leading-6">{selected.summary || 'PT chưa gửi nhận xét.'}</p></div>
            <div className="rounded-2xl border p-4"><p className="text-[10px] font-extrabold tracking-[.12em] text-[#8b7e83]">TRẠNG THÁI XỬ LÝ</p><p className="mt-2 text-sm leading-6">{selected.status === 'APPROVED' ? 'Gói đã hoàn tất. Khách có thể xem kết quả và mua gói tiếp theo.' : selected.status === 'REJECTED' ? selected.nextStep : selected.status === 'SUBMITTED' ? 'Phiếu đã đủ số đo và đang chờ Admin kiểm tra.' : 'Đang chờ PT thực hiện phép đo cuối gói.'}</p></div>
          </div>

          {selected.status !== 'APPROVED' && <div className="mt-5 flex flex-col gap-3 rounded-2xl border bg-[#fbf8f7] p-4 sm:flex-row sm:items-end">
            <div className="flex-1"><Field label="PT phụ trách đo cuối gói"><Select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}><option value="">Chọn PT đang hoạt động</option>{coaches.filter((item) => item.status === 'ACTIVE').map((item) => <option key={item.id} value={item.id}>PT {item.name} · {item.employment === 'FULL_TIME' ? 'Full-time' : 'Part-time'}</option>)}</Select></Field></div>
            <Button variant="secondary" disabled={!assigneeId || assigneeId === selected.assignedCoachId || Boolean(processingAction)} loading={processingAction === 'assign'} loadingText="Đang giao phiếu…" onClick={() => void runAction('assign', () => assignAssessmentCoach(selected.id, assigneeId))}>Giao phiếu cho PT</Button>
          </div>}

          {selected.status === 'SUBMITTED' && <div className="mt-5 rounded-2xl border border-[#ecdeda] bg-[#fffaf8] p-4">
            <Field label="Lý do trả lại phiếu"><Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Chỉ nhập khi số đo hoặc nhận xét cần PT kiểm tra lại" /></Field>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={reason.trim().length < 5 || Boolean(processingAction)} loading={processingAction === 'reject'} loadingText="Đang trả phiếu…" onClick={() => void runAction('reject', () => rejectAssessment(selected.id, reason))}><RotateCcw size={16} /> Trả lại PT</Button>
              <Button disabled={Boolean(processingAction)} loading={processingAction === 'approve'} loadingText="Đang duyệt…" onClick={() => void runAction('approve', () => approveAssessment(selected.id))}><CheckCircle2 size={16} /> Duyệt & hoàn thành gói</Button>
            </div>
          </div>}
          {selected.status === 'APPROVED' && <div className="mt-5 flex justify-end"><StatusBadge tone="success">Kết quả đã sẵn sàng trên mobile</StatusBadge></div>}
        </div>
      </Surface>
    </div>
  </div>;
}
