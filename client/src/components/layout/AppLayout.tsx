import { useState } from 'react';
import { useNavigate, useLocation, Outlet, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Route,
  MessageSquare,
  User,
  Bell,
  Menu,
  X,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { Badge } from '@/components/ui/Badge';
import { formatXP } from '@/lib/utils';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { BrandMark } from '@/components/ui/BrandMark';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/learning-path', label: 'Lernpfad', icon: Route },
  { path: '/companion', label: 'Companion', icon: MessageSquare },
  { path: '/profile', label: 'Profil', icon: User },
] as const;

export function AppLayout() {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingSpinner size="lg" label="Laden..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const activePath = location.pathname;

  return (
    <div className="flex h-screen bg-neutral-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-white lg:flex lg:flex-col">
        {/* Brand */}
        <div className="flex h-16 items-center gap-2.5 border-b border-neutral-100 px-6">
          <BrandMark className="h-10 w-10 p-1" />
          <span className="text-lg font-semibold text-neutral-800">
            Approbear
          </span>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = activePath.startsWith(item.path);
              return (
                <li key={item.path}>
                  <button
                    onClick={() => navigate(item.path)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-brand-50 text-brand-600'
                        : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-800',
                    )}
                  >
                    <item.icon className="h-5 w-5 shrink-0" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User summary */}
        {user && (
          <div className="border-t border-neutral-100 px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-600">
                {user.firstName[0]}
                {user.lastName[0]}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-800">
                  {user.firstName} {user.lastName}
                </p>
                {user.profile && (
                  <p className="text-xs text-neutral-500">
                    Stufe {user.profile.currentLevel}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4 lg:px-6">
          {/* Mobile menu button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-50 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          {/* Mobile brand */}
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark className="h-9 w-9 p-1" />
            <span className="text-base font-semibold text-neutral-800">
              Approbear
            </span>
          </div>

          {/* Spacer for desktop */}
          <div className="hidden lg:block" />

          {/* Right section */}
          <div className="flex items-center gap-3">
            {user?.profile && (
              <Badge variant="xp" size="md" icon={<Star className="h-3.5 w-3.5" />}>
                {formatXP(user.profile.totalXP)} XP
              </Badge>
            )}
            <button className="relative rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-700">
              <Bell className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Mobile sidebar overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/20 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Mobile sidebar drawer */}
        <div
          className={cn(
            'fixed left-0 top-0 z-50 h-full w-64 transform bg-white shadow-lg transition-transform lg:hidden',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex h-16 items-center justify-between border-b border-neutral-100 px-4">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-10 w-10 p-1" />
              <span className="text-lg font-semibold text-neutral-800">
                Approbear
              </span>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="px-3 py-4">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const isActive = activePath.startsWith(item.path);
                return (
                  <li key={item.path}>
                    <button
                      onClick={() => {
                        navigate(item.path);
                        setMobileMenuOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-50 text-brand-600'
                          : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-800',
                      )}
                    >
                      <item.icon className="h-5 w-5 shrink-0" />
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6 lg:py-8">
            <Outlet />
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav className="shrink-0 border-t border-neutral-200 bg-white lg:hidden">
          <div className="flex items-center justify-around py-2">
            {navItems.map((item) => {
              const isActive = activePath.startsWith(item.path);
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 transition-colors',
                    isActive
                      ? 'text-brand-500'
                      : 'text-neutral-400 hover:text-neutral-600',
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
