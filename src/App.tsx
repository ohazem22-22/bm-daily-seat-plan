import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { SearchPage } from './pages/SearchPage';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((module) => ({ default: module.AdminPage }))
);

function AdminFallback() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E7E0DD] bg-white py-14 text-[#645858]">
      <Loader2 className="h-7 w-7 animate-spin text-bm-burgundy" />
      <p className="text-sm font-semibold">جاري تحميل لوحة الإدارة...</p>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Layout>
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<AdminFallback />}>
                <AdminPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
