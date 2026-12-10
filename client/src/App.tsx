import { lazy, Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import { CopilotChatWidget } from './components/copilot/CopilotChatWidget';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { ToastProvider } from './components/ui/ToastProvider';
import { AppDataProvider, useAppData } from './context/AppDataContext';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const CommandCenterPage = lazy(() => import('./pages/CommandCenterPage').then((m) => ({ default: m.CommandCenterPage })));
const AgentsPage = lazy(() => import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const CentersPage = lazy(() => import('./pages/CentersPage').then((m) => ({ default: m.CentersPage })));
const FleetPage = lazy(() => import('./pages/FleetPage').then((m) => ({ default: m.FleetPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SimulationLabPage = lazy(() => import('./pages/SimulationLabPage').then((m) => ({ default: m.SimulationLabPage })));
const DriverViewPage = lazy(() => import('./pages/DriverViewPage').then((m) => ({ default: m.DriverViewPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function ActivePage() {
  const { page, loading, suppliers } = useAppData();

  if (loading && suppliers.length === 0 && page !== 'landing') {
    return <LoadingScreen />;
  }

  return (
    <Suspense fallback={<LoadingScreen />}>
      {(() => {
        switch (page) {
          case 'landing':
            return <LandingPage />;
          case 'command':
            return <CommandCenterPage />;
          case 'agents':
            return <AgentsPage />;
          case 'orders':
            return <OrdersPage />;
          case 'inventory':
            return <InventoryPage />;
          case 'centers':
            return <CentersPage />;
          case 'fleet':
            return <FleetPage />;
          case 'analytics':
            return <AnalyticsPage />;
          case 'simulation':
            return <SimulationLabPage />;
          case 'driver':
            return <DriverViewPage />;
          case 'settings':
            return <SettingsPage />;
          default:
            return <CommandCenterPage />;
        }
      })()}
    </Suspense>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <ToastProvider>
          <AppDataProvider>
            <AppShell>
              <ActivePage />
            </AppShell>
            <CopilotChatWidget />
          </AppDataProvider>
        </ToastProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
