import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/Layout';
import { Landing } from './pages/Landing';
import { NotFound } from './pages/NotFound';

// Each screen is its own chunk: the landing page stays eager, and a visitor who
// only reads a bill never downloads the dashboard, the bill form or the wallet.
const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })),
);
const NewBill = lazy(() =>
  import('./pages/NewBill').then((module) => ({ default: module.NewBill })),
);
const PayPage = lazy(() =>
  import('./pages/PayPage').then((module) => ({ default: module.PayPage })),
);
const ReceiptPage = lazy(() =>
  import('./pages/ReceiptPage').then((module) => ({ default: module.ReceiptPage })),
);
const Settings = lazy(() =>
  import('./pages/Settings').then((module) => ({ default: module.Settings })),
);
const TokenCheck = lazy(() =>
  import('./pages/TokenCheck').then((module) => ({ default: module.TokenCheck })),
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10" role="status" aria-busy="true">
      <div className="h-3 w-24 animate-pulse rounded bg-line" />
      <div className="mt-3 h-7 w-56 animate-pulse rounded bg-line" />
      <div className="mt-4 h-3 w-full animate-pulse rounded bg-line" />
    </div>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Landing />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="new" element={<NewBill />} />
          <Route path="token-check" element={<TokenCheck />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="pay/:token" element={<PayPage />} />
        <Route path="receipt/:id" element={<ReceiptPage />} />
      </Routes>
    </Suspense>
  );
}
