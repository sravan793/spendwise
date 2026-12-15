import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute, PublicOnlyRoute } from '@/components/layout/RouteGuards';
import { Skeleton } from '@/components/ui/Skeleton';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import DashboardPage from '@/pages/DashboardPage';
import NotFoundPage from '@/pages/NotFoundPage';

const TransactionsPage = lazy(() => import('@/pages/TransactionsPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const BudgetsPage = lazy(() => import('@/pages/BudgetsPage'));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="transactions" element={<Suspense fallback={<PageFallback />}><TransactionsPage /></Suspense>} />
            <Route path="categories" element={<Suspense fallback={<PageFallback />}><CategoriesPage /></Suspense>} />
            <Route path="budgets" element={<Suspense fallback={<PageFallback />}><BudgetsPage /></Suspense>} />
            <Route path="analytics" element={<Suspense fallback={<PageFallback />}><AnalyticsPage /></Suspense>} />
            <Route path="profile" element={<Suspense fallback={<PageFallback />}><ProfilePage /></Suspense>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
