import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  Compass,
  Info,
  Loader2,
  Search,
  SearchX,
  Users,
  X,
} from 'lucide-react';
import { MetaResponse, SearchResponse, SeatPlanRow } from '../../shared/types';
import { apiUrl } from '../utils/apiClient';
import { InteractiveFloorplan } from '../components/InteractiveFloorplan';
import { SeatResultCard } from '../components/SeatResultCard';
import { formatUpdatedAt } from '../utils/formatters';

function SearchResultEntry({
  row,
  isDuplicateCisco,
  defaultExpanded,
}: {
  row: SeatPlanRow;
  isDuplicateCisco: boolean;
  defaultExpanded: boolean;
}) {
  const [showMap, setShowMap] = useState(defaultExpanded);

  return (
    <div className="space-y-2.5">
      <div
        className={`grid grid-cols-1 gap-4 ${
          showMap ? 'lg:grid-cols-12 lg:items-stretch' : ''
        }`}
      >
        <div className={showMap ? 'lg:col-span-5' : ''}>
          <SeatResultCard row={row} isDuplicateCisco={isDuplicateCisco} />
        </div>

        {showMap && (
          <div className="lg:col-span-7">
            <InteractiveFloorplan row={row} />
          </div>
        )}
      </div>

      {!defaultExpanded && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-bm-burgundy-border bg-white px-3.5 py-2 text-xs font-bold text-bm-burgundy shadow-2xs transition hover:bg-bm-burgundy-soft"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>{showMap ? 'إخفاء المخطط التفاعلي' : 'عرض موقع الكرسي على المخطط التفاعلي'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function SearchPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastSearchedQuery, setLastSearchedQuery] = useState('');
  const [results, setResults] = useState<SeatPlanRow[]>([]);
  const [hasDuplicateCisco, setHasDuplicateCisco] = useState(false);
  const [noPlan, setNoPlan] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validationHint, setValidationHint] = useState<string | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    setMetaLoading(true);
    fetch(apiUrl('/api/meta'))
      .then((res) => {
        if (!res.ok) throw new Error('تعذر تحميل بيانات Daily Seat Plan');
        return res.json() as Promise<MetaResponse>;
      })
      .then((data) => {
        if (active) setMeta(data);
      })
      .catch(() => {
        if (active) setMeta(null);
      })
      .finally(() => {
        if (active) setMetaLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const executeSearch = useCallback(async (rawInput: string) => {
    const trimmed = rawInput.replace(/\s+/g, ' ').trim();

    if (!trimmed) {
      abortRef.current?.abort();
      setHasSearched(false);
      setResults([]);
      setHasDuplicateCisco(false);
      setErrorMsg(null);
      setValidationHint(null);
      setSearching(false);
      return;
    }

    const isNumeric = /^\d+$/.test(trimmed);
    const alnumLen = trimmed.replace(/[^\p{L}\p{N}]/gu, '').length;
    if (!isNumeric && (trimmed.length < 3 || alnumLen < 3)) {
      abortRef.current?.abort();
      setValidationHint('للبحث بالاسم يرجى إدخال 3 أحرف على الأقل');
      setErrorMsg(null);
      setSearching(false);
      return;
    }

    setValidationHint(null);
    setErrorMsg(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearching(true);
    try {
      const res = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(trimmed)}`), {
        signal: controller.signal,
      });
      const data = (await res.json()) as SearchResponse;

      if (!res.ok) {
        setErrorMsg(data.error || 'حدث خطأ أثناء البحث');
        setResults([]);
        setHasDuplicateCisco(false);
        setHasSearched(true);
        setLastSearchedQuery(trimmed);
        return;
      }

      setResults(data.results || []);
      setHasDuplicateCisco(Boolean(data.hasDuplicateCisco));
      setNoPlan(Boolean(data.noPlan));
      setHasSearched(true);
      setLastSearchedQuery(trimmed);

      if (data.date || data.updatedAt) {
        setMeta((prev) => ({
          date: data.date ?? prev?.date ?? null,
          updatedAt: data.updatedAt ?? prev?.updatedAt ?? null,
          totalAgents: prev?.totalAgents ?? 0,
        }));
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setErrorMsg('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى');
    } finally {
      if (abortRef.current === controller) {
        setSearching(false);
      }
    }
  }, []);

  useEffect(() => {
    const trimmed = query.replace(/\s+/g, ' ').trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setHasSearched(false);
      setResults([]);
      setHasDuplicateCisco(false);
      setErrorMsg(null);
      setValidationHint(null);
      setSearching(false);
      return;
    }

    const isNumeric = /^\d+$/.test(trimmed);
    const alnumLen = trimmed.replace(/[^\p{L}\p{N}]/gu, '').length;

    if (!isNumeric && (trimmed.length < 3 || alnumLen < 3)) {
      setValidationHint('اكتب 3 أحرف على الأقل للبحث بالاسم (أو أدخل رقم Cisco)');
      setResults([]);
      setHasSearched(false);
      return;
    }

    setValidationHint(null);
    const timer = window.setTimeout(() => {
      void executeSearch(trimmed);
    }, 280);

    return () => window.clearTimeout(timer);
  }, [query, executeSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeSearch(query);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setHasSearched(false);
    setHasDuplicateCisco(false);
    setErrorMsg(null);
    setValidationHint(null);
    inputRef.current?.focus();
  };

  const ciscoCounts = new Map<string, number>();
  for (const row of results) {
    const key = row.cisco.toLowerCase();
    ciscoCounts.set(key, (ciscoCounts.get(key) ?? 0) + 1);
  }

  return (
    <div className="space-y-5">
      {/* Centered Meta Banner & Search Section */}
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="rounded-2xl border border-[#E7E0DD] bg-white p-4 shadow-xs sm:px-5">
          {metaLoading ? (
            <div className="flex items-center gap-2 text-sm text-[#6E6060]">
              <Loader2 className="h-4 w-4 animate-spin text-bm-burgundy" />
              <span>جاري تحميل بيانات Daily Seat Plan...</span>
            </div>
          ) : meta && (meta.date || meta.totalAgents > 0) ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-bm-burgundy-soft text-bm-burgundy">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-[11px] font-medium text-[#6E6060]">التاريخ (Date)</div>
                    <div className="font-mono-ltr text-sm font-bold text-[#1E1919]">
                      {meta.date || '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-bm-gold-soft text-bm-gold-deep">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-[11px] font-medium text-[#6E6060]">آخر تحديث</div>
                    <div className="text-xs font-semibold text-[#3C3333] sm:text-sm">
                      {formatUpdatedAt(meta.updatedAt)}
                    </div>
                  </div>
                </div>
              </div>

              {meta.totalAgents > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  <Users className="h-3.5 w-3.5" />
                  <span>نشط ({meta.totalAgents} موظف)</span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-sm font-medium text-amber-800">
              <Info className="h-4 w-4 shrink-0 text-amber-600" />
              <span>لم يتم رفع Daily Seat Plan لليوم حتى الآن.</span>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E7E0DD] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#1E1919] sm:text-xl">
                ابحث عن مكانك في{' '}
                <span className="ltr-isolate text-bm-burgundy">Daily Seat Plan</span>
              </h2>
              <p className="mt-1 text-xs text-[#6E6060] sm:text-sm">
                أدخل <span className="font-semibold text-[#3C3333]">رقم الـ Cisco</span> أو{' '}
                <span className="font-semibold text-[#3C3333]">اسمك بالإنجليزية</span> (3 أحرف على
                الأقل)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#8D7F7F]" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="مثال: 6983 أو Abdul Rahman"
                aria-label="ابحث برقم Cisco أو اسم الموظف"
                className="w-full rounded-xl border border-[#D8CECB] bg-[#FAF7F6]/70 py-3.5 pr-11 pl-10 text-base font-medium text-[#1E1919] placeholder:text-[#9A8C8C] focus:border-bm-burgundy focus:bg-white focus:outline-none focus:ring-4 focus:ring-bm-burgundy/10"
              />
              {query && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#8D7F7F] transition hover:bg-[#EFEAE8] hover:text-[#1E1919]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={searching}
              className="inline-flex h-[52px] items-center justify-center gap-2 rounded-xl bg-bm-burgundy px-6 text-sm font-bold text-white shadow-sm shadow-bm-burgundy/25 transition hover:bg-bm-burgundy-dark active:scale-[0.99] disabled:opacity-60 sm:w-auto sm:text-base"
            >
              {searching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري البحث...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>بحث</span>
                </>
              )}
            </button>
          </form>

          {validationHint && (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>{validationHint}</span>
            </p>
          )}

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>
      </div>

      {/* Results Area (wide side-by-side card + interactive floorplan) */}
      {searching && (
        <div className="mx-auto flex max-w-3xl flex-col items-center justify-center gap-3 rounded-2xl border border-[#E7E0DD] bg-white py-12 text-[#6E6060]">
          <Loader2 className="h-8 w-8 animate-spin text-bm-burgundy" />
          <p className="text-sm font-semibold">جاري البحث عن بيانات الكرسي...</p>
        </div>
      )}

      {!searching && hasSearched && results.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-bold text-[#3C3333]">نتائج البحث ({results.length})</h3>
            {hasDuplicateCisco && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-bm-gold-border bg-bm-gold-soft px-3 py-1 text-xs font-semibold text-bm-burgundy">
                <Info className="h-3.5 w-3.5 text-bm-gold-deep" />
                يوجد أكثر من موظف/شيفت بنفس رقم Cisco — راجع اسمك ووقتك
              </span>
            )}
          </div>

          <div className="space-y-5">
            {results.map((row, idx) => (
              <SearchResultEntry
                key={`${row.cisco}-${row.seat}-${row.shift}-${idx}`}
                row={row}
                isDuplicateCisco={(ciscoCounts.get(row.cisco.toLowerCase()) ?? 0) > 1}
                defaultExpanded={results.length <= 4 || idx === 0}
              />
            ))}
          </div>
        </section>
      )}

      {!searching && hasSearched && results.length === 0 && !errorMsg && (
        <section className="mx-auto flex max-w-3xl flex-col items-center rounded-2xl border border-[#E7E0DD] bg-white px-5 py-10 text-center shadow-xs">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-bm-burgundy-soft text-bm-burgundy">
            <SearchX className="h-7 w-7" />
          </div>
          {noPlan ? (
            <>
              <h3 className="text-base font-bold text-[#1E1919]">
                لا يوجد Daily Seat Plan منشور حالياً
              </h3>
              <p className="mt-1 max-w-md text-sm text-[#6E6060]">
                لم يتم رفع توزيع اليوم بعد. يرجى التواصل مع المشرف أو الانتظار لحين النشر.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-base font-bold text-[#1E1919]">
                لم يتم العثور على نتائج مطابقة
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-[#6E6060]">
                لا يوجد سجل مطابق لـ{' '}
                <span className="font-mono-ltr font-bold text-bm-burgundy">
                  {lastSearchedQuery}
                </span>
                . تأكد من كتابة رقم الـ Cisco بالكامل أو جرّب البحث بجزء من اسمك بالإنجليزية.
              </p>
            </>
          )}
        </section>
      )}

      {!searching && !hasSearched && !validationHint && !errorMsg && (
        <section className="mx-auto max-w-3xl rounded-2xl border border-dashed border-[#D8CECB] bg-white/75 px-5 py-7 text-center">
          <p className="text-sm font-medium text-[#534747]">
            ابدأ بكتابة رقم{' '}
            <span className="font-mono-ltr font-bold text-bm-burgundy">Cisco</span> الخاص بك أو
            اسمك بالإنجليزية لعرض الكرسي ومكانه على المخطط التفاعلي وموعد الشيفت فوراً.
          </p>
        </section>
      )}
    </div>
  );
}
