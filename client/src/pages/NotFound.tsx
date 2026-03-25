import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <Card variant="elevated" padding="lg" className="w-full max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50">
          <Compass className="h-7 w-7 text-brand-500" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-neutral-800">Seite nicht gefunden</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Diese Route existiert nicht oder wurde verschoben.
        </p>
        <Link to="/" className="mt-6 inline-flex">
          <Button>Zur Startseite</Button>
        </Link>
      </Card>
    </div>
  );
}
