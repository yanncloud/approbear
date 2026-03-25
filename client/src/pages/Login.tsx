import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/stores/authStore';

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'E-Mail ist erforderlich')
    .email('Bitte geben Sie eine gültige E-Mail-Adresse ein'),
  password: z
    .string()
    .min(1, 'Passwort ist erforderlich'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setServerError('');
    try {
      await login(data.email, data.password);
      navigate('/onboarding', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen. Bitte versuchen Sie es erneut.';
      setServerError(message);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-semibold text-neutral-800">Willkommen zurück</h2>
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
          placeholder="Ihr Passwort"
          iconLeft={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          autoComplete="current-password"
          {...register('password')}
        />

        <Button type="submit" fullWidth loading={isSubmitting} size="lg">
          Anmelden
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        Noch kein Konto?{' '}
        <Link
          to="/register"
          className="font-medium text-brand-600 hover:text-brand-700 transition-colors"
        >
          Jetzt registrieren
        </Link>
      </p>
    </div>
  );
}
