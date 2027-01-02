// Calendar, Characters, Settings pages.
import React, { useEffect, useState } from 'react';
import { api, getToken } from '../api/client';
import { Character, CHARACTERS, EXPRESSIONS, Toggle, PRIORITY_COLOR, ConfirmDelete } from '../components/ui';
import { today, toStr, parse, fmtLong, expressionFor, pad } from '../lib/dates';
import { useTaskActions } from './TaskPages';
import { enableNotifications, notificationPermission, testNotification } from '../lib/reminders';

export function CalendarPage({ data, refresh, toast }) {
  const { openAdd, modalEl } = useTaskActions(refresh, toast, data.user.character);
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState(today());
  const first = new Date(cursor.y, cursor.m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday first
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(cursor.y, cursor.m, 1 - startOffset + i);
    return { str: toStr(d), day: d.getDate(), inMonth: d.getMonth() === cursor.m };
  });
  const move = (n) => setCursor((c) => { const d = new Date(c.y, c.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const selectedTasks = data.tasks.filter((t) => t.dueDate === selected);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h1>
          <div className="page-sub">Mark the days that matter. Dots show priority.</div>
        </div>
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => move(-1)} aria-label="Previous month">‹</button>
          <button className="icon-btn" onClick={() => move(1)} aria-label="Next month">›</button>
          <button className="btn-black" onClick={() => { setCursor({ y: now.getFullYear(), m: now.getMonth() }); setSelected(today()); }}>Today</button>
        </div>
      </div>
      <div className="cal-grid-wrap">
        <div>
          <div className="cal-head-row">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid">
            {cells.map((c) => {
              const dayTasks = data.tasks.filter((t) => t.dueDate === c.str);
              return (
                <button key={c.str} type="button"
                  className={`cal-cell ${c.inMonth ? '' : 'out'} ${c.str === selected ? 'selected' : ''}`}
                  onClick={() => setSelected(c.str)}>
                  <span>{c.day}</span>
                  <span className="cal-dots">
                    {dayTasks.slice(0, 4).map((t) => <span key={t.id} className="priority-dot" style={{ background: PRIORITY_COLOR[t.priority], width: 7, height: 7 }} />)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--sage)', fontWeight: 700, fontSize: 13.5 }}>
            {parse(selected).toLocaleDateString('en-IN', { weekday: 'long' })}
          </div>
          <h3 style={{ fontSize: 22, fontWeight: 800, margin: '4px 0 10px' }}>
            {parse(selected).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}
          </h3>
          {selectedTasks.length === 0 && <div className="empty">Nothing marked this day.</div>}
          {selectedTasks.map((t) => (
            <div className="cal-task" key={t.id}>
              <span className="priority-dot" style={{ background: PRIORITY_COLOR[t.priority], marginTop: 7 }} />
              <div><b style={t.isDone ? { textDecoration: 'line-through', color: 'var(--muted)' } : {}}>{t.title}</b>
                <span>{t.timeLabel} · {t.category}</span></div>
            </div>
          ))}
          <button className="btn-black" style={{ width: '100%', marginTop: 18, borderRadius: 14 }} onClick={() => openAdd(selected)}>
            Add to {parse(selected).getDate()} {parse(selected).toLocaleDateString('en-IN', { month: 'long' })}
          </button>
          <div className="section-label" style={{ marginTop: 22 }}>Priority</div>
          <div className="legend">
            {['High', 'Medium', 'Low'].map((p) => <span key={p}><span className="priority-dot" style={{ background: PRIORITY_COLOR[p] }} />{p === 'Medium' ? 'Moderate' : p}</span>)}
          </div>
        </div>
      </div>
      {modalEl}
    </>
  );
}

export function CharactersPage({ data, refresh, toast }) {
  const todays = data.tasks.filter((t) => t.dueDate === today());
  const done = todays.filter((t) => t.isDone).length;
  const pct = todays.length ? Math.round((done / todays.length) * 100) : 0;
  const expr = data.user.characterReactions ? expressionFor(pct, todays.length) : 'Calm';
  async function pick(name) {
    try { await api('/me', { method: 'PUT', body: { character: name } }); await refresh(); toast(`${name} is now your companion.`); }
    catch (e) { toast(e.message); }
  }
  const current = CHARACTERS[data.user.character] || CHARACTERS.Pebble;
  return (
    <>
      <div className="page-head">
        <div><h1>Your character</h1><div className="page-sub">Pick the companion that keeps you company. Change it anytime.</div></div>
      </div>
      <div className="char-grid">
        <div className="card char-hero">
          <Character name={data.user.character} expression={expr} size={210} />
          <h3>{data.user.character}</h3>
          <p>{current.blurb}</p>
          <div className="current-badge">Your current character</div>
          <p style={{ fontSize: 13, marginTop: 12 }}>Expression follows your daily progress — right now: <b>{expr}</b> ({pct}% of today done)</p>
        </div>
        <div>
          <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 14 }}>Choose a character</h3>
          <div className="char-pick">
            {Object.keys(CHARACTERS).map((name) => (
              <button key={name} type="button" className={`char-option ${data.user.character === name ? 'active' : ''}`} onClick={() => pick(name)}>
                <Character name={name} expression="Calm" size={84} />{name}
              </button>
            ))}
          </div>
          <h3 style={{ fontSize: 17, fontWeight: 800, margin: '26px 0 4px' }}>Expressions</h3>
          <div className="expr-row">
            {EXPRESSIONS.map((e) => (
              <div key={e} className={`expr-item ${expr === e ? 'active' : ''}`}>
                <Character name={data.user.character} expression={e} size={56} />{e}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function SettingsPage({ data, refresh, toast, onLogout }) {
  const user = data.user;
  const [name, setName] = useState(user.name);
  const [editing, setEditing] = useState(null); // 'name' | 'timezone' | 'language' | 'password'
  const [tz, setTz] = useState(user.timezone);
  const [lang, setLang] = useState(user.language);
  const [notifPerm, setNotifPerm] = useState(notificationPermission());
  useEffect(() => { setName(user.name); setTz(user.timezone); setLang(user.language); }, [user.name, user.timezone, user.language]);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [deleteText, setDeleteText] = useState('');
  const [confirmAccount, setConfirmAccount] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  async function update(patch, msg) {
    try { await api('/me', { method: 'PUT', body: patch }); await refresh(); if (msg) toast(msg); }
    catch (e) { toast(e.message); }
  }
  async function savePassword(e) {
    e.preventDefault();
    try {
      const r = await api('/me/password', { method: 'POST', body: pw });
      setPw({ currentPassword: '', newPassword: '' }); await refresh(); toast(r.message);
    } catch (err) { toast(err.message); }
  }
  async function exportData() {
    try {
      const res = await fetch('/api/me/export', { headers: { Authorization: `Bearer ${getToken()}` } });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'ordexa-export.json'; a.click();
      URL.revokeObjectURL(a.href); toast('Your data downloaded.');
    } catch { toast('Export failed. Please try again.'); }
  }
  async function deleteAccount() {
    setDeleting(true);
    try { await api('/me', { method: 'DELETE', body: { confirm: deleteText } }); toast('Account deleted.'); onLogout(); }
    catch (e) { toast(e.message); setDeleting(false); }
  }

  return (
    <>
      <div className="page-head">
        <div><h1>Settings</h1><div className="page-sub">Manage your profile, reminders and privacy.</div></div>
      </div>
      <div className="settings-grid">
        <div className="settings-col">
          <div className="card">
            <div className="profile-row">
              <span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}</span>
              <div><h3>{user.name}</h3><p>{user.email}</p></div>
            </div>
            <div className="field" style={{ marginTop: 22 }}><label>Your name</label>
              {editing === 'name' ? (
                <div style={{ display: 'flex', gap: 10 }}>
                  <input value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} />
                  <button className="btn-soft" onClick={async () => { await update({ name }, 'Name saved.'); setEditing(null); }}>Save</button>
                  <button className="btn-soft" onClick={() => { setName(user.name); setEditing(null); }}>Cancel</button>
                </div>
              ) : (
                <div className="readonly-row">
                  <span>{user.name}</span>
                  <button type="button" className="pencil-btn" aria-label="Edit your name" title="Edit" onClick={() => setEditing('name')}>✎</button>
                </div>
              )}</div>
            <div className="kv-grid">
              <div><label>Time zone</label>
                {editing === 'timezone' ? (
                  <div className="edit-stack">
                    <select value={tz} onChange={(e) => setTz(e.target.value)}>
                      <option>India (GMT+5:30)</option><option>UTC</option><option>London (GMT+0)</option>
                      <option>New York (GMT-5)</option><option>Dubai (GMT+4)</option><option>Singapore (GMT+8)</option>
                    </select>
                    <span className="edit-actions">
                      <button className="btn-soft" onClick={async () => { await update({ timezone: tz }, 'Time zone saved.'); setEditing(null); }}>Save</button>
                      <button className="btn-soft" onClick={() => { setTz(user.timezone); setEditing(null); }}>Cancel</button>
                    </span>
                  </div>
                ) : (
                  <div className="readonly-row"><span>{user.timezone}</span>
                    <button type="button" className="pencil-btn" aria-label="Edit time zone" title="Edit" onClick={() => setEditing('timezone')}>✎</button></div>
                )}</div>
              <div><label>Language</label>
                {editing === 'language' ? (
                  <div className="edit-stack">
                    <select value={lang} onChange={(e) => setLang(e.target.value)}>
                      <option>English (India)</option><option>English (US)</option><option>Gujarati</option><option>Hindi</option>
                    </select>
                    <span className="edit-actions">
                      <button className="btn-soft" onClick={async () => { await update({ language: lang }, 'Language saved.'); setEditing(null); }}>Save</button>
                      <button className="btn-soft" onClick={() => { setLang(user.language); setEditing(null); }}>Cancel</button>
                    </span>
                  </div>
                ) : (
                  <div className="readonly-row"><span>{user.language}</span>
                    <button type="button" className="pencil-btn" aria-label="Edit language" title="Edit" onClick={() => setEditing('language')}>✎</button></div>
                )}</div>
            </div>
          </div>
          <div className="card">
            <h3 className="card-title">Reminders</h3>
            {[
              ['reminderDaily', 'Daily summary', 'Each morning at 8:00 AM'],
              ['reminderWeekly', 'Weekly planning', 'Sunday evening, to set up your week'],
              ['reminderDeadline', 'Deadline reminders', 'One day before a due date'],
            ].map(([key, title, sub]) => (
              <div className="setting-row" key={key}>
                <div><b>{title}</b><span>{sub}</span></div>
                <Toggle on={user[key]} onChange={(v) => update({ [key]: v })} label={title} />
              </div>
            ))}
            <div className="reminder-note">
              {notifPerm === 'granted' ? (
                <>
                  <p>Browser notifications are <b>on</b> for this browser. Reminders arrive while ORDEXA is open in a tab.</p>
                  <button type="button" className="btn-soft" onClick={() => { if (!testNotification()) toast('Notification could not be shown.'); }}>
                    Send a test reminder
                  </button>
                </>
              ) : notifPerm === 'denied' ? (
                <p>Notifications are <b>blocked</b> for this site in your browser settings. Allow notifications for ORDEXA there, then come back — reminders arrive while ORDEXA is open in a tab.</p>
              ) : notifPerm === 'unsupported' ? (
                <p>This browser does not support notifications, so reminders cannot arrive here. Try Chrome on your phone or laptop.</p>
              ) : (
                <>
                  <p>Reminders need your permission to show as browser notifications. They arrive while ORDEXA is open in a tab.</p>
                  <button type="button" className="btn-black" onClick={async () => {
                    const perm = await enableNotifications();
                    setNotifPerm(perm);
                    if (perm === 'granted') { testNotification(); toast('Reminders are on for this browser.'); }
                    else if (perm === 'denied') toast('Notifications were blocked. You can allow them in browser settings.');
                  }}>Turn on notifications</button>
                </>
              )}
            </div>
          </div>
          <div className="card">
            <h3 className="card-title">{user.hasPassword ? 'Change password' : 'Set a password'}</h3>
            <p style={{ color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.55 }}>
              {user.hasPassword
                ? 'You can log in with Google or with email + password.'
                : 'You signed up with Google. Set a password if you also want email + password login.'}
            </p>
            {editing !== 'password' ? (
              <div className="readonly-row">
                <span>{user.hasPassword ? '••••••••' : 'Not set'}</span>
                <button type="button" className="pencil-btn" aria-label="Edit password" title="Edit" onClick={() => setEditing('password')}>✎</button>
              </div>
            ) : (
            <form onSubmit={async (e) => { await savePassword(e); setEditing(null); }}>
              {user.hasPassword && (
                <div className="field"><label>Current password</label>
                  <input type="password" value={pw.currentPassword} maxLength={128} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></div>
              )}
              <div className="field"><label>New password</label>
                <input type="password" value={pw.newPassword} minLength={8} maxLength={128} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} placeholder="At least 8 characters" required /></div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn-black">Save password</button>
                <button type="button" className="btn-soft" onClick={() => { setPw({ currentPassword: '', newPassword: '' }); setEditing(null); }}>Cancel</button>
              </div>
            </form>
            )}
          </div>
        </div>
        <div className="settings-col">
          <div className="card">
            <h3 className="card-title">Privacy</h3>
            <div className="setting-row">
              <div><b>Keep notes private</b><span>Only you can read your notes</span></div>
              <Toggle on={user.keepNotesPrivate} onChange={(v) => update({ keepNotesPrivate: v })} label="Keep notes private" />
            </div>
            <div className="setting-row">
              <div><b>Character reactions</b><span>Let your character reflect daily progress</span></div>
              <Toggle on={user.characterReactions} onChange={(v) => update({ characterReactions: v })} label="Character reactions" />
            </div>
          </div>
          <div className="card">
            <h3 className="card-title">Appearance</h3>
            <div className="appearance-row">
              {['Light', 'Warm', 'Dark'].map((a) => (
                <button key={a} type="button" className={user.appearance === a ? 'active' : ''} onClick={() => update({ appearance: a })}>{a}</button>
              ))}
            </div>
          </div>
          <div className="card">
            <h3 className="card-title">Your data</h3>
            <p style={{ color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.55 }}>Export everything as a file, or delete your account.</p>
            <div className="data-btns">
              <button className="btn-soft" onClick={exportData}>Export data</button>
            </div>
            <div className="field" style={{ marginTop: 20 }}>
              <label>Type DELETE to delete your account forever</label>
              <input value={deleteText} maxLength={10} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" />
            </div>
            <button className="btn-danger-soft" onClick={() => setConfirmAccount(true)} disabled={deleteText !== 'DELETE'}>Delete account</button>
          </div>
        </div>
      </div>
      {confirmAccount && (
        <ConfirmDelete character={user.character} title="Delete your account?"
          itemName="your account and all your data" busy={deleting}
          onCancel={() => setConfirmAccount(false)} onConfirm={deleteAccount} />
      )}
    </>
  );
}
