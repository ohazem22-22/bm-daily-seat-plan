import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  OctagonAlert,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import { MetaResponse, UploadResponse } from '../../shared/types';
import { apiUrl } from '../utils/apiClient';
import { formatUpdatedAt } from '../utils/formatters';
import { ParsedSeatPlanResult, parseSeatPlanFile } from '../utils/seatPlanParser';

const SESSION_PWD_KEY = 'cc_seat_plan_admin_pwd';

export function AdminPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [password, setPassword] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_PWD_KEY) || '';
    } catch {
      return '';
    }
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [meta, setMeta] = useState<MetaResponse | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedPlan, setParsedPlan] = useState<ParsedSeatPlanResult | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishSuccess, setPublishSuccess] = useState<{
    count: number;
    date: string;
    updatedAt: string;
  } | null>(null);

  const fetchMeta = async () => {
    try {
      const res = await fetch(apiUrl('/api/meta'));
      if (res.ok) {
        const data = (await res.json()) as MetaResponse;
        setMeta(data);
      }
    } catch {
      // Ignore transient meta load failure
    }
  };

  useEffect(() => {
    void fetchMeta();

    if (password) {
      setAuthChecking(true);
      fetch(apiUrl('/api/auth'), {
        method: 'POST',
        headers: { 'x-admin-password': password },
      })
        .then((res) => {
          if (res.ok) {
            setIsAuthenticated(true);
          } else {
            setPassword('');
            try {
              sessionStorage.removeItem(SESSION_PWD_KEY);
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {
          // keep locked if unreachable
        })
        .finally(() => setAuthChecking(false));
    }
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const candidate = passwordInput;
    if (!candidate) {
      setAuthError('يرجى إدخال كلمة مرور الإدارة');
      return;
    }

    setAuthChecking(true);
    setAuthError(null);
    try {
      const res = await fetch(apiUrl('/api/auth'), {
        method: 'POST',
        headers: { 'x-admin-password': candidate },
      });
      const data = (await res.json()) as { ok: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'كلمة المرور غير صحيحة');
        return;
      }

      setPassword(candidate);
      setIsAuthenticated(true);
      setPasswordInput('');
      try {
        sessionStorage.setItem(SESSION_PWD_KEY, candidate);
      } catch {
        // ignore storage restrictions
      }
    } catch {
      setAuthError('تعذر الاتصال بالخادم للتحقق من كلمة المرور');
    } finally {
      setAuthChecking(false);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPassword('');
    setPasswordInput('');
    setParsedPlan(null);
    setSelectedFileName(null);
    setPublishSuccess(null);
    try {
      sessionStorage.removeItem(SESSION_PWD_KEY);
    } catch {
      // ignore
    }
  };

  const processFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls') && !lowerName.endsWith('.csv')) {
      setParseError('صيغة الملف غير مدعومة. يرجى رفع ملف .xlsx أو .xls أو .csv');
      setParsedPlan(null);
      setSelectedFileName(null);
      return;
    }

    setParsing(true);
    setParseError(null);
    setPublishError(null);
    setPublishSuccess(null);
    setSelectedFileName(file.name);

    try {
      const result = await parseSeatPlanFile(file);
      setParsedPlan(result);
    } catch (err) {
      setParsedPlan(null);
      setParseError((err as Error).message || 'تعذر قراءة الملف. تأكد من تنسيق الأعمدة.');
    } finally {
      setParsing(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleResetFile = () => {
    setParsedPlan(null);
    setSelectedFileName(null);
    setParseError(null);
    setPublishError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePublish = async () => {
    if (!parsedPlan || !password) return;

    setPublishing(true);
    setPublishError(null);
    setPublishSuccess(null);

    try {
      const res = await fetch(apiUrl('/api/upload'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({
          date: parsedPlan.date,
          rows: parsedPlan.rows,
        }),
      });

      const data = (await res.json()) as UploadResponse;

      if (res.status === 401) {
        setIsAuthenticated(false);
        setPassword('');
        setAuthError('انتهت صلاحية الجلسة أو كلمة المرور غير صحيحة. يرجى تسجيل الدخول مجدداً.');
        return;
      }

      if (!res.ok || !data.ok) {
        setPublishError(data.error || 'فشل نشر Daily Seat Plan، يرجى المحاولة مرة أخرى');
        return;
      }

      setPublishSuccess({
        count: data.count ?? parsedPlan.totalAgents,
        date: data.date ?? parsedPlan.date,
        updatedAt: data.updatedAt ?? new Date().toISOString(),
      });
      await fetchMeta();
    } catch {
      setPublishError('تعذر الاتصال بالخادم أثناء نشر Daily Seat Plan');
    } finally {
      setPublishing(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-4">
        <div className="rounded-2xl border border-[#E7E0DD] bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bm-burgundy-soft text-bm-burgundy">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#1E1919]">دخول المشرف (Admin)</h2>
              <p className="text-xs text-[#6E6060]">
                رفع وتحديث <span className="ltr-isolate font-semibold">Daily Seat Plan</span> محمي بكلمة مرور
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-semibold text-[#3C3333]"
              >
                كلمة مرور الإدارة
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="أدخل كلمة المرور..."
                  className="ltr-isolate w-full rounded-xl border border-[#D8CECB] bg-[#FAF7F6] px-4 py-3 pl-11 text-left text-base text-[#1E1919] focus:border-bm-burgundy focus:bg-white focus:outline-none focus:ring-4 focus:ring-bm-burgundy/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8D7F7F] hover:text-[#3C3333]"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 sm:text-sm">
                <OctagonAlert className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authChecking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-bm-burgundy px-5 py-3 text-sm font-bold text-white shadow-sm shadow-bm-burgundy/25 transition hover:bg-bm-burgundy-dark disabled:opacity-60"
            >
              {authChecking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري التحقق...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>دخول إلى لوحة الرفع</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Admin Top Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E0DD] bg-white p-4 shadow-xs sm:px-5">
        <div>
          <h2 className="text-lg font-bold text-[#1E1919]">
            إدارة <span className="ltr-isolate text-bm-burgundy">Daily Seat Plan</span>
          </h2>
          <p className="text-xs text-[#6E6060]">
            {meta?.date ? (
              <>
                البيانات الحالية:{' '}
                <span className="font-mono-ltr font-bold text-[#1E1919]">{meta.date}</span> •{' '}
                <span>{meta.totalAgents} موظف</span> • آخر تحديث:{' '}
                <span>{formatUpdatedAt(meta.updatedAt)}</span>
              </>
            ) : (
              'لا يوجد Daily Seat Plan منشور حالياً'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0DD] bg-[#FAF7F6] px-3 py-2 text-xs font-semibold text-[#3C3333] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </section>

      {/* Success Banner */}
      {publishSuccess && (
        <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <h3 className="text-base font-bold text-emerald-950">
                  تم نشر <span className="ltr-isolate">Daily Seat Plan</span> بنجاح!
                </h3>
                <p className="mt-0.5 text-sm text-emerald-800">
                  التاريخ:{' '}
                  <span className="font-mono-ltr font-bold">{publishSuccess.date}</span> — عدد
                  الموظفين المنشور:{' '}
                  <span className="font-bold">{publishSuccess.count}</span> موظف
                </p>
              </div>
            </div>

            <Link
              to="/"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-800"
            >
              <span>افتح صفحة البحث</span>
              <ArrowRight className="h-4 w-4 rotate-180" />
            </Link>
          </div>
        </section>
      )}

      {/* Drag & Drop File Upload */}
      <section className="rounded-2xl border border-[#E7E0DD] bg-white p-4 shadow-sm sm:p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition ${
            isDragging
              ? 'border-bm-burgundy bg-bm-burgundy-soft'
              : 'border-[#D8CECB] bg-[#FAF7F6]/70 hover:border-bm-burgundy hover:bg-bm-burgundy-soft/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
            }}
          />

          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-bm-burgundy-soft text-bm-burgundy">
            {parsing ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : (
              <UploadCloud className="h-7 w-7" />
            )}
          </div>

          <h3 className="text-base font-bold text-[#1E1919]">
            اسحب ملف <span className="ltr-isolate text-bm-burgundy">Daily Seat Plan</span> وأفلته
            هنا، أو اضغط للاختيار
          </h3>
          <p className="mt-1 text-xs text-[#6E6060] sm:text-sm">
            يدعم ملفات <span className="font-mono-ltr font-semibold">.xlsx</span> و{' '}
            <span className="font-mono-ltr font-semibold">.xls</span> و{' '}
            <span className="font-mono-ltr font-semibold">.csv</span> (تتم المعالجة محلياً قبل النشر)
          </p>

          {selectedFileName && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-bm-burgundy-border bg-white px-3.5 py-2 text-xs font-semibold text-[#1E1919] shadow-2xs"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span className="ltr-isolate">{selectedFileName}</span>
              <button
                type="button"
                onClick={handleResetFile}
                className="mr-1 rounded-md p-1 text-[#8D7F7F] hover:bg-rose-50 hover:text-rose-600"
                title="إزالة الملف"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {parseError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            <OctagonAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <span>{parseError}</span>
          </div>
        )}
      </section>

      {/* Preview Summary & Publish Button */}
      {parsedPlan && (
        <section className="space-y-5 rounded-2xl border border-[#E7E0DD] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE8] pb-4">
            <div>
              <h3 className="text-base font-bold text-[#1E1919] sm:text-lg">
                ملخص المعاينة قبل النشر
              </h3>
              <p className="mt-0.5 text-xs text-[#6E6060]">
                تم اكتشاف عمود الشيفت المتغير تلقائياً:{' '}
                <span className="font-mono-ltr rounded bg-[#FAF7F6] px-1.5 py-0.5 font-bold text-[#1E1919] ring-1 ring-[#E7E0DD]">
                  {parsedPlan.shiftColumnHeader}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetFile}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0DD] px-3 py-1.5 text-xs font-semibold text-[#534747] hover:bg-[#FAF7F6]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>تغيير الملف</span>
            </button>
          </div>

          {/* KPI Stat Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div className="col-span-2 rounded-xl border border-bm-burgundy-border bg-bm-burgundy-soft p-3.5 sm:col-span-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-bm-burgundy">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>التاريخ المكتشف</span>
              </div>
              <div className="font-mono-ltr mt-1.5 whitespace-nowrap text-right text-lg font-bold text-[#4F0B13]">
                {parsedPlan.date}
              </div>
            </div>

            <div className="col-span-2 rounded-xl border border-[#E7E0DD] bg-[#FAF7F6] p-3.5 sm:col-span-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#534747]">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span>إجمالي الموظفين</span>
              </div>
              <div className="mt-1.5 text-xl font-bold text-[#1E1919]">{parsedPlan.totalAgents}</div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 sm:col-span-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Overlap</span>
              </div>
              <div className="mt-1 text-xl font-bold text-amber-900">
                {parsedPlan.overlapCount}
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 sm:col-span-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <OctagonAlert className="h-3.5 w-3.5 shrink-0" />
                <span>Zero Seat</span>
              </div>
              <div className="mt-1 text-xl font-bold text-rose-900">
                {parsedPlan.zeroSeatCount}
              </div>
            </div>

            <div className="col-span-2 rounded-xl border border-bm-gold-border bg-bm-gold-soft p-3 sm:col-span-2">
              <div className="text-xs font-semibold text-bm-burgundy">Cisco مكرر</div>
              <div className="mt-1 text-xl font-bold text-[#4F0B13]">
                {parsedPlan.duplicateCiscos.length}
                <span className="mr-1.5 text-xs font-medium text-bm-gold-deep">
                  ({parsedPlan.duplicateCiscoRowsCount} صف)
                </span>
              </div>
            </div>
          </div>

          {/* Duplicate Cisco details */}
          {parsedPlan.duplicateCiscos.length > 0 && (
            <div className="rounded-xl border border-bm-gold-border bg-bm-gold-soft/70 p-3.5">
              <div className="mb-2 text-xs font-bold text-bm-burgundy">
                أرقام Cisco المكررة في هذا الملف (ستظهر جميع السجلات عند البحث):
              </div>
              <div className="flex flex-wrap gap-2">
                {parsedPlan.duplicateCiscos.map((dup) => (
                  <span
                    key={dup.cisco}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-bm-gold-border bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1919]"
                  >
                    <span className="font-mono-ltr font-bold text-bm-burgundy">{dup.cisco}</span>
                    <span className="text-bm-gold-deep">({dup.count}×)</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Breakdown by Login Location & Login Area */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-[#3C3333]">
              <MapPin className="h-4 w-4 text-bm-burgundy" />
              <span>التوزيع حسب الموقع والمنطقة (Location & Area)</span>
            </h4>
            <div className="overflow-x-auto rounded-xl border border-[#E7E0DD]">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#FAF7F6] text-[#534747]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Login Location</th>
                    <th className="px-3.5 py-2.5 font-semibold">Login Area</th>
                    <th className="px-3 py-2.5 text-center font-semibold">الإجمالي</th>
                    <th className="px-3 py-2.5 text-center font-semibold text-emerald-700">
                      No issue
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold text-amber-700">
                      Overlap
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold text-rose-700">
                      Zero Seat
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE8] bg-white">
                  {parsedPlan.locationAreaBreakdown.map((item, idx) => (
                    <tr key={`${item.loginLocation}-${item.loginArea}-${idx}`}>
                      <td className="ltr-isolate px-3.5 py-2.5 text-right font-bold text-[#1E1919]">
                        {item.loginLocation}
                      </td>
                      <td className="ltr-isolate px-3.5 py-2.5 text-right font-medium text-[#3C3333]">
                        {item.loginArea || '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-bold text-[#1E1919]">
                        {item.total}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-semibold text-emerald-700">
                        {item.noIssue}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-semibold text-amber-700">
                        {item.overlap}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-semibold text-rose-700">
                        {item.zeroSeat}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sample Rows Preview */}
          <div>
            <h4 className="mb-2 text-xs font-bold text-[#6E6060]">
              عينة من الصفوف المقروءة (أول {Math.min(5, parsedPlan.rows.length)} صفوف)
            </h4>
            <div className="overflow-x-auto rounded-xl border border-[#E7E0DD]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF7F6] text-[#6E6060]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Cisco</th>
                    <th className="px-3 py-2 font-semibold">Agent Name</th>
                    <th className="px-3 py-2 font-semibold">Location / Area</th>
                    <th className="px-3 py-2 font-semibold">Shift</th>
                    <th className="px-3 py-2 font-semibold">Seat</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE8] bg-white">
                  {parsedPlan.rows.slice(0, 5).map((row, idx) => (
                    <tr key={`${row.cisco}-${idx}`}>
                      <td className="font-mono-ltr px-3 py-2 text-right font-bold text-bm-burgundy">
                        {row.cisco}
                      </td>
                      <td className="ltr-isolate px-3 py-2 text-right font-medium text-[#1E1919]">
                        {row.agentName}
                      </td>
                      <td className="ltr-isolate px-3 py-2 text-right text-[#3C3333]">
                        {row.loginLocation}
                        {row.loginArea ? ` • ${row.loginArea}` : ''}
                      </td>
                      <td className="font-mono-ltr px-3 py-2 text-right text-[#3C3333]">
                        {row.shift}
                      </td>
                      <td className="font-mono-ltr px-3 py-2 text-right font-bold text-[#1E1919]">
                        {row.seat}
                      </td>
                      <td className="ltr-isolate px-3 py-2 text-right font-semibold text-[#3C3333]">
                        {row.seatStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {publishError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
              <OctagonAlert className="h-5 w-5 shrink-0 text-rose-600" />
              <span>{publishError}</span>
            </div>
          )}

          {/* Publish Action */}
          <div className="flex flex-col gap-3 border-t border-[#EFEAE8] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#6E6060]">
              عند النشر سيتم استبدال البيانات الحالية بالكامل بالملف الجديد فوراً.
            </p>
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-bm-burgundy px-6 py-3.5 text-sm font-bold text-white shadow-sm shadow-bm-burgundy/25 transition hover:bg-bm-burgundy-dark active:scale-[0.99] disabled:opacity-60 sm:text-base"
            >
              {publishing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>جاري النشر...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>نشر Daily Seat Plan (Publish)</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
