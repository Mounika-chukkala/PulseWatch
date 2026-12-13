import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AlertButton, AlertProvider } from './Alerts';
import { useAuth } from '../context/AuthContext';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initial = (user?.name || '?').trim().charAt(0).toUpperCase();

  function onLogout() {
    logout();
    navigate('/login');
  }

  return (
    <AlertProvider>
      <div className="shell">
        <header className="topbar">
          <NavLink to="/" className="brand" title="Back to the list of websites">
            <span className="mark" aria-hidden="true">
              <svg viewBox="0 0 32 32">
                <path d="M3 17h6l2.5-6 4 12 2.5-6H29" />
              </svg>
            </span>
          PulseWatch
        </NavLink>
        <nav className="nav">
          <NavLink to="/" end title="Addresses PulseWatch visits for you">
            Websites
          </NavLink>
          <NavLink to="/incidents" title="Websites that failed 3 visits in a row">
            Problems
          </NavLink>
        </nav>
        <div className="account">
          <AlertButton />
          <span className="account-name">{user?.name}</span>
          <span className="avatar" title={user?.name || 'Account'}>
            {initial}
          </span>
          <button type="button" className="button ghost" onClick={onLogout}>
            Log out
          </button>
        </div>
        </header>
        <main className="main">
          <Outlet />
        </main>
      </div>
    </AlertProvider>
  );
}
