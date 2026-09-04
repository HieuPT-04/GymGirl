import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRightLeft, CheckCircle2, Pencil, Search, UserPlus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Field, Input, SearchInput, Select, Textarea } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { apiErrorMessage, backend } from '../services/api';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta, type CustomerPackage } from '../types/admin';
import { packageUsageSummary } from '../utils/payments';

const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const packageStatusLabel: Record<CustomerPackage['status'], string> = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

export function PackageTransferPage() {
  const { customers, packages, settings, updatePackageTransferFee } = useAdminStore();
  const [query, setQuery] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [open, setOpen] = useState(false);
  const [targetMode, setTargetMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [targetCustomerId, setTargetCustomerId] = useState('');
  const [targetName, setTargetName] = useState('');
  const [targetPhone, setTargetPhone] = useState('');
  const [feeVnd, setFeeVnd] = useState(String(settings.packageTransferFeeVnd ?? 0));
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER'>('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [note, setNote] = useState('Khách không tiếp tục tập, pass gói còn lại cho người nhận mới');
  const [busy, setBusy] = useState(false);
  const [editingDefaultFee, setEditingDefaultFee] = useState(false);
  const [defaultFeeDraft, setDefaultFeeDraft] = useState(String(settings.packageTransferFeeVnd ?? 0));
  const [savingDefaultFee, setSavingDefaultFee] = useState(false);
  const customerById = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers]);
  const keyword = query.trim().toLocaleLowerCase('vi');
  const activeRemainingPackages = packages
    .filter((item) => ['ACTIVE', 'PAUSED'].includes(item.status) && item.completedSessions < item.totalSessions)
    .filter((item) => {
      const customer = customerById.get(item.customerId);
      const searchable = `${customer?.name ?? ''} ${customer?.phone ?? ''} ${customer?.code ?? ''} ${packageMeta[item.type]?.name ?? item.type}`.toLocaleLowerCase('vi');
      return !keyword || searchable.includes(keyword);
    })
    .sort((left, right) => right.purchasedAt.localeCompare(left.purchasedAt));
  const canTransferPackage = (item: CustomerPackage) => item.reservedSessions === 0;
  const transferablePackages = activeRemainingPackages.filter(canTransferPackage);
  const selectedPackage = packages.find((item) => item.id === selectedPackageId);
  const sourceCustomer = selectedPackage ? customerById.get(selectedPackage.customerId) : null;
  const currentPackageFor = (customerId: string) => packages.find((item) => item.customerId === customerId && ['ACTIVE', 'PAUSED', 'AWAITING_ASSESSMENT'].includes(item.status));
  const existingTargets = customers.filter((customer) => customer.status === 'ACTIVE' && customer.id !== selectedPackage?.customerId);
  const selectedTargetPackage = targetCustomerId ? currentPackageFor(targetCustomerId) : undefined;
  const targetPackageMismatch = Boolean(selectedPackage && selectedTargetPackage && selectedTargetPackage.type !== selectedPackage.type);
  const targetPackageMatched = Boolean(selectedPackage && selectedTargetPackage && selectedTargetPackage.type === selectedPackage.type);
  const canSubmit = Boolean(selectedPackage && note.trim() && Number(feeVnd) >= 0 && (targetMode === 'EXISTING' ? targetCustomerId : targetName.trim() && targetPhone.replace(/\D/g, '').length >= 9));

  const openTransfer = (packageId: string) => {
    const nextPackage = packages.find((item) => item.id === packageId);
    if (nextPackage && !canTransferPackage(nextPackage)) {
      toast.error('Gói này còn lịch sắp tới, cần xử lý lịch trước khi pass.');
      return;
    }
    setSelectedPackageId(packageId);
    setTargetCustomerId('');
    setTargetName('');
    setTargetPhone('');
    setFeeVnd(String(settings.packageTransferFeeVnd ?? 0));
    setPaymentReference('');
    setTargetMode('EXISTING');
    setOpen(true);
  };

  const submit = async () => {
    if (!selectedPackage || !canSubmit || busy) return;
    setBusy(true);
    try {
      await backend.transferCustomerPackage(selectedPackage.id, {
        targetCustomerId: targetMode === 'EXISTING' ? targetCustomerId : undefined,
        targetFullName: targetMode === 'NEW' ? targetName.trim() : undefined,
        targetPhone: targetMode === 'NEW' ? targetPhone.trim() : undefined,
        feeVnd: Number(feeVnd || 0),
        paymentMethod,
        paymentReference: paymentReference.trim() || undefined,
        note: note.trim(),
      });
      toast.success('Đã pass gói thành công');
      setOpen(false);
      window.setTimeout(() => window.location.reload(), 350);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const saveDefaultFee = async () => {
    if (savingDefaultFee) return;
    setSavingDefaultFee(true);
    try {
      const saved = await updatePackageTransferFee(Number(defaultFeeDraft || 0));
      if (saved) {
        setFeeVnd(defaultFeeDraft || '0');
        setEditingDefaultFee(false);
      }
    } finally {
      setSavingDefaultFee(false);
    }
  };

  return <div className="space-y-5">
    <PageHeader compact eyebrow="PASS GÓI KHÁCH HÀNG" title="Chuyển gói cho người khác" description="Dùng khi khách không tập nữa và muốn chuyển phần gói còn lại cho người nhận mới. Người nhận ngoài hệ thống sẽ được tạo tài khoản bằng số điện thoại." actions={<Button onClick={() => setOpen(true)}><ArrowRightLeft size={16} /> Pass gói</Button>} />
    <Surface className="grid gap-3 p-4 md:grid-cols-3">
      <article className="rounded-2xl bg-[#faf7f5] p-5"><p className="text-[10px] font-extrabold tracking-[.14em] text-[#95888d]">CÓ THỂ PASS</p><strong className="mt-2 block text-2xl">{transferablePackages.length}/{activeRemainingPackages.length}</strong><small className="text-[#897c81]">Gói còn buổi, không có lịch đang mở</small></article>
      <article className="rounded-2xl bg-[#faf7f5] p-5">
        <div className="flex items-start justify-between gap-3"><p className="text-[10px] font-extrabold tracking-[.14em] text-[#95888d]">PHÍ MẶC ĐỊNH</p><button className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-brand-600 shadow-sm" onClick={() => { setDefaultFeeDraft(String(settings.packageTransferFeeVnd ?? 0)); setEditingDefaultFee((value) => !value); }}><Pencil size={12} /> Chỉnh phí</button></div>
        {editingDefaultFee ? <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]"><Input inputMode="numeric" value={defaultFeeDraft} onChange={(event) => setDefaultFeeDraft(event.target.value.replace(/\D/g, ''))} placeholder="0" /><Button className="!min-h-10 !px-3" disabled={savingDefaultFee} onClick={() => void saveDefaultFee()}>{savingDefaultFee ? 'Lưu...' : 'Lưu'}</Button></div> : <strong className="mt-2 block text-2xl">{money(settings.packageTransferFeeVnd ?? 0)}</strong>}
        <small className="mt-2 block text-[#897c81]">Dùng làm phí gợi ý khi pass gói, từng lần vẫn sửa được.</small>
      </article>
      <article className="rounded-2xl bg-[#faf7f5] p-5"><p className="text-[10px] font-extrabold tracking-[.14em] text-[#95888d]">NGƯỜI NHẬN NGOÀI</p><strong className="mt-2 block text-2xl">Tự tạo</strong><small className="text-[#897c81]">Nhập tên + SĐT để tạo khách mới</small></article>
    </Surface>
    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b p-5 md:flex-row md:items-center md:justify-between">
        <div><h3 className="font-extrabold">Danh sách gói còn buổi</h3><p className="mt-1 text-[12px] text-[#897c81]">Hiện đủ khách còn gói. Gói có lịch sắp tới cần xử lý lịch trước khi pass.</p></div>
        <SearchInput className="md:w-80" value={query} onChange={(event) => setQuery(event.target.value)} onClear={() => setQuery('')} placeholder="Tìm tên, SĐT, mã khách..." />
      </div>
      <div className="grid gap-3 p-5 lg:grid-cols-2">{activeRemainingPackages.map((item) => {
        const customer = customerById.get(item.customerId);
        const usage = packageUsageSummary(item);
        const canTransfer = canTransferPackage(item);
        return <article className="rounded-2xl border border-[#e8ddd8] bg-white p-4" key={item.id}>
          <div className="flex items-start justify-between gap-3"><div><strong className="text-sm">{customer?.name}</strong><p className="mt-1 text-[11px] text-[#887b80]">{customer?.code} · {customer?.phone}</p></div><StatusBadge tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}>{packageStatusLabel[item.status]}</StatusBadge></div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[#faf7f5] p-3 text-center"><div><strong>{packageMeta[item.type]?.shortName}</strong><small className="block text-[#8d8085]">Loại gói</small></div><div><strong>{usage.remaining}</strong><small className="block text-[#8d8085]">Buổi còn</small></div><div><strong>{money(item.salePrice)}</strong><small className="block text-[#8d8085]">Giá mua</small></div></div>
          {!canTransfer ? <p className="mt-3 rounded-xl bg-[#fff0eb] px-3 py-2 text-[11px] font-bold text-[#a04d3d]">{usage.reserved} lịch sắp tới cần xử lý trước khi pass. Còn có thể đặt thêm {usage.available} buổi.</p> : null}
          <Button className="mt-4 w-full" disabled={!canTransfer} onClick={() => openTransfer(item.id)}><ArrowRightLeft size={15} /> {canTransfer ? 'Pass gói này' : 'Chưa thể pass'}</Button>
        </article>;
      })}</div>
      {!activeRemainingPackages.length ? <EmptyState title="Không có gói phù hợp" description="Thử đổi tìm kiếm hoặc kiểm tra khách còn buổi tập." /> : null}
    </Surface>

    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!busy) setOpen(nextOpen); }}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(680px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border bg-white p-6 shadow-2xl focus:outline-none"><Dialog.Close className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl hover:bg-[#f5efec]"><X size={17} /></Dialog.Close>
        <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">CHUYỂN QUYỀN GÓI</p><Dialog.Title className="mt-2 text-2xl font-extrabold">Pass gói cho người khác</Dialog.Title><Dialog.Description className="mt-2 text-xs leading-5 text-[#887b80]">Sau khi xác nhận, gói chuyển sang người nhận và người cũ không còn quyền dùng gói này.</Dialog.Description>
        <div className="mt-5 grid gap-4">
          <Field label="Gói nguồn">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9a8d92]" size={16} /><Select className="!mt-0 pl-9" value={selectedPackageId} onChange={(event) => setSelectedPackageId(event.target.value)}><option value="">Chọn gói cần pass</option>{transferablePackages.map((item) => { const customer = customerById.get(item.customerId); const usage = packageUsageSummary(item); return <option key={item.id} value={item.id}>{customer?.name} · {customer?.phone} · còn {usage.remaining} buổi</option>; })}</Select></div>
          </Field>
          {selectedPackage ? <div className="rounded-2xl bg-[#faf7f5] p-4 text-[12px] font-semibold text-[#65585d]"><CheckCircle2 className="mr-1 inline text-emerald-700" size={14} />Nguồn: {sourceCustomer?.name} · {packageMeta[selectedPackage.type]?.name} · còn {packageUsageSummary(selectedPackage).remaining} buổi</div> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            <button className={`rounded-2xl border p-4 text-left ${targetMode === 'EXISTING' ? 'border-brand-500 bg-brand-50' : 'border-[#e5dad5] bg-white'}`} onClick={() => setTargetMode('EXISTING')}><strong>Khách đã có tài khoản</strong><small className="mt-1 block text-[#887b80]">Nếu đang có gói cùng loại thì cộng dồn buổi.</small></button>
            <button className={`rounded-2xl border p-4 text-left ${targetMode === 'NEW' ? 'border-brand-500 bg-brand-50' : 'border-[#e5dad5] bg-white'}`} onClick={() => setTargetMode('NEW')}><strong><UserPlus className="mr-1 inline" size={15} />Người ngoài hệ thống</strong><small className="mt-1 block text-[#887b80]">Tạo khách mới bằng tên và SĐT.</small></button>
          </div>
          {targetMode === 'EXISTING' ? <Field label="Người nhận">
            <Select value={targetCustomerId} onChange={(event) => setTargetCustomerId(event.target.value)}><option value="">Chọn khách nhận gói</option>{existingTargets.map((customer) => {
              const currentPackage = currentPackageFor(customer.id);
              const label = currentPackage
                ? selectedPackage && currentPackage.type === selectedPackage.type
                  ? ` · đang có ${packageMeta[currentPackage.type]?.shortName} - sẽ cộng dồn`
                  : ` · đang có ${packageMeta[currentPackage.type]?.shortName}${selectedPackage ? ' - khác loại' : ''}`
                : ' · chưa có gói';
              return <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}{label}</option>;
            })}</Select>
            {!selectedPackage && targetCustomerId ? <p className="mt-2 rounded-xl bg-[#fff7ed] px-3 py-2 text-[11px] font-bold text-[#9a5b1f]">Chọn gói nguồn trước để hệ thống kiểm tra cùng loại hay khác loại.</p> : null}
            {targetPackageMatched ? <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">Người nhận đang có gói cùng loại. Hệ thống sẽ cộng thêm {packageUsageSummary(selectedPackage).remaining} buổi vào gói hiện tại.</p> : null}
            {targetPackageMismatch ? <p className="mt-2 rounded-xl bg-[#fff0eb] px-3 py-2 text-[11px] font-bold text-[#a04d3d]">Người nhận đang có gói khác loại. Chỉ cộng dồn được gói cùng loại; hãy chọn người khác hoặc dùng người ngoài hệ thống.</p> : null}
          </Field> : <div className="grid gap-4 sm:grid-cols-2"><Field label="Tên người nhận"><Input value={targetName} onChange={(event) => setTargetName(event.target.value)} placeholder="Nguyễn Văn A" /></Field><Field label="Số điện thoại"><Input inputMode="tel" value={targetPhone} onChange={(event) => setTargetPhone(event.target.value)} placeholder="090..." /></Field></div>}
          <div className="grid gap-4 sm:grid-cols-3"><Field label="Phí pass"><Input inputMode="numeric" value={feeVnd} onChange={(event) => setFeeVnd(event.target.value.replace(/\D/g, ''))} /></Field><Field label="Phương thức thu"><Select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as 'CASH' | 'BANK_TRANSFER')}><option value="CASH">Tiền mặt</option><option value="BANK_TRANSFER">Chuyển khoản</option></Select></Field><Field label="Mã giao dịch"><Input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Không bắt buộc" /></Field></div>
          <Field label="Ghi chú bắt buộc"><Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} /></Field>
        </div>
        <div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary" disabled={busy}>Hủy</Button></Dialog.Close><Button disabled={!canSubmit || targetPackageMismatch || busy} onClick={() => void submit()}>{busy ? 'Đang pass...' : 'Xác nhận pass gói'}</Button></div>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </div>;
}
