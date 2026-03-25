import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { BrandMark } from '@/components/ui/BrandMark';

export function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-50">
        <LoadingSpinner size="lg" label="Laden..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="mb-8 flex flex-col items-center">
          <BrandMark className="h-16 w-16 bg-white p-1.5" />
          <h1 className="mt-4 text-2xl font-bold text-neutral-800">
            Approbear
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Medizinisches Deutsch lernen
          </p>
        </div>

        {/* Card container */}
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
