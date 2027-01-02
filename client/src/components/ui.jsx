// Shared UI: logo, character faces, satisfying tick, modal, task row, toggle.
import React, { useEffect, useRef, useState } from 'react';
import { shareNative, shareWhatsApp, copyText } from '../lib/share';

export const CHARACTERS = {
  Pebble: { body: '#A8C3B0', cheek: '#F2B8A0', blurb: 'Calm and steady. Pebble keeps you company through the whole day.' },
  Sunny: { body: '#E8B48C', cheek: '#F2A488', blurb: 'Warm and cheerful. Sunny makes every small win feel sunny.' },
  Sprout: { body: '#B9D3A8', cheek: '#F2B8A0', blurb: 'Gentle growth. Sprout grows a little with every tick.' },
  Cloud: { body: '#B4A8D8', cheek: '#E8B8D0', blurb: 'Soft and dreamy. Cloud keeps the day light.' },
  Drop: { body: '#8FB8D8', cheek: '#F2B8A0', blurb: 'Cool and clear. Drop helps thoughts settle.' },
  Bloom: { body: '#E8B0B0', cheek: '#F28C8C', blurb: 'Kind and bright. Bloom celebrates your progress.' },
};
export const EXPRESSIONS = ['Welcoming', 'Focused', 'Thinking', 'Celebrating', 'Calm', 'Encouraging'];

// Character face drawn as SVG so expressions can change with progress.
export function Character({ name = 'Pebble', expression = 'Calm', size = 120 }) {
  const c = CHARACTERS[name] || CHARACTERS.Pebble;
  const happy = expression === 'Celebrating' || expression === 'Encouraging' || expression === 'Welcoming';
  const focused = expression === 'Focused';
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${name}, ${expression}`} className="character-svg">
      {name === 'Sprout' && <path d="M60 14 q4-12 16-12 q-2 12-16 12 q-14 0-16-12 q12 0 16 12" fill="#7FA88F" />}
      {name === 'Drop' && <line x1="60" y1="8" x2="60" y2="22" stroke="#5F8AA8" strokeWidth="4" strokeLinecap="round" />}
      {name === 'Bloom' && (<><circle cx="22" cy="34" r="12" fill={c.body} /><circle cx="98" cy="34" r="12" fill={c.body} /></>)}
      <rect x="14" y="20" width="92" height="86" rx="38" fill={c.body} />
      <circle cx="36" cy="76" r="8" fill={c.cheek} opacity="0.85" />
      <circle cx="84" cy="76" r="8" fill={c.cheek} opacity="0.85" />
      {happy ? (
        <>
          <path d="M38 58 q6-7 12 0" stroke="#2F3A3A" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M70 58 q6-7 12 0" stroke="#2F3A3A" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M48 78 q12 12 24 0" stroke="#2F3A3A" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : focused ? (
        <>
          <circle cx="44" cy="58" r="4.5" fill="#2F3A3A" /><circle cx="76" cy="58" r="4.5" fill="#2F3A3A" />
          <path d="M36 46 l14 4 M84 46 l-14 4" stroke="#2F3A3A" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="60" cy="82" rx="7" ry="5" fill="#2F3A3A" />
        </>
      ) : expression === 'Sad' ? (
        <>
          <path d="M36 50 l14-5 M84 50 l-14-5" stroke="#2F3A3A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="44" cy="60" r="4.5" fill="#2F3A3A" /><circle cx="76" cy="60" r="4.5" fill="#2F3A3A" />
          <path d="M48 90 q12-11 24 0" stroke="#2F3A3A" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M30 66 q-4 8 0 12 q4-4 0-12" fill="#7FA8C9" />
        </>
      ) : expression === 'Thinking' ? (
        <>
          <circle cx="48" cy="56" r="4.5" fill="#2F3A3A" /><circle cx="80" cy="56" r="4.5" fill="#2F3A3A" />
          <ellipse cx="66" cy="84" rx="6" ry="7" fill="#2F3A3A" />
        </>
      ) : (
        <>
          <circle cx="44" cy="58" r="4.5" fill="#2F3A3A" /><circle cx="76" cy="58" r="4.5" fill="#2F3A3A" />
          <ellipse cx="60" cy="82" rx="9" ry="6" fill="#2F3A3A" />
        </>
      )}
    </svg>
  );
}

export function Logo({ small }) {
  return (
    <span className={`logo ${small ? 'logo-small' : ''}`}>
      <span className="logo-mark"><span className="logo-dot" /></span>
      <span className="logo-text">ORDEXA</span>
    </span>
  );
}

// The satisfying tick: circle fills sage, tick draws itself.
export function Tick({ done, onClick, label }) {
  return (
    <button type="button" className={`tick ${done ? 'tick-done' : ''}`} onClick={onClick} aria-label={label || (done ? 'Mark not done' : 'Mark done')} aria-pressed={done}>
      <svg viewBox="0 0 24 24" width="15" height="15">
        <path d="M4 12.5 L9.5 18 L20 6" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="tick-path" />
      </svg>
    </button>
  );
}

export const PRIORITY_COLOR = { High: '#E05B4B', Medium: '#E8A13C', Low: '#5F9A72' };
// Priority dot as a class, not an inline style, so CSP stays strict.
export const priorityClass = (p) => `priority-${String(p || 'Low').toLowerCase()}`;

export function TaskRow({ task, onToggle, onEdit, onDelete }) {
  return (
    <div className={`task-row ${task.isDone ? 'task-done' : ''}`}>
      <Tick done={task.isDone} onClick={() => onToggle(task)} label={`Tick ${task.title}`} />
      <div className="task-main">
        <div className="task-title"><span className="strike">{task.title}</span></div>
        <div className="task-meta">{task.category} · {task.timeLabel || `Week ${task.week}`}</div>
      </div>
      <span className={`priority-dot ${priorityClass(task.priority)}`} title={`${task.priority} priority`} />
      <button type="button" className="text-btn" onClick={() => onEdit(task)}>Edit</button>
      <button type="button" className="text-btn muted-btn" onClick={() => onDelete(task)}>Delete</button>
    </div>
  );
}

// Back button closes the modal instead of leaving the website:
// opening pushes a history entry; Back pops it and closes us.
export function useBackClose(onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const poppedRef = useRef(false);
  useEffect(() => {
    window.history.pushState({ ordexaModal: true }, '', window.location.href);
    const onPop = () => { poppedRef.current = true; closeRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // Manual close (✕ / Cancel / backdrop): step back over our own entry.
  return () => { if (!poppedRef.current) window.history.back(); else closeRef.current(); };
}

export function Modal({ title, onClose, children }) {
  const close = useBackClose(onClose);
  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button type="button" className="icon-btn" onClick={close} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'toggle-on' : ''}`} onClick={() => onChange(!on)}>
      <span className="toggle-knob" />
    </button>
  );
}

const PROGRESS_COLORS = {
  '#5F8A72': 'progress-sage', '#8B7BB8': 'progress-violet', '#E0A899': 'progress-peach',
  '#7FA8C9': 'progress-blue', '#D8A84E': 'progress-gold',
};
export function ProgressBar({ pct, color = '#5F8A72' }) {
  const value = Math.min(100, Math.max(0, Math.round(pct) || 0));
  return (
    <progress className={`progress-bar ${PROGRESS_COLORS[color] || 'progress-sage'}`}
      value={value} max="100" aria-label={`${value}% done`} />
  );
}

export function GoogleButton({ label = 'Continue with Google' }) {
  return (
    <a className="google-btn" href="/api/auth/google">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
      {label}
    </a>
  );
}

// Delete confirmation — the user's own character, sad, asks first.
export function ConfirmDelete({ character = 'Pebble', title, itemName, busy, onCancel, onConfirm }) {
  return (
    <Modal title={title || 'Delete this?'} onClose={onCancel}>
      <div className="confirm-delete">
        <Character name={character} expression="Sad" size={110} />
        <p>
          {itemName ? <>Delete <b>“{itemName}”</b>? </> : 'Delete this? '}
          This cannot be undone.
        </p>
        <div className="modal-actions modal-actions-full">
          <button type="button" className="btn-soft" onClick={onCancel} autoFocus>Cancel</button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// Share button with a small menu: native share sheet (WhatsApp,
// Instagram and every other app appear there on a phone), WhatsApp
// directly, or copy the text.
export function ShareButton({ title, text, toast, label = 'Share', className = 'btn-soft' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open ]);
  const body = typeof text === 'function' ? text() : text;
  return (
    <span className="share-wrap" ref={ref}>
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((v) => !v)}>↗ {label}</button>
      {open && (
        <span className="share-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); shareNative(title, body, toast); }}>
            Share… <span>WhatsApp, Instagram, more</span>
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); shareWhatsApp(body); }}>
            WhatsApp
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); copyText(body, toast); }}>
            Copy text
          </button>
        </span>
      )}
    </span>
  );
}
