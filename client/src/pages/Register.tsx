import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, User } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/stores/authStore';

const registerSchema = z
  .object({
    firstName: z
      .string()
      .min(1, 'Vorname ist erforderlich')
      .max(50, 'Vorname darf maximal 50 Zeichen lang sein'),
    lastName: z
      .string()
      .min(1, 'Nachname ist erforderlich')
      .max(50, 'Nachname darf maximal 50 Zeichen lang sein'),
    email: z
      .string()
      .min(1, 'E-Mail ist erforderlich')
      .email('Bitte geben Sie eine gültige E-Mail-Adresse ein'),
    password: z
      .string()
      .min(8, 'Passwort muss mindestens 8 Zeichen lang sein'),
    confirmPassword: z
      .string()
      .min(1, 'Bitte bestätigen Sie Ihr Passwort'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwörter stimmen nicht überein',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function Register() {
  const navigate = useNavigate();
  const registerUser = useAuthStore((s) => s.register);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setServerError('');
    try {
      await registerUser({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: data.password,
      });
      navigate('/onboarding', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.';
      setServerError(message);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-semibold text-neutral-800">Konto erstellen</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Deine Fachsprachenprüfung. Dein Weg.
        </p>
      </div>

      {serverError && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Vorname"
            placeholder="Max"
            iconLeft={<User className="h-4 w-4" />}
            error={errors.firstName?.message}
            autoComplete="given-name"
            {...register('firstName')}
          />

          <Input
            label="Nachname"
            placeholder="Mustermann"
            error={errors.lastName?.message}
            autoComplete="family-name"
            {...register('lastName')}
          />
        </div>

        <Input
          label="E-Mail"
          type="email"
          placeholder="name@beispiel.de"
          iconLeft={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          autoComplete="email"
          {...register('email')}
        />

        <Input
          label="Passwort"
          type="password"
          placeholder="Mindestens 8 Zeichen"
          iconLeft={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          helperText={!errors.password ? 'Mindestens 8 Zeichen' : undefined}
          autoComplete="new-password"
          {...register('password')}
        />

        <Input
          label="Passwort bestätigen"
          type="password"
          placeholder="Passwort wiederholen"
          iconLeft={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          autoComplete="new-password"
          {...register('confirmPassword')}
        />

        <Button type="submit" fullWidth loading={isSubmitting} size="lg">
          Registrieren
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        Bereits ein Konto?{' '}
        <Link
          to="/login"
          className="font-medium text-brand-600 hover:text-brand-700 transition-colors"
        >
          Jetzt anmelden
        </Link>
      </p>
    </div>
  );
}
