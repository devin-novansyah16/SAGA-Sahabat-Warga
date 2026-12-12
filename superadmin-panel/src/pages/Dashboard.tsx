import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  CircleX,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  UserRound,
  UserPlus,
  X,
} from 'lucide-react';
import { ApiError, deleteAccount, getAccounts, getOverview, updateBookingStatus } from '../utils/api';
import type { Account, AccountType, Overview } from '../utils/api';

const accountTabs: { id: AccountType; label: string }[] = [
  { id: 'warga', label: 'Warga' },
  { id: 'admin', label: 'Admin RT/RW' },
  { id: 'superadmin', label: 'Super Admin' },
  { id: 'bookings', label: 'Booking fasilitas' },
  { id: 'memberships', label: 'Anggota komunitas' },
  { id: 'umkm', label: 'Profil UMKM' },
  { id: 'posts', label: 'Postingan forum' },
  { id: 'comments', label: 'Komentar forum' },
];

const statusLabel = (status: string) => {
  if (status === 'MENUNGGU') return 'Menunggu konfirmasi';
  if (status === 'DIKONFIRMASI') return 'Dikonfirmasi';
  if (status === 'DITOLAK') return 'Ditolak';
  if (status === 'DIBATALKAN') return 'Dibatalkan';
  if (status === 'AKTIF') return 'Aktif';
  return 'Terdaftar';
};

const statusStyle = (status: string) => status === 'MENUNGGU'
  ? 'bg-amber-50 text-amber-700'
  : status === 'DITOLAK'
    ? 'bg-rose-50 text-rose-700'
    : status === 'DIBATALKAN'
      ? 'bg-slate-100 text-slate-600'
      : 'bg-emerald-50 text-emerald-700';

const formatDate = (value: string) => new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
}).format(new Date(value));

const initials = (name: string) => name
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase() ?? '')
  .join('');

const Dashboard = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountType, setAccountType] = useState<AccountType>('warga');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState<number | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<string | null>(null);
  const pageSize = 10;

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    navigate('/');
  }, [navigate]);

  const handleRequestError = useCallback((reason: unknown) => {
    if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
      handleLogout();
      return;
    }
    setError(reason instanceof Error ? reason.message : 'Terjadi kesalahan saat memuat data.');
  }, [handleLogout]);

  useEffect(() => {
    if (!token) {
      navigate('/', { replace: true });
      return;
    }

    let active = true;
    setLoadingOverview(true);
    getOverview(token)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((reason: unknown) => {
        if (active) handleRequestError(reason);
      })
      .finally(() => {
        if (active) setLoadingOverview(false);
      });

    return () => {
      active = false;
    };
  }, [token, navigate, refreshKey, handleRequestError]);

  useEffect(() => {
    if (!token) return;

    let active = true;
    setLoadingAccounts(true);
    setError('');
    getAccounts(token, accountType, search, page, pageSize)
      .then((data) => {
        if (!active) return;
        setAccounts(data.items);
        setTotal(data.total);
      })
      .catch((reason: unknown) => {
        if (active) handleRequestError(reason);
      })
      .finally(() => {
        if (active) setLoadingAccounts(false);
      });

    return () => {
      active = false;
    };
  }, [token, accountType, search, page, refreshKey, handleRequestError]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const activeTab = useMemo(
    () => accountTabs.find((tab) => tab.id === accountType)?.label ?? 'Warga',
    [accountType],
  );

  const changeAccountType = (type: AccountType) => {
    setAccountType(type);
    setPage(1);
    setMobileMenuOpen(false);
  };

  const handleBookingDecision = async (account: Account, status: 'DIKONFIRMASI' | 'DITOLAK') => {
    if (!token || updatingBookingId !== null) return;
    const action = status === 'DIKONFIRMASI' ? 'mengonfirmasi' : 'menolak';
    if (!window.confirm(`Yakin ingin ${action} booking ${account.name} untuk ${account.detail}?`)) return;
    setUpdatingBookingId(account.id);
    setError('');
    try {
      await updateBookingStatus(token, account.id, status);
      setRefreshKey((key) => key + 1);
    } catch (reason) {
      handleRequestError(reason);
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const handleDeleteAccount = async (account: Account) => {
    const isAccountType = accountType === 'warga' || accountType === 'admin' || accountType === 'superadmin' || accountType === 'posts' || accountType === 'comments';
    if (!token || !isAccountType || deletingAccount) return;
    const isWarga = accountType === 'warga';
    const isPost = accountType === 'posts';
    const isComment = accountType === 'comments';
    const warning = isWarga
      ? `Hapus akun warga ${account.name} (${account.email})? Data booking, keanggotaan komunitas, postingan, komentar, dan profil UMKM milik akun ini juga akan dihapus.`
      : isPost
        ? `Hapus postingan ${account.detail}? Semua komentar dan tanda suka pada postingan ini juga akan dihapus.`
        : isComment
          ? `Hapus komentar ini? ${account.detail}`
          : `Hapus akun ${account.type} ${account.name} (${account.email})?`;
    if (!window.confirm(warning)) return;

    const key = `${accountType}-${account.id}`;
    setDeletingAccount(key);
    setError('');
    try {
      await deleteAccount(token, accountType as 'warga' | 'admin' | 'superadmin' | 'posts' | 'comments', account.id);
      if (accounts.length === 1 && page > 1) setPage((current) => current - 1);
      else setRefreshKey((current) => current + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Akun gagal dihapus.');
    } finally {
      setDeletingAccount(null);
    }
  };

  const stats = [
    {
      label: 'Total akun',
      value: overview?.total,
      caption: 'Semua jenis akun',
      icon: Users,
      iconStyle: 'bg-indigo-50 text-indigo-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Warga terdaftar',
      value: overview?.residents,
      caption: 'Akun warga di sistem',
      icon: UserRound,
      iconStyle: 'bg-emerald-50 text-emerald-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Admin wilayah',
      value: overview?.regionalAdmins,
      caption: 'Admin RT dan RW',
      icon: Building2,
      iconStyle: 'bg-amber-50 text-amber-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Super Admin',
      value: overview?.superAdmins,
      caption: 'Pengelola platform',
      icon: ShieldCheck,
      iconStyle: 'bg-violet-50 text-violet-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Pengajuan booking',
      value: overview?.bookings,
      caption: 'Semua permintaan fasilitas',
      icon: CalendarDays,
      iconStyle: 'bg-sky-50 text-sky-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Anggota komunitas',
      value: overview?.memberships,
      caption: 'Komunitas UMKM Warga',
      icon: Users,
      iconStyle: 'bg-fuchsia-50 text-fuchsia-600',
      valueStyle: 'text-slate-950',
    },
    {
      label: 'Profil UMKM',
      value: overview?.umkm,
      caption: 'Usaha warga terdaftar',
      icon: Building2,
      iconStyle: 'bg-orange-50 text-orange-600',
      valueStyle: 'text-slate-950',
    },
  ];

  const sidebar = (
    <>
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 px-6">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-400 text-slate-950">
            <ShieldCheck size={21} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-sm font-bold tracking-wide text-white">Sahabat Warga</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">ADMIN CONSOLE</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Tutup menu"
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <X size={20} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6">
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Menu utama</p>
        <a
          href="#overview"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-3 text-sm font-semibold text-white"
        >
          <LayoutDashboard size={18} className="text-emerald-300" />
          Ringkasan
        </a>
        <div className="mt-2 space-y-1">
          <button type="button" onClick={() => navigate('/facilities')} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-400 hover:bg-white/5 hover:text-white">
            <Building2 size={17} /> Kelola fasilitas
          </button>
          <button type="button" onClick={() => navigate('/regional-admins')} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-400 hover:bg-white/5 hover:text-white">
            <UserPlus size={17} /> Kelola Admin RT/RW
          </button>
        </div>

        <p className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Data sistem</p>
        <div className="space-y-1">
          {accountTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => changeAccountType(tab.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                accountType === tab.id
                  ? 'bg-emerald-400/15 font-semibold text-emerald-200'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${accountType === tab.id ? 'bg-emerald-300' : 'bg-slate-600'}`} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-auto shrink-0 border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-slate-700 text-xs font-bold text-white">SA</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">Super Admin</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Pengelola sistem</p>
          </div>
          <ChevronDown size={15} className="text-slate-500" />
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
        >
          <LogOut size={17} />
          Keluar
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Tutup menu"
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[258px] flex-col overflow-hidden bg-[#111b2d] lg:flex">
        {sidebar}
      </aside>
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col overflow-hidden bg-[#111b2d] shadow-2xl transition-transform lg:hidden ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {sidebar}
      </aside>

      <main className="lg:pl-[258px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Buka menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu size={19} />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-400">Sahabat Warga / Admin</p>
              <h1 className="mt-0.5 text-base font-bold text-slate-900 md:text-lg">Dashboard</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <RefreshCw size={15} className={loadingOverview || loadingAccounts ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Perbarui</span>
            </button>
            <div className="hidden h-9 w-9 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 sm:grid">SA</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1440px] px-4 py-7 md:px-8 md:py-9">
          <section id="overview" className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Ringkasan sistem
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 md:text-[30px]">Selamat datang, Admin</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Pantau akun warga dan pengelola wilayah yang terdaftar di Sahabat Warga.</p>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Data langsung dari database
            </div>
          </section>

          {error && (
            <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <span>{error}</span>
              <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="font-semibold underline">Coba lagi</button>
            </div>
          )}

          <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <article key={stat.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,0.025)] md:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-500">{stat.label}</p>
                      <p className={`mt-4 text-3xl font-bold tracking-tight ${stat.valueStyle}`}>
                        {loadingOverview && stat.value === undefined ? <span className="text-slate-300">—</span> : (stat.value ?? 0).toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className={`grid h-11 w-11 place-items-center rounded-xl ${stat.iconStyle}`}><Icon size={20} /></div>
                  </div>
                  <p className="mt-3 text-xs text-slate-400">{stat.caption}</p>
                </article>
              );
            })}
          </section>

          <section id="accounts" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.025)]">
            <div className="border-b border-slate-100 px-5 py-5 md:px-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Data warga dan aktivitas</h3>
                  <p className="mt-1 text-sm text-slate-500">Periksa akun, pengajuan fasilitas, dan keanggotaan komunitas.</p>
                </div>
                <div className="relative w-full lg:max-w-[300px]">
                  <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                    placeholder="Cari nama, email, fasilitas..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:ring-4 focus:ring-emerald-50"
                  />
                </div>
              </div>

              <div className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-100">
                {accountTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => changeAccountType(tab.id)}
                    className={`relative shrink-0 px-4 py-3 text-sm font-semibold transition ${accountType === tab.id ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    {tab.label}
                    {accountType === tab.id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-emerald-500" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-5 py-4 md:px-6">
              <div>
                <p className="text-sm font-semibold text-slate-800">{activeTab}</p>
                <p className="mt-0.5 text-xs text-slate-400">{total.toLocaleString('id-ID')} data ditemukan</p>
              </div>
              <div className="hidden items-center gap-1.5 text-xs font-medium text-slate-400 sm:flex">
                <ArrowDownUp size={14} /> Terbaru
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
                    <th className="px-6 py-3.5">Nama</th>
                    <th className="px-6 py-3.5">Kontak</th>
                    <th className="px-6 py-3.5">Peran / rincian</th>
                    <th className="px-6 py-3.5">Tanggal daftar</th>
                    <th className="px-6 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingAccounts ? (
                    Array.from({ length: 5 }).map((_, index) => (
                      <tr key={index}>
                        {Array.from({ length: 5 }).map((__, cell) => (
                          <td key={cell} className="px-6 py-5"><div className="h-4 w-28 animate-pulse rounded bg-slate-100" /></td>
                        ))}
                      </tr>
                    ))
                  ) : accounts.length > 0 ? accounts.map((account) => (
                    <tr key={`${account.type}-${account.id}`} className="transition hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700">
                            {initials(account.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">{account.name}</p>
                            <p className="mt-0.5 truncate text-xs text-slate-400">{account.detail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-slate-700">{account.email}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{account.phone || 'Nomor belum diisi'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{account.type}</span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-500">{formatDate(account.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(account.status)}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${account.status === 'MENUNGGU' ? 'bg-amber-500' : account.status === 'DITOLAK' ? 'bg-rose-500' : account.status === 'DIBATALKAN' ? 'bg-slate-500' : 'bg-emerald-500'}`} /> {statusLabel(account.status)}
                          </span>
                          {accountType === 'bookings' && account.status === 'MENUNGGU' && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={updatingBookingId !== null}
                                onClick={() => void handleBookingDecision(account, 'DIKONFIRMASI')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                              >
                                <Check size={13} /> Konfirmasi
                              </button>
                              <button
                                type="button"
                                disabled={updatingBookingId !== null}
                                onClick={() => void handleBookingDecision(account, 'DITOLAK')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-wait disabled:opacity-60"
                              >
                                <CircleX size={13} /> Tolak
                              </button>
                            </div>
                          )}
                          {(accountType === 'warga' || accountType === 'admin' || accountType === 'superadmin' || accountType === 'posts' || accountType === 'comments') && (
                            <button
                              type="button"
                              disabled={deletingAccount !== null}
                              onClick={() => void handleDeleteAccount(account)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-50"
                            >
                              <Trash2 size={13} /> {deletingAccount === `${accountType}-${account.id}` ? 'Menghapus…' : accountType === 'posts' || accountType === 'comments' ? 'Hapus konten' : 'Hapus akun'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-14 text-center">
                        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400"><CircleHelp size={22} /></div>
                        <p className="text-sm font-semibold text-slate-700">Data belum tersedia</p>
                        <p className="mt-1 text-xs text-slate-400">Coba ubah kata pencarian atau pilih kategori lain.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <p className="text-xs text-slate-400">
                Menampilkan {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} dari {total.toLocaleString('id-ID')} akun
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loadingAccounts}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft size={14} /> Sebelumnya
                </button>
                <span className="px-2 text-xs font-medium text-slate-500">{page} / {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages || loadingAccounts}
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Berikutnya <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </section>

          <footer className="py-7 text-center text-xs text-slate-400">Sahabat Warga Admin Console · Data akun bersifat rahasia</footer>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
