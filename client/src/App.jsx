// ORDEXA app shell — landing, auth card, sidebar/bottom-nav, dashboard.
import React, { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api/client';
import { Logo, Character, GoogleButton, useBackClose } from './components/ui';
import { today, weekDays, greeting, fmtLong, parse, expressionFor } from './lib/dates';
import { TodayPage, WeeklyPage, MonthlyPage } from './pages/TaskPages';
import { YearlyPage, NotesPage } from './pages/YearlyNotes';
import { CalendarPage, CharactersPage, SettingsPage } from './pages/CalendarCharactersSettings';
import { PrivacyPage, TermsPage, ContactPage } from './pages/Legal';
import { checkReminders } from './lib/reminders';

const NAV = [
  ['dashboard', 'Dashboard', '⌂'], ['today', 'Today', '✓'], ['weekly', 'Weekly', '▦'],
  ['monthly', 'Monthly', '▤'], ['yearly', 'Yearly', '◎'], ['notes', 'Notes', '✎'],
  ['calendar', 'Calendar', '▣'], ['characters', 'Characters', '◉'], ['settings', 'Settings', '⚙'],
];

const PAGE_KEYS = NAV.map(([k]) => k);
const pageFromHash = () => {
  const key = window.location.hash.replace('#/', '').replace('#', '');
  return PAGE_KEYS.includes(key) ? key : 'dashboard';
};

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [page, setPage] = useState(pageFromHash);
  const [authView, setAuthView] = useState(null); // 'signup' | 'login'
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
    refresh();
  }, [refresh, toast]);

  // Reminders: checked every minute while ORDEXA is open (browser
  // notifications; a closed browser cannot be woken yet).
  useEffect(() => {
    if (!data) return undefined;
    checkReminders(data);
    const id = setInterval(() => checkReminders(data), 60000);
    return () => clearInterval(id);
  }, [data]);

  // Unique, descriptive title for every screen (tabs, history, audits).
  useEffect(() => {
    const titles = {
      dashboard: 'Dashboard — ORDEXA', today: 'Today — ORDEXA', weekly: 'Weekly — ORDEXA',
      monthly: 'Monthly — ORDEXA', yearly: 'Yearly — ORDEXA', notes: 'Notes — ORDEXA',
      calendar: 'Calendar — ORDEXA', characters: 'Characters — ORDEXA', settings: 'Settings — ORDEXA',
    };
    document.title = authView === 'signup' ? 'Sign up — ORDEXA'
      : authView === 'login' ? 'Log in — ORDEXA'
      : data ? (titles[page] || 'ORDEXA — Everything in its place')
      : 'ORDEXA — Everything in its place';
  }, [page, authView, data]);

  // Browser/mouse Back & Forward move between in-app screens
  // (hash history), instead of leaving the website entirely.
  useEffect(() => {
    const onPop = () => { setPage(pageFromHash()); setMoreOpen(false); window.scrollTo({ top: 0 }); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const logout = () => {
    setToken(null); setData(null); setPage('dashboard');
    window.history.replaceState({}, '', window.location.pathname);
    document.documentElement.dataset.theme = 'Warm';
  };
  const go = (p) => {
    setMoreOpen(false);
    if (p !== page) window.history.pushState({ page: p }, '', `#/${p}`);
    setPage(p); window.scrollTo({ top: 0 });
  };

  // Public pages — no login needed (Google OAuth branding links here).
  if (window.location.pathname === '/privacy') return <PrivacyPage />;
  if (window.location.pathname === '/terms') return <TermsPage />;
  if (window.location.pathname === '/contact') return <ContactPage />;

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
          <button className="btn-black btn-hero" onClick={() => setAuthView('signup')}>Get Started</button>
          <div className="landing-char"><Character name="Pebble" expression="Welcoming" size={190} /></div>
        </main>
        <LandingFeatures onStart={() => setAuthView('signup')} />
        <footer className="landing-foot">
          ORDEXA is a personal organisation tool. It does not diagnose or treat any medical condition.<br />
          Your notes and lists are private to your account.<br />
          <a href="/contact">Contact</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms and Conditions</a> ·{' '}
          <a href="mailto:ptanvi628@gmail.com">ptanvi628@gmail.com</a> ·{' '}
          <a href="https://github.com/tanvipatel-16/ORDEXA" target="_blank" rel="noreferrer">GitHub</a>
        </footer>
        {authView && (
          <AuthCard view={authView} setView={setAuthView} toast={toast}
            onLoggedIn={async () => { setAuthView(null); setLoading(true); await refresh(); }} />
        )}
        {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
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
            <button key={key} type="button" className={`nav-item ${page === key ? 'active' : ''}`} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}>
              <span className="nav-dot" />{label}
            </button>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}</span>
          <div className="minw-0">
            <div className="u-name">{user.name}</div>
            <div className="u-sub">Personal workspace</div>
          </div>
          <button className="logout-btn" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="main">
        <header className="mobile-topbar">
          <Logo />
          <span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}</span>
        </header>
        {pages[page]}
      </main>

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
        <MoreSheet onClose={() => setMoreOpen(false)}>
            {NAV.filter(([k]) => ['monthly', 'yearly', 'calendar', 'characters', 'settings'].includes(k)).map(([key, label]) => (
              <button key={key} type="button" className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => go(key)}>
                <span className="nav-dot" />{label}
              </button>
            ))}
            <button type="button" className="nav-item" onClick={logout}><span className="nav-dot" />Log out</button>
        </MoreSheet>
      )}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}

// Public feature preview below the hero — CSS/SVG mock cards in the
// existing design, so visitors can see what the app does before signing up.
function LandingFeatures({ onStart }) {
  const plans = [
    ['Today', 'Plan the day, tick things off.'],
    ['Weekly', 'Monday to Sunday, at a glance.'],
    ['Monthly', 'The month, week by week.'],
    ['Yearly', 'Goals and big dates in view.'],
  ];
  return (
    <section className="landing-features" aria-label="What ORDEXA does">
      <div className="eyebrow">Inside ORDEXA</div>
      <h2>One calm place for the whole year.</h2>

      <div className="feature-grid">
        <article className="feature-card feature-wide">
          <div className="feature-copy">
            <h3>Today, Weekly, Monthly, Yearly</h3>
            <p>Four gentle views of the same lists — from this morning to the whole year.</p>
            <div className="plan-chips">
              {plans.map(([name, sub]) => (
                <span key={name} className="plan-chip"><b>{name}</b>{sub}</span>
              ))}
            </div>
          </div>
          <div className="mock-card" aria-hidden="true">
            <div className="mock-head"><span>Today</span><span className="mock-count">2 of 4 done</span></div>
            <div className="mock-row done"><span className="mock-tick">✓</span><span>Morning walk</span></div>
            <div className="mock-row done"><span className="mock-tick">✓</span><span>Send the invoice</span></div>
            <div className="mock-row"><span className="mock-tick empty" /><span>Reply to the design brief</span></div>
            <div className="mock-row"><span className="mock-tick empty" /><span>Pick up groceries</span></div>
            <div className="mock-progress"><span className="w-half" /></div>
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-copy">
            <h3>Notes</h3>
            <p>Lists, ideas and packing notes — searchable, pinned, private.</p>
          </div>
          <div className="mock-card mock-note" aria-hidden="true">
            <b>Trip packing list</b>
            <span>✓ Charger and cable</span>
            <span>✓ Notebook</span>
            <span className="mock-faint">○ Water bottle</span>
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-copy">
            <h3>Calendar</h3>
            <p>Days that matter, marked with a dot. Tap a day to see its list.</p>
          </div>
          <div className="mock-card mock-cal" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className={`mock-day ${i === 9 ? 'selected' : ''}`}>
                {i + 1}{(i === 3 || i === 9 || i === 12) && <i />}
              </span>
            ))}
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-copy">
            <h3>A companion, not a streak</h3>
            <p>Pebble and friends react to your progress — encouragement, never guilt.</p>
          </div>
          <div className="mock-chars" aria-hidden="true">
            <Character name="Pebble" expression="Welcoming" size={76} />
            <Character name="Sunny" expression="Celebrating" size={76} />
            <Character name="Cloud" expression="Calm" size={76} />
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-copy">
            <h3>The satisfying tick</h3>
            <p>Every task ends with a small, calm moment of done.</p>
          </div>
          <div className="mock-card" aria-hidden="true">
            <div className="mock-row done big"><span className="mock-tick">✓</span><span>One gentle step at a time</span></div>
          </div>
        </article>
      </div>

      <button className="btn-black btn-hero" onClick={onStart}>Get Started</button>
    </section>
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
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthTasks = (data.monthlyTasks || []).filter((x) => x.month === monthKey);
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
          <h1 className="dash-h1">{greeting()}, {data.user.name.split(' ')[0]}</h1>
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
// Sign up = Continue with Google only. Login = Google + email/password.
function AuthCard({ view, setView, toast, onLoggedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useBackClose(() => setView(null));

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setView(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setView]);

  async function login(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api('/auth/login', { method: 'POST', body: { email, password } });
      setToken(r.token); await onLoggedIn();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth-backdrop" onClick={close}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="ORDEXA account">
        <button type="button" className="auth-close" onClick={close} aria-label="Close">✕</button>
        <div className="auth-tabs">
          <button type="button" className={view === 'signup' ? 'active' : ''} onClick={() => { setView('signup'); setError(''); }}>Sign up</button>
          <button type="button" className={view !== 'signup' ? 'active' : ''} onClick={() => { setView('login'); setError(''); }}>Log in</button>
        </div>
        {error && <div className="form-error">{error}</div>}

        {view === 'signup' && (
          <>
            <h2>Create your account</h2>
            <p className="auth-sub">Start organising in under a minute.</p>
            <GoogleButton />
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
              <div className="field"><label htmlFor="auth-email">Email address</label>
                <input id="auth-email" type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required autoComplete="email" /></div>
              <div className="field"><label htmlFor="auth-password">Password</label>
                <div className="pass-wrap">
                  <input id="auth-password" type={show ? 'text' : 'password'} value={password} maxLength={128} onChange={(e) => setPassword(e.target.value)} placeholder="Your ORDEXA password" required autoComplete="current-password" />
                  <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
                </div></div>
              <button className="btn-black" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
            </form>
            <p className="auth-switch">New to ORDEXA? <button type="button" onClick={() => setView('signup')}>Sign up</button></p>
          </>
        )}

        <p className="auth-terms">By continuing, you agree to our <a href="/terms">Terms and Conditions</a> and <a href="/privacy">Privacy Policy</a>.</p>
      </div>
    </div>
  );
}

// Mobile "More" sheet — Back closes it instead of leaving the site.
function MoreSheet({ onClose, children }) {
  const close = useBackClose(onClose);
  return (
    <div className="more-sheet" onClick={close}>
      <div className="more-card" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}
