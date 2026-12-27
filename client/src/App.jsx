// ORDEXA app shell — landing, auth card, sidebar/bottom-nav, dashboard.
import React, { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api/client';
import { Logo, Character, GoogleButton } from './components/ui';
import { today, weekDays, greeting, fmtLong, parse, expressionFor } from './lib/dates';
import { TodayPage, WeeklyPage, MonthlyPage } from './pages/TaskPages';
import { YearlyPage, NotesPage } from './pages/YearlyNotes';
import { CalendarPage, CharactersPage, SettingsPage } from './pages/CalendarCharactersSettings';
import { PrivacyPage, TermsPage } from './pages/Legal';

const NAV = [
  ['dashboard', 'Dashboard', '⌂'], ['today', 'Today', '✓'], ['weekly', 'Weekly', '▦'],
  ['monthly', 'Monthly', '▤'], ['yearly', 'Yearly', '◎'], ['notes', 'Notes', '✎'],
  ['calendar', 'Calendar', '▣'], ['characters', 'Characters', '◉'], ['settings', 'Settings', '⚙'],
];

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [page, setPage] = useState('dashboard');
  const [authView, setAuthView] = useState(null); // 'signup' | 'login' | 'forgot' | 'reset'
  const [toastMsg, setToastMsg] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setData(null); return; }
    try {
      const d = await api('/bootstrap');
      setData(d);
      document.documentElement.dataset.theme = d.user.appearance || 'Warm';
    } catch {
      setToken(null); setData(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname === '/auth/callback' && params.get('token')) {
      setToken(params.get('token'));
      window.history.replaceState({}, '', '/');
      setLoading(true);
    }
    if (params.get('auth') === 'failed') {
      toast('Google login did not finish. Please try again.');
      window.history.replaceState({}, '', '/');
    }
    if (params.get('reset')) setAuthView('reset');
    refresh();
  }, [refresh, toast]);

  const logout = () => { setToken(null); setData(null); setPage('dashboard'); document.documentElement.dataset.theme = 'Warm'; };
  const go = (p) => { setPage(p); setMoreOpen(false); window.scrollTo({ top: 0 }); };

  // Public pages — no login needed (Google OAuth branding links here).
  if (window.location.pathname === '/privacy') return <PrivacyPage />;
  if (window.location.pathname === '/terms') return <TermsPage />;

  if (loading) return <div className="loading">Opening ORDEXA…</div>;

  if (!data) {
    return (
      <div className="landing">
        <header className="landing-nav">
          <Logo />
          <div className="landing-nav-btns">
            <button className="btn-soft" onClick={() => setAuthView('login')}>Log in</button>
            <button className="btn-black" onClick={() => setAuthView('signup')}>Sign up</button>
          </div>
        </header>
        <main className="landing-hero">
          <div className="eyebrow">Welcome to ORDEXA</div>
          <h1>Everything in its place,<br />and a little calmer.</h1>
          <p>Organise your tasks, remember what matters and manage everyday productivity, one gentle step at a time.</p>
          <button className="btn-black" style={{ padding: '16px 44px', fontSize: 16 }} onClick={() => setAuthView('signup')}>Get Started</button>
          <div className="landing-char"><Character name="Pebble" expression="Welcoming" size={190} /></div>
        </main>
        <footer className="landing-foot">
          ORDEXA is a personal organisation tool. It does not diagnose or treat any medical condition.<br />
          Your notes and lists are private to your account.<br />
          <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms and Conditions</a>
        </footer>
        {authView && (
          <AuthCard view={authView} setView={setAuthView} toast={toast}
            onLoggedIn={async () => { setAuthView(null); setLoading(true); await refresh(); }} />
        )}
        {toastMsg && <div className="toast">{toastMsg}</div>}
      </div>
    );
  }

  const user = data.user;
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const pages = {
    dashboard: <Dashboard data={data} go={go} />,
    today: <TodayPage data={data} refresh={refresh} toast={toast} />,
    weekly: <WeeklyPage data={data} refresh={refresh} toast={toast} />,
    monthly: <MonthlyPage data={data} refresh={refresh} toast={toast} />,
    yearly: <YearlyPage data={data} refresh={refresh} toast={toast} />,
    notes: <NotesPage data={data} refresh={refresh} toast={toast} />,
    calendar: <CalendarPage data={data} refresh={refresh} toast={toast} />,
    characters: <CharactersPage data={data} refresh={refresh} toast={toast} />,
    settings: <SettingsPage data={data} refresh={refresh} toast={toast} onLogout={logout} />,
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          {NAV.map(([key, label]) => (
            <button key={key} type="button" className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => go(key)}>
              <span className="nav-dot" />{label}
            </button>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}</span>
          <div style={{ minWidth: 0 }}>
            <div className="u-name">{user.name}</div>
            <div className="u-sub">Personal workspace</div>
          </div>
          <button className="logout-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="main">{pages[page]}</main>

      <nav className="bottom-nav">
        {[['dashboard', 'Home', '⌂'], ['today', 'Today', '✓'], ['weekly', 'Weekly', '▦'], ['notes', 'Notes', '✎']].map(([key, label, icon]) => (
          <button key={key} type="button" className={page === key ? 'active' : ''} onClick={() => go(key)}>
            <span className="bn-icon">{icon}</span>{label}
          </button>
        ))}
        <button type="button" className={['monthly', 'yearly', 'calendar', 'characters', 'settings'].includes(page) ? 'active' : ''} onClick={() => setMoreOpen(true)}>
          <span className="bn-icon">•••</span>More
        </button>
      </nav>
      {moreOpen && (
        <div className="more-sheet" onClick={() => setMoreOpen(false)}>
          <div className="more-card" onClick={(e) => e.stopPropagation()}>
            {NAV.filter(([k]) => ['monthly', 'yearly', 'calendar', 'characters', 'settings'].includes(k)).map(([key, label]) => (
              <button key={key} type="button" className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => go(key)}>
                <span className="nav-dot" />{label}
              </button>
            ))}
            <button type="button" className="nav-item" onClick={logout}><span className="nav-dot" />Log out</button>
          </div>
        </div>
      )}
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </div>
  );
}

function Dashboard({ data, go }) {
  const t = today();
  const todays = data.tasks.filter((x) => x.dueDate === t);
  const done = todays.filter((x) => x.isDone).length;
  const pending = todays.length - done;
  const week = weekDays(t);
  const weekTasks = data.tasks.filter((x) => week.includes(x.dueDate));
  const now = new Date();
  const monthTasks = data.tasks.filter((x) => { const d = parse(x.dueDate); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); });
  const pct = todays.length ? Math.round((done / todays.length) * 100) : 0;
  const expr = data.user.characterReactions ? expressionFor(pct, todays.length) : 'Calm';
  const cards = [
    ['today', 'Today', "Plan your day and tick off what's next.", `${pending} pending`, '✓', 'tile-today'],
    ['weekly', 'Weekly', 'See how the week fills up, Monday to Sunday.', `${weekTasks.length} tasks`, '▦', 'tile-weekly'],
    ['monthly', 'Monthly', 'The whole month, week by week, calmly in view.', `${monthTasks.length} tasks`, '▤', 'tile-monthly'],
    ['yearly', 'Yearly', 'Keep long-term goals and big dates in view.', `${data.goals.length} goals`, '◎', 'tile-yearly'],
    ['notes', 'Notes', 'Jot down ideas, lists and anything to remember.', `${data.notes.length} notes`, '✎', 'tile-notes'],
  ];
  return (
    <>
      <div className="dash-top">
        <div>
          <h1 style={{ fontSize: 'clamp(28px,4vw,38px)', fontWeight: 800 }}>{greeting()}, {data.user.name.split(' ')[0]}</h1>
          <div className="page-sub">{fmtLong(t)} · {pending} task{pending === 1 ? '' : 's'} still open today</div>
        </div>
        <div className="dash-progress-note">
          <span>{done} of {todays.length} done today</span>
          <Character name={data.user.character} expression={expr} size={72} />
        </div>
      </div>
      <div className="dash-cards">
        {cards.map(([key, title, sub, count, icon, tile]) => (
          <button key={key} type="button" className="dash-card" onClick={() => go(key)}>
            <span className={`tile ${tile}`}>{icon}</span>
            <span><h3>{title}</h3><p>{sub}</p></span>
            <span className="dash-count">{count}</span>
            <span className="dash-arrow">›</span>
          </button>
        ))}
      </div>
    </>
  );
}

// Auth card — same system as CookedGPT:
// Sign up = Continue with Google only. Login = Google + email/password + Forgot.
function AuthCard({ view, setView, toast, onLoggedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => setView(null);

  async function login(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api('/auth/login', { method: 'POST', body: { email, password } });
      setToken(r.token); await onLoggedIn();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function forgot(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api('/auth/forgot', { method: 'POST', body: { email } }); setOk(r.message); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function reset(e) {
    e.preventDefault(); setBusy(true); setError('');
    const token = new URLSearchParams(window.location.search).get('reset');
    try {
      const r = await api('/auth/reset', { method: 'POST', body: { token, password } });
      window.history.replaceState({}, '', '/');
      setOk(r.message); setView('login');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth-backdrop" onClick={close}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="ORDEXA account">
        <div className="auth-tabs">
          <button type="button" className={view === 'signup' ? 'active' : ''} onClick={() => { setView('signup'); setError(''); setOk(''); }}>Sign up</button>
          <button type="button" className={view !== 'signup' ? 'active' : ''} onClick={() => { setView('login'); setError(''); setOk(''); }}>Log in</button>
        </div>
        {error && <div className="form-error">{error}</div>}
        {ok && <div className="form-ok">{ok}</div>}

        {view === 'signup' && (
          <>
            <h2>Create your account</h2>
            <p className="auth-sub">Start organising in under a minute.</p>
            <GoogleButton />
            <p className="auth-sub" style={{ textAlign: 'center', margin: '18px 0 0' }}>
              One tap, no password to remember.<br />Google shares your name and verified email; we never see your Google password.
            </p>
            <p className="auth-switch">Already have an account? <button type="button" onClick={() => setView('login')}>Log in</button></p>
          </>
        )}

        {view === 'login' && (
          <>
            <h2>Welcome back</h2>
            <p className="auth-sub">Everything in its place, and a little calmer.</p>
            <GoogleButton />
            <div className="or-divider">or</div>
            <form onSubmit={login}>
              <div className="field"><label>Email address</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required autoComplete="email" /></div>
              <div className="field"><label>Password</label>
                <div className="pass-wrap">
                  <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your ORDEXA password" required autoComplete="current-password" />
                  <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
                </div></div>
              <button type="button" className="forgot-link" onClick={() => { setView('forgot'); setError(''); setOk(''); }}>Forgot password?</button>
              <button className="btn-black" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
            </form>
            <p className="auth-switch">New to ORDEXA? <button type="button" onClick={() => setView('signup')}>Sign up</button></p>
          </>
        )}

        {view === 'forgot' && (
          <>
            <h2>Forgot password?</h2>
            <p className="auth-sub">Enter your email and we will send a reset link if your account has a password.</p>
            <form onSubmit={forgot}>
              <div className="field"><label>Email address</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required /></div>
              <button className="btn-black" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            </form>
            <p className="auth-switch"><button type="button" onClick={() => setView('login')}>Back to log in</button></p>
          </>
        )}

        {view === 'reset' && (
          <>
            <h2>Set a new password</h2>
            <p className="auth-sub">Choose a password of at least 8 characters.</p>
            <form onSubmit={reset}>
              <div className="field"><label>New password</label>
                <div className="pass-wrap">
                  <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required />
                  <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
                </div></div>
              <button className="btn-black" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
            </form>
          </>
        )}

        <p className="auth-terms">By continuing, you agree to our <a href="/terms">Terms and Conditions</a> and <a href="/privacy">Privacy Policy</a>.</p>
      </div>
    </div>
  );
}
