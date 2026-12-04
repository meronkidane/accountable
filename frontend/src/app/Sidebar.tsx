import { Briefcase, Building2, Columns3, LayoutGrid, Users } from 'lucide-react';
import { NavLink } from 'react-router';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/pipeline', label: 'Pipeline', icon: Columns3 },
  { to: '/deals', label: 'Deals', icon: Briefcase },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
];

export function Wordmark() {
  return <p className="px-3 text-[1.3125rem] leading-7 font-bold tracking-[-0.015em]">Accountable</p>;
}

export function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main">
      <h2 id="nav-sales" className="mb-2 px-3 text-small font-semibold text-ink-muted">
        Sales
      </h2>
      <ul aria-labelledby="nav-sales" className="space-y-0.5">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex h-[2.625rem] items-center gap-3 rounded-card px-3 font-medium transition-colors duration-150 ${
                  isActive ? 'bg-green font-semibold text-ink' : 'text-ink hover:bg-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden size={20} strokeWidth={1.75} className={isActive ? 'text-ink' : 'text-ink-muted'} />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Sidebar() {
  return (
    <div className="hidden px-3 pt-7 pb-7 pl-5 wide:block">
      <div className="mb-10">
        <Wordmark />
      </div>
      <Navigation />
    </div>
  );
}
