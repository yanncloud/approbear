import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Globe,
  Image as ImageIcon,
  Languages,
  LogOut,
  Save,
  Settings2,
  Sparkles,
  UserRound,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { api } from '@/lib/api';
import { formatXP } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import type { Profile, XPTransaction } from '@/types';

const profileSchema = z.object({
  firstName: z.string().min(1, 'Vorname ist erforderlich'),
  lastName: z.string().min(1, 'Nachname ist erforderlich'),
  language: z.string().min(1, 'Sprache ist erforderlich'),
  specialty: z.enum(['general_medicine', 'dentistry']),
  learningType: z.enum(['visual', 'auditory', 'reading', 'balanced']),
  avatarUrl: z.string().min(1, 'Avatar ist erforderlich'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const avatarPresets = ['/bear2.svg', 'https://api.dicebear.com/9.x/thumbs/svg?seed=approbear'];

const specialtyOptions = [
  { value: 'general_medicine', label: 'Medizin' },
  { value: 'dentistry', label: 'Zahnmedizin' },
];

const learningTypeOptions = [
  { value: 'balanced', label: 'Ausgewogen' },
  { value: 'visual', label: 'Visuell' },
  { value: 'auditory', label: 'Auditiv' },
  { value: 'reading', label: 'Lesen & Schreiben' },
];

const languageOptions = [
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
  { value: 'ro', label: 'Romana' },
  { value: 'pl', label: 'Polski' },
];

function getSourceLabel(source: string): string {
  switch (source) {
    case 'challenge':
      return 'Challenge';
    case 'test':
      return 'Simulation';
    case 'bonus':
      return 'Bonus';
    default:
      return source;
  }
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const logout = useAuthStore((state) => state.logout);
  const [saveMessage, setSaveMessage] = useState('');

  const {
    data: profile,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<Profile>('/profile'),
  });

  const { data: xpHistory = [] } = useQuery({
    queryKey: ['progress', 'xp-history'],
    queryFn: () => api.get<XPTransaction[]>('/progress/xp-history'),
  });

  const {
    register,
    reset,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      language: 'de',
      specialty: 'general_medicine',
      learningType: 'balanced',
      avatarUrl: '/bear2.svg',
    },
  });

  useEffect(() => {
    if (!profile) return;
    reset({
      firstName: profile.user?.firstName ?? currentUser?.firstName ?? '',
      lastName: profile.user?.lastName ?? currentUser?.lastName ?? '',
      language: profile.language,
      specialty: profile.specialty,
      learningType: profile.learningType,
      avatarUrl: profile.avatarUrl || '/bear2.svg',
    });
  }, [profile, currentUser, reset]);

  const saveMutation = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const updatedProfile = await api.put<Profile>('/profile', {
        firstName: values.firstName,
        lastName: values.lastName,
        language: values.language,
        specialty: values.specialty,
        learningType: values.learningType,
      });

      const updatedAvatar =
        values.avatarUrl !== (profile?.avatarUrl || '/bear2.svg')
          ? await api.put<Profile>('/profile/avatar', { avatarUrl: values.avatarUrl })
          : updatedProfile;

      return {
        ...updatedProfile,
        avatarUrl: updatedAvatar.avatarUrl,
      };
    },
    onSuccess: (updatedProfile) => {
      setSaveMessage('Profil gespeichert.');
      queryClient.setQueryData(['profile'], updatedProfile);
      queryClient.invalidateQueries({ queryKey: ['progress'] });

      if (currentUser) {
        updateUser({
          ...currentUser,
          firstName: updatedProfile.user?.firstName ?? currentUser.firstName,
          lastName: updatedProfile.user?.lastName ?? currentUser.lastName,
          profile: {
            ...(currentUser.profile ?? updatedProfile),
            ...updatedProfile,
          },
        });
      }
    },
  });

  const onSubmit = (values: ProfileFormValues) => {
    setSaveMessage('');
    saveMutation.mutate(values);
  };

  const handleLogout = () => {
    logout();
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  const avatarUrl = watch('avatarUrl');
  const recentTransactions = useMemo(() => xpHistory.slice(0, 6), [xpHistory]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoadingSpinner size="lg" label="Profil wird geladen..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <EmptyState
        icon={<UserRound className="h-6 w-6" />}
        title="Profil konnte nicht geladen werden"
        description="Bitte versuche es erneut."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">Profil & Einstellungen</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Lernpräferenzen, Fachrichtung und Avatar können jederzeit angepasst werden.
          </p>
        </div>
        <Badge variant="xp" size="md" icon={<Sparkles className="h-3.5 w-3.5" />}>
          {formatXP(profile.totalXP)} XP
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card variant="elevated" padding="md">
            <CardHeader
              title="Persönliche Angaben"
              description="Name, Sprache und Lernmodus für die App."
            />
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Vorname"
                  iconLeft={<UserRound className="h-4 w-4" />}
                  error={errors.firstName?.message}
                  {...register('firstName')}
                />
                <Input
                  label="Nachname"
                  error={errors.lastName?.message}
                  {...register('lastName')}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Sprache"
                  options={languageOptions}
                  error={errors.language?.message}
                  {...register('language')}
                />
                <Select
                  label="Fachrichtung"
                  options={specialtyOptions}
                  error={errors.specialty?.message}
                  {...register('specialty')}
                />
              </div>

              <Select
                label="Lerntyp"
                options={learningTypeOptions}
                error={errors.learningType?.message}
                {...register('learningType')}
              />
            </CardContent>
          </Card>

          <Card variant="default" padding="md">
            <CardHeader
              title="Avatar"
              description="URL eingeben oder eine schnelle Vorlage wählen."
            />
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-brand-50">
                  <img
                    src={avatarUrl}
                    alt="Avatar"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {avatarPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setValue('avatarUrl', preset, { shouldDirty: true })}
                      className="rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-600 transition-colors hover:border-brand-300 hover:bg-brand-50"
                    >
                      Vorlage wählen
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Avatar-URL"
                iconLeft={<ImageIcon className="h-4 w-4" />}
                error={errors.avatarUrl?.message}
                {...register('avatarUrl')}
              />
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              loading={saveMutation.isPending}
              disabled={!isDirty && !saveMutation.isPending}
              iconLeft={<Save className="h-4 w-4" />}
            >
              Speichern
            </Button>
            {saveMessage && <p className="text-sm text-success-600">{saveMessage}</p>}
            {saveMutation.isError && (
              <p className="text-sm text-error-600">
                Profil konnte nicht gespeichert werden.
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              iconLeft={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            >
              Logout
            </Button>
          </div>
        </form>

        <div className="space-y-6">
          <Card variant="default" padding="md">
            <CardHeader
              title="Lernstatus"
              description="Aktueller Fokus für die nächsten Sessions."
            />
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-xl bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                  <BadgeCheck className="h-4 w-4" />
                  Niveau
                </div>
                <p className="mt-1 text-xl font-bold text-neutral-800">
                  {profile.currentLevel}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                  <Languages className="h-4 w-4" />
                  Sprache
                </div>
                <p className="mt-1 text-xl font-bold text-neutral-800">{profile.language}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                  <Globe className="h-4 w-4" />
                  Serie
                </div>
                <p className="mt-1 text-xl font-bold text-neutral-800">
                  {profile.streakDays} Tage
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
                  <Settings2 className="h-4 w-4" />
                  Lerntyp
                </div>
                <p className="mt-1 text-xl font-bold text-neutral-800">
                  {profile.learningType}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card variant="default" padding="md">
            <CardHeader
              title="Letzte XP-Bewegungen"
              description="Transparente Lernfortschritte ohne Spielerei."
            />
            <CardContent className="space-y-3">
              {recentTransactions.length === 0 ? (
                <p className="text-sm text-neutral-500">Noch keine XP-Historie vorhanden.</p>
              ) : (
                recentTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-neutral-800">
                        {getSourceLabel(transaction.source)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {new Date(transaction.createdAt).toLocaleDateString('de-DE')}
                      </p>
                    </div>
                    <Badge variant="xp" size="sm">
                      +{transaction.amount} XP
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
