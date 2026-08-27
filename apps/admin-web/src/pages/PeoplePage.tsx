import { Dumbbell, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Surface } from '../components/ui/PageHeader';
import { useAdminStore } from '../store/AdminStore';
import { CoachesPage } from './CoachesPage';
import { CustomersPage } from './CustomersPage';

type PeopleView = 'customers' | 'coaches';

export function PeoplePage() {
  const { customers, coaches } = useAdminStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeView: PeopleView = searchParams.get('view') === 'coaches'
    ? 'coaches'
    : 'customers';

  const selectView = (view: PeopleView) => {
    const next = new URLSearchParams();
    if (view === 'coaches') next.set('view', 'coaches');
    setSearchParams(next);
  };

  const tabs = [
    {
      id: 'customers' as const,
      label: 'Khách hàng',
      description: 'Hồ sơ, gói tập và quyền đặt lịch',
      count: customers.length,
      icon: Users,
    },
    {
      id: 'coaches' as const,
      label: 'Huấn luyện viên',
      description: 'Tài khoản, loại nhân sự và lịch PT',
      count: coaches.length,
      icon: Dumbbell,
    },
  ];

  return <div className="space-y-4">
    <Surface className="p-2">
      <div className="grid gap-2 sm:grid-cols-2" role="tablist" aria-label="Loại hồ sơ">
        {tabs.map(({ id, label, description, count, icon: Icon }) => {
          const active = activeView === id;
          return <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => selectView(id)}
            className={`flex min-h-[72px] items-center gap-3 rounded-2xl px-4 py-3 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 ${active
              ? 'bg-[#2b2025] text-white shadow-[0_10px_26px_rgba(43,32,37,.14)]'
              : 'text-[#6f6267] hover:bg-brand-50/60 hover:text-[#2b2025]'}`}
          >
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-500'}`}>
              <Icon size={18} strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[13px] font-extrabold">{label}</strong>
              <small className={`mt-0.5 block truncate text-[10px] ${active ? 'text-white/55' : 'text-[#91858a]'}`}>{description}</small>
            </span>
            <span className={`grid min-w-8 place-items-center rounded-lg px-2 py-1 text-[10px] font-extrabold tabular-nums ${active ? 'bg-white/10 text-white' : 'bg-[#f3eeec] text-[#776a6f]'}`}>{count}</span>
          </button>;
        })}
      </div>
    </Surface>

    <div role="tabpanel">
      {activeView === 'customers' ? <CustomersPage /> : <CoachesPage />}
    </div>
  </div>;
}
