import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminShop from './AdminShop.jsx';

const KEY = 'lp-admin-key';
const dayLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

// Admin shows one thing: how many people visited the site.
// The passcode is checked by the stats function, never in the browser.
export default function AdminDashboard() {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } });
  const [draft, setDraft] = useState('');
  const [data, setData] = useState(null);
  const [state, setState] = useState(key ? 'loading' : 'locked');   // locked | loading | ready | error
  const [message, setMessage] = useState('');

  const load = useCallback(async (k) => {
    setState('loading'); setMessage('');
    try {
      const res = await fetch('/.netlify/functions/stats', { headers: { 'x-admin-key': k } });
      if (res.status === 401) { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setKey(''); setState('locked'); setMessage('That passcode is not right. After 5 wrong tries the admin locks for 30 minutes.'); return; }
      if (res.status === 429) { const d = await res.json().catch(() => ({})); try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setKey(''); setState('locked'); setMessage(d.message || 'Too many wrong passcodes. Try again later.'); return; }
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      try { sessionStorage.setItem(KEY, k); } catch { /* ignore */ }
      setKey(k);
      setState('ready');
    } catch {
      setState('error');
      setMessage('The visitor count could not be loaded. It only works on the live site, not on the local dev server.');
    }
  }, []);

  useEffect(() => { if (key) load(key); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const unlock = (e) => { e.preventDefault(); if (draft.trim()) load(draft.trim()); };
  const lock = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setKey(''); setData(null); setDraft(''); setState('locked'); };

  if (state === 'locked' || (state === 'error' && !data && !key)) {
    return (
      <main className="page page--narrow admin">
        <h1 className="h-display h-1">Admin</h1>
        <form className="form" onSubmit={unlock}>
          <label className="field">Passcode
            <input className="input" type="password" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="current-password" autoFocus />
          </label>
          {message && <p className="alert" role="alert">{message}</p>}
          <button type="submit" className="btn btn--solid">Open admin</button>
        </form>
        <p className="admin__back"><Link className="textlink" to="/">Back to the site</Link></p>
      </main>
    );
  }

  const days = data?.days || [];
  const peak = Math.max(1, ...days.map((d) => d.count));

  return (
    <main className="page page--narrow admin">
      <h1 className="h-display h-1">Admin</h1>
      {key && <AdminShop adminKey={key} />}
      <h2 className="h-display h-2 admin__sub">Visitors</h2>
      {state === 'loading' && !data && <p className="muted">Loading…</p>}
      {state === 'error' && <p className="alert" role="alert">{message}</p>}
      {data && (
        <>
          <div className="admin__stats">
            <div><span>All time</span><strong>{data.total.toLocaleString('en-IN')}</strong></div>
            <div><span>Today</span><strong>{data.today.toLocaleString('en-IN')}</strong></div>
            <div><span>Last 7 days</span><strong>{data.week.toLocaleString('en-IN')}</strong></div>
            <div><span>Live try-ons today</span><strong>{(data.tryonToday || 0).toLocaleString('en-IN')}</strong></div>
            <div><span>Live try-ons, 7 days</span><strong>{(data.tryonWeek || 0).toLocaleString('en-IN')}</strong></div>
          </div>
          <h2 className="h-display h-3 admin__sub">Last 14 days</h2>
          <ul className="admin__days">
            {days.map((d) => (
              <li key={d.date}>
                <span>{dayLabel(d.date)}</span>
                <i aria-hidden="true"><b style={{ transform: `scaleX(${d.count / peak})` }} /></i>
                <strong>{d.count}</strong>
              </li>
            ))}
          </ul>
          <p className="tiny muted">One visit is counted per browser per day. Each order also arrives by email. Each live try-on lasts up to about a minute and is billed by Decart (about $0.02 a second); the exact spend is on platform.decart.ai.</p>
        </>
      )}
      <div className="row-actions admin__actions">
        <button type="button" className="btn btn--line" onClick={() => load(key)} disabled={state === 'loading'}>{state === 'loading' ? 'Refreshing…' : 'Refresh'}</button>
        <button type="button" className="btn btn--text" onClick={lock}>Lock</button>
        <Link className="btn btn--text" to="/">Back to the site</Link>
      </div>
    </main>
  );
}
