import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { alertName, alertStatus, formatSince } from '../utils/format';

const AlertContext = createContext(null);

export function useAlerts() {
  return useContext(AlertContext);
}

export function AlertProvider({ children }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const seen = useRef(new Set());
  const primed = useRef(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await api.get('/api/notifications');
        if (!active) return;
        const next = response.data.data.items || [];

        if (primed.current && permission === 'granted') {
          next.forEach((item) => {
            if (!seen.current.has(item.id) && !item.readAt && item.kind === 'down') {
              showPopup(item);
            }
          });
        }

        next.forEach((item) => seen.current.add(item.id));
        primed.current = true;
        setItems(next);
        setUnreadCount(response.data.data.unreadCount || 0);
      } catch {
        // The rest of the page still works if alerts cannot load.
      }
    }

    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [permission]);

  async function markRead(id) {
    await api.post(`/api/notifications/${id}/read`);
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, readAt: new Date().toISOString() } : item)),
    );
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  async function markAllRead() {
    await api.post('/api/notifications/read');
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    setUnreadCount(0);
  }

  function showPopup(item) {
    const popup = new Notification(alertName(item), {
      body: `${alertStatus(item)} since ${formatSince(item.since || item.createdAt)}`,
      tag: `pulsewatch-${item.id}`,
    });
    popup.onclick = () => {
      window.focus();
      const target = item.incidentId ? `/incidents/${item.incidentId}` : '/alerts';
      window.location.assign(target);
      popup.close();
    };
  }

  async function enablePopups() {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      const popup = new Notification('PulseWatch', {
        body: 'This computer will be told when a website stops working. Keep this tab open.',
        tag: 'pulsewatch-enabled',
      });
      popup.onclick = () => {
        window.focus();
        popup.close();
      };
    }
  }

  return (
    <AlertContext.Provider
      value={{ items, unreadCount, open, setOpen, permission, markRead, markAllRead, enablePopups }}
    >
      {children}
    </AlertContext.Provider>
  );
}

function NotifyNote({ permission, onEnable }) {
  if (permission === 'default') {
    return (
      <div className="alert-enable">
        <p>Get a popup on this computer when a website stops working. This tab has to stay open.</p>
        <button type="button" className="button" onClick={onEnable}>
          Turn on notifications
        </button>
      </div>
    );
  }
  if (permission === 'granted') {
    return <p className="hint alert-hint">Popups are on. Keep this tab open.</p>;
  }
  if (permission === 'denied') {
    return <p className="hint alert-hint">Popups are blocked in this browser.</p>;
  }
  return null;
}

export function AlertButton() {
  const alerts = useAlerts();
  const navigate = useNavigate();
  const panelRef = useRef(null);
  const open = alerts?.open || false;
  const setOpen = alerts?.setOpen;

  useEffect(() => {
    if (!open || !setOpen) return undefined;

    function onPointerDown(event) {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, setOpen]);

  if (!alerts) return null;
  const { unreadCount, items } = alerts;
  const failing = items.filter((item) => item.kind === 'down');

  return (
    <div className="bell" ref={panelRef}>
      <button
        type="button"
        className={open ? 'button alert-trigger' : 'button ghost alert-trigger'}
        aria-label={unreadCount > 0 ? `Alerts, ${unreadCount} new` : 'Alerts'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg className="bell-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2.5 6.5 3 8H3c.5-1.5 3-3 3-8" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        <span className="alert-label">Alerts{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
        {unreadCount > 0 ? <span className="alert-badge">{unreadCount}</span> : null}
      </button>
      {open ? (
        <div className="bell-panel" role="region" aria-label="Alerts">
          {failing.length === 0 ? <p className="muted alert-empty">No websites are failing.</p> : null}
          <ul className="alert-menu">
            {failing.map((item) => {
              const name = alertName(item);
              return (
                <li key={item.id}>
                  <div
                    className="alert-row"
                    onDoubleClick={() => {
                      setOpen(false);
                      navigate('/alerts');
                    }}
                  >
                    <span className="alert-row-text">
                      <strong>{name}</strong>
                      <span>
                        {alertStatus(item)} · Since {formatSince(item.since || item.createdAt)}
                      </span>
                    </span>
                    <Link
                      className="alert-arrow"
                      to={`/incidents/${item.incidentId}`}
                      aria-label={`Open the problem for ${name}`}
                      title="Open this problem"
                      onClick={() => setOpen(false)}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M7 4l6 6-6 6" />
                      </svg>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {failing.length > 0 ? (
            <p className="hint alert-hint">Double-click a row for the full reason.</p>
          ) : null}
          <NotifyNote permission={alerts.permission} onEnable={alerts.enablePopups} />
        </div>
      ) : null}
    </div>
  );
}
