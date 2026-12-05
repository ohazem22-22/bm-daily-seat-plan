import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search } from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div dir="rtl" className="min-h-screen min-h-dvh flex flex-col bg-[#F7F7F7] text-[#1E1919]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        {/* Clean white main header bar matching Banque Misr */}
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          <Link
            to="/"
            className="flex items-center gap-3 text-[#1E1919] transition-opacity hover:opacity-90"
          >
            <img
              src={`${import.meta.env.BASE_URL}banque-misr-logo.png`}
              alt="بنك مصر - Banque Misr"
              width={185}
              height={75}
              className="h-10 w-auto shrink-0 object-contain sm:h-12"
            />
            <span className="h-7 w-px bg-[#E2E2E2]" aria-hidden="true" />
            <div className="leading-tight">
              <h1 className="ltr-isolate text-right text-sm font-bold tracking-tight text-bm-burgundy sm:text-base">
                Daily Seat Plan
              </h1>
              <p className="text-[11px] font-medium text-[#666666] sm:text-xs">
                مركز الاتصال
              </p>
            </div>
          </Link>

          {isAdmin && (
            <nav className="flex items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-md bg-bm-burgundy px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-bm-burgundy-dark sm:text-sm"
              >
                <Search className="h-4 w-4" />
                <span>بحث الموظفين</span>
              </Link>
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
        {children}
      </main>

      <footer className="border-t border-[#E5E5E5] bg-white py-4 text-center text-xs text-[#666666]">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-2 px-4">
          <span className="h-2 w-2 rounded-full bg-bm-burgundy" aria-hidden="true" />
          <span>
            <span className="ltr-isolate font-bold text-bm-burgundy">Daily Seat Plan</span> — بيانات
            الموظفين محمية وتُعرض عند البحث فقط
          </span>
        </div>
      </footer>
    </div>
  );
}
