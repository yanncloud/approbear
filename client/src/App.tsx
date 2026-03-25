import { type ReactNode, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { AppLayout } from '@/components/layout/AppLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useAuthStore } from '@/stores/authStore';
import Challenge from '@/pages/Challenge';
import Companion from '@/pages/Companion';
import Dashboard from '@/pages/Dashboard';
import LearningPath from '@/pages/LearningPath';
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
import Onboarding from '@/pages/Onboarding';
import Profile from '@/pages/Profile';
import Register from '@/pages/Register';
import Scanner from '@/pages/Scanner';
import SimulatedTestPage from '@/pages/SimulatedTest';
import UnitDetail from '@/pages/UnitDetail';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

function AuthBootstrap({ children }: { children: ReactNode }) {
  const loadUser = useAuthStore((state) => state.loadUser);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50">
        <LoadingSpinner size="lg" label="Approbear wird geladen..." />
      </div>
    );
  }

  return <>{children}</>;
}

function RequireOnboarding() {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Onboarding />;
}

function RootRedirect() {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to="/onboarding" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route path="/onboarding" element={<RequireOnboarding />} />

      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/learning-path" element={<LearningPath />} />
        <Route path="/learning-path/:unitId" element={<UnitDetail />} />
        <Route path="/challenge/:challengeId" element={<Challenge />} />
        <Route path="/simulated-test" element={<SimulatedTestPage />} />
        <Route path="/companion" element={<Companion />} />
        <Route path="/scanner" element={<Scanner />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthBootstrap>
          <AppRoutes />
        </AuthBootstrap>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
