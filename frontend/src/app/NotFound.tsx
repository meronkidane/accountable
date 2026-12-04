import { Link } from 'react-router';
import { PageHeader } from './PageHeader';

export function NotFound({ what = 'Page not found' }: { what?: string }) {
  return (
    <>
      <PageHeader title={what} />
      <div className="rounded-panel bg-surface p-8">
        <p className="font-serif text-accent">There's nothing at this address.</p>
        <p className="mt-3">
          <Link to="/" className="font-medium text-cerulean-text underline">
            Go to the dashboard
          </Link>
        </p>
      </div>
    </>
  );
}

export default function NotFoundPage() {
  return <NotFound />;
}
