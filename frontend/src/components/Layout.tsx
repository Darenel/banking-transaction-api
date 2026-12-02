import { NavLink, Outlet } from 'react-router-dom';
import { SimulationBadge } from './Money';

const NAV = [
  { to: '/', label: 'Overview', end: true },
  { to: '/transfers', label: 'Transfers', end: true },
  { to: '/transfers/new', label: 'New transfer', end: true },
];

export function Layout() {
  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">BT</span>
          <span className="brand__name">Banking Transaction</span>
        </div>
        <SimulationBadge />
        <nav aria-label="Sections" className="topnav">
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'topnav__link is-active' : 'topnav__link')}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <div className="sim-strip" role="note">
        Local simulation · sample accounts · no real funds or currency conversion
      </div>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
