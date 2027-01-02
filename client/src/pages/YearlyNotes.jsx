// Yearly goals + important dates, and Notes with editor toolbar.
import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { Modal, ProgressBar, PRIORITY_COLOR, ConfirmDelete, ShareButton } from '../components/ui';
import { listText } from '../lib/share';
import { validDateStr } from './TaskPages';

const GOAL_COLORS = ['#8B7BB8', '#5F8A72', '#E0A899', '#7FA8C9', '#D8A84E'];

export function YearlyPage({ data, refresh, toast }) {
  const [goalModal, setGoalModal] = useState(null);
  const [dateModal, setDateModal] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null); // {path,id,label,title}
  const [year, setYear] = useState(new Date().getFullYear()); // ‹ › browse past/future years
  const itemYear = (label) => { const m = /(\d{4})/.exec(label || ''); return m ? Number(m[1]) : new Date().getFullYear(); };
  const yearGoals = data.goals.filter((g) => itemYear(g.dueLabel) === year);
  const yearDates = data.dates.filter((d) => itemYear(d.dateLabel) === year);
  const [deleting, setDeleting] = useState(false);
  async function bump(goal, delta) {
    const current = Math.max(0, Math.min(goal.target, goal.current + delta));
    try { await api(`/goals/${goal.id}`, { method: 'PUT', body: { current } }); await refresh(); }
    catch (e) { toast(e.message); }
  }
  const remove = (path, id, label, title) => setConfirmDel({ path, id, label, title }); // asks first
  async function doRemove() {
    setDeleting(true);
    try {
      await api(`/${confirmDel.path}/${confirmDel.id}`, { method: 'DELETE' });
      setConfirmDel(null); await refresh(); toast(`${confirmDel.label} deleted.`);
    } catch (e) { toast(e.message); } finally { setDeleting(false); }
  }
  const quarters = [
    ['Q1', 'January – March'], ['Q2', 'April – June'], ['Q3', 'July – September'], ['Q4', 'October – December'],
  ];
  return (
    <>
      <div className="page-head">
        <div><h1>Yearly · {year}</h1><div className="page-sub">Goals and important dates{year < new Date().getFullYear() ? ' · past year' : ' for the year ahead'}</div></div>
        <div className="page-head-actions">
          <span className="cal-nav">
            <button className="icon-btn" onClick={() => setYear(year - 1)} aria-label="Previous year">‹</button>
            {year !== new Date().getFullYear() && <button className="btn-soft" onClick={() => setYear(new Date().getFullYear())}>This year</button>}
            <button className="icon-btn" onClick={() => setYear(year + 1)} aria-label="Next year">›</button>
          </span>
          <ShareButton title="Yearly list" toast={toast} text={() => listText('Yearly · goals and important dates', [
            ...yearGoals.map((g) => `◎ ${g.title} — ${g.current} of ${g.target} ${g.unit}${g.dueLabel ? ` (${g.dueLabel})` : ''}`),
            ...yearDates.map((d) => `• ${d.title} — ${d.dateLabel}`),
          ].length ? [
            ...yearGoals.map((g) => `◎ ${g.title} — ${g.current} of ${g.target} ${g.unit}${g.dueLabel ? ` (${g.dueLabel})` : ''}`),
            ...yearDates.map((d) => `• ${d.title} — ${d.dateLabel}`),
          ] : ['Nothing planned yet.'])} />
          <button className="btn-black" onClick={() => setGoalModal({})}>Add goal</button>
        </div>
      </div>
      <div className="goal-grid">
        {yearGoals.map((g) => {
          const pct = g.target ? Math.round((g.current / g.target) * 100) : 0;
          return (
            <div className="card goal-card" key={g.id}>
              <h3>{g.title}</h3>
              <div className="goal-meta">{g.category}{g.dueLabel ? ` · ${g.dueLabel}` : ''}</div>
              <ProgressBar pct={pct} color={g.color} />
              <div className="goal-foot"><span>{g.current} of {g.target} {g.unit}</span><b>{pct}%</b></div>
              <div className="goal-actions">
                <button className="btn-soft btn-compact" onClick={() => bump(g, -1)} aria-label="One less">−</button>
                <button className="btn-soft btn-compact" onClick={() => bump(g, 1)} aria-label="One more">+1</button>
                <span className="flex-1" />
                <button className="text-btn" onClick={() => setGoalModal(g)}>Edit</button>
                <button className="text-btn muted-btn" onClick={() => remove('goals', g.id, 'Goal', g.title)}>Delete</button>
              </div>
            </div>
          );
        })}
        {yearGoals.length === 0 && <div className="card empty">No goals for {year}.</div>}
      </div>
      <div className="row-between">
        <div className="section-label section-label-m0">Important dates by quarter</div>
        <button className="btn-soft" onClick={() => setDateModal({})}>Add date</button>
      </div>
      <div className="quarter-grid">
        {quarters.map(([q, range], i) => (
          <div className="card quarter-card" key={q}>
            <h3>{q}</h3><div className="q-range">{range}</div>
            {yearDates.filter((d) => d.quarter === i + 1).map((d) => (
              <div className="date-item" key={d.id}>
                <span className={`priority-dot priority-${d.priority.toLowerCase()}`} />
                <div><b>{d.title}</b><span>{d.dateLabel}</span></div>
                <button className="text-btn muted-btn" onClick={() => remove('dates', d.id, 'Date', d.title)}>Delete</button>
              </div>
            ))}
            {yearDates.filter((d) => d.quarter === i + 1).length === 0 && <div className="empty empty-compact-sm">Nothing marked.</div>}
          </div>
        ))}
      </div>
      {goalModal && <GoalModal goal={goalModal.id ? goalModal : null} onClose={() => setGoalModal(null)} refresh={refresh} toast={toast} />}
      {dateModal && <DateModal onClose={() => setDateModal(null)} refresh={refresh} toast={toast} />}
      {confirmDel && (
        <ConfirmDelete character={data.user.character} title={`Delete ${confirmDel.label.toLowerCase()}?`}
          itemName={confirmDel.title} busy={deleting}
          onCancel={() => setConfirmDel(null)} onConfirm={doRemove} />
      )}
    </>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtLabel = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

function GoalModal({ goal, onClose, refresh, toast }) {
  const [f, setF] = useState({
    title: goal?.title || '', category: goal?.category || 'Personal growth', dueDate: '',
    current: goal?.current ?? 0, target: goal?.target ?? 10, unit: goal?.unit || 'steps',
    color: goal?.color || GOAL_COLORS[0],
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { toast('Goal title is required.'); return; }
    if (f.dueDate && !validDateStr(f.dueDate)) { toast('Pick a real due date between 2000 and 2100.'); return; }
    const current = Number(f.current); const target = Number(f.target);
    if (!Number.isInteger(current) || current < 0 || current > 1000000) { toast('Done so far must be a number between 0 and 10,00,000.'); return; }
    if (!Number.isInteger(target) || target < 1 || target > 1000000) { toast('Target must be a number between 1 and 10,00,000.'); return; }
    const body = {
      title: f.title.trim(), category: f.category.trim(), unit: f.unit.trim(), color: f.color,
      current, target,
      dueLabel: f.dueDate ? `Due ${fmtLabel(f.dueDate)}` : (goal?.dueLabel || ''),
    };
    try {
      if (goal) await api(`/goals/${goal.id}`, { method: 'PUT', body });
      else await api('/goals', { method: 'POST', body });
      await refresh(); onClose(); toast('Goal saved.');
    } catch (err) { toast(err.message); }
  }
  return (
    <Modal title={goal ? 'Edit goal' : 'Add goal'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="goal-title">Goal</label><input id="goal-title" value={f.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="Read 24 books" required autoFocus /></div>
        <div className="form-row">
          <div className="field"><label htmlFor="goal-category">Category</label><input id="goal-category" value={f.category} maxLength={40} onChange={(e) => set('category', e.target.value)} /></div>
          <div className="field"><label htmlFor="goal-due">Due date <span className="field-hint">(optional)</span></label>
            <input id="goal-due" type="date" value={f.dueDate} min="2000-01-01" max="2100-12-31" onChange={(e) => set('dueDate', e.target.value)} /></div>
        </div>
        <div className="form-row">
          <div className="field"><label htmlFor="goal-current">Done so far</label><input id="goal-current" type="number" min="0" max="1000000" step="1" value={f.current} onChange={(e) => set('current', e.target.value)} /></div>
          <div className="field"><label htmlFor="goal-target">Target</label><input id="goal-target" type="number" min="1" max="1000000" step="1" value={f.target} onChange={(e) => set('target', e.target.value)} /></div>
        </div>
        <div className="form-row">
          <div className="field"><label htmlFor="goal-unit">Unit</label><input id="goal-unit" value={f.unit} maxLength={30} onChange={(e) => set('unit', e.target.value)} placeholder="books" /></div>
          <div className="field"><span className="field-label" id="goal-colour-label">Colour</span>
            <div className="swatch-row" role="group" aria-labelledby="goal-colour-label">
              {GOAL_COLORS.map((c) => (
                <button type="button" key={c} aria-label={`Colour ${c}`} aria-pressed={f.color === c}
                  className={`swatch swatch-${GOAL_COLORS.indexOf(c)} ${f.color === c ? 'swatch-selected' : ''}`}
                  onClick={() => set('color', c)} />
              ))}
            </div></div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn-soft" onClick={onClose}>Cancel</button>
          <button className="btn-black">Save goal</button>
        </div>
      </form>
    </Modal>
  );
}

function DateModal({ onClose, refresh, toast }) {
  const [f, setF] = useState({ title: '', date: '', priority: 'Low' });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { toast('Title is required.'); return; }
    if (!validDateStr(f.date)) { toast('Pick a real date between 2000 and 2100.'); return; }
    const month = Number(f.date.split('-')[1]);
    const body = { title: f.title.trim(), dateLabel: fmtLabel(f.date), quarter: Math.floor((month - 1) / 3) + 1, priority: f.priority };
    try { await api('/dates', { method: 'POST', body }); await refresh(); onClose(); toast('Date added.'); }
    catch (err) { toast(err.message); }
  }
  return (
    <Modal title="Add important date" onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="date-title">Title</label><input id="date-title" value={f.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="Renew passport" required autoFocus /></div>
        <div className="field"><label htmlFor="date-date">Date</label>
          <input id="date-date" type="date" value={f.date} min="2000-01-01" max="2100-12-31" onChange={(e) => set('date', e.target.value)} required /></div>
        <div className="field"><span className="field-label" id="date-priority-label">Priority</span>
          <div className="priority-pick" role="group" aria-labelledby="date-priority-label">
            {['High', 'Medium', 'Low'].map((p) => (
              <button type="button" key={p} className={f.priority === p ? 'active' : ''} onClick={() => set('priority', p)}>
                <span className={`priority-dot priority-${p.toLowerCase()}`} />{p}
              </button>
            ))}
          </div></div>
        <div className="modal-actions">
          <button type="button" className="btn-soft" onClick={onClose}>Cancel</button>
          <button className="btn-black">Add date</button>
        </div>
      </form>
    </Modal>
  );
}

// Block boundaries become spaces, so lines typed one under another
// preview as "SQL HTML/CSS …", never "SQLHTML/CSS…".
const stripHtml = (html) => {
  const d = document.createElement('div');
  d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/(div|p|li|h[1-6])>/gi, ' ');
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
};
const notePreview = (html) => {
  const words = stripHtml(html).split(' ').filter(Boolean);
  if (!words.length) return 'Empty note';
  return words.slice(0, 2).join(' ') + (words.length > 2 ? ' …' : '');
};

export function NotesPage({ data, refresh, toast }) {
  const [query, setQuery] = useState('');
  const [confirmNote, setConfirmNote] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeId, setActiveId] = useState(data.notes[0]?.id || null);
  const bodyRef = useRef(null);
  const saveTimer = useRef(null);
  const active = data.notes.find((n) => n.id === activeId) || data.notes[0] || null;
  const filtered = data.notes.filter((n) =>
    (n.title + ' ' + stripHtml(n.body)).toLowerCase().includes(query.toLowerCase()));

  useEffect(() => { if (bodyRef.current && active) bodyRef.current.innerHTML = active.body || ''; }, [active?.id]); // eslint-disable-line

  async function newNote() {
    try {
      const note = await api('/notes', { method: 'POST', body: { title: 'Untitled note', body: '' } });
      await refresh(); setActiveId(note.id);
    } catch (e) { toast(e.message); }
  }
  function queueSave(patch) {
    if (!active) return;
    if (patch.title !== undefined && patch.title.length > 120) { toast('Note title can be at most 120 characters.'); return; }
    if (patch.body !== undefined && patch.body.length > 20000) { toast('This note is full (20,000 characters). Start a new note to continue.'); return; }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try { await api(`/notes/${active.id}`, { method: 'PUT', body: patch }); await refresh(); }
      catch (e) { toast(e.message); }
    }, 700);
  }
  const cmd = (command) => { document.execCommand(command, false, null); bodyRef.current?.focus(); queueSave({ body: bodyRef.current.innerHTML }); };
  async function removeNote() {
    if (!active) return;
    setDeleting(true);
    try {
      await api(`/notes/${active.id}`, { method: 'DELETE' });
      setConfirmNote(false); setActiveId(null); await refresh(); toast('Note deleted.');
    } catch (e) { toast(e.message); } finally { setDeleting(false); }
  }

  return (
    <>
      <div className="page-head">
        <div><h1>Notes</h1><div className="page-sub">{data.notes.length} notes · Saved automatically</div></div>
        <div className="page-head-actions">
          <ShareButton title="Notes list" toast={toast} label="Share list"
            text={() => listText('My notes', data.notes.length ? data.notes.map((n) => `• ${n.title}`) : ['No notes yet.'])} />
          <button className="btn-black" onClick={newNote}>New note</button>
        </div>
      </div>
      <div className="notes-grid">
        <div className="card">
          <input className="note-search" aria-label="Search notes" placeholder="Search notes" maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} />
          {filtered.length === 0 && <div className="empty">No notes found.</div>}
          {filtered.map((n) => (
            <button key={n.id} type="button" className={`note-item ${active?.id === n.id ? 'active' : ''}`} onClick={() => setActiveId(n.id)}>
              <b>{n.pinned ? '📌 ' : ''}{n.title}</b>
              <span>{notePreview(n.body)}</span>
            </button>
          ))}
        </div>
        <div className="card">
          {active ? (
            <>
              <div className="editor-toolbar">
                <button type="button" onClick={() => cmd('bold')}><b>Bold</b></button>
                <button type="button" onClick={() => cmd('italic')}><i>Italic</i></button>
                <button type="button" onClick={() => cmd('underline')}><u>Underline</u></button>
                <button type="button" onClick={() => cmd('insertUnorderedList')}>List</button>
                <button type="button" onClick={() => { document.execCommand('insertText', false, '☐ '); queueSave({ body: bodyRef.current.innerHTML }); }}>Checklist</button>
                <span className="flex-1" />
                <ShareButton title={active.title} toast={toast} className="text-btn"
                  text={() => `${active.title}\n${stripHtml(active.body)}`} />
                <button type="button" onClick={() => queueSave({ pinned: !active.pinned })}>{active.pinned ? 'Unpin' : 'Pin'}</button>
                <button type="button" onClick={() => setConfirmNote(true)}>Delete</button>
              </div>
              <input className="note-title-input" aria-label="Note title" defaultValue={active.title} key={active.id} maxLength={120}
                onChange={(e) => queueSave({ title: e.target.value })} placeholder="Note title" />
              <div className="note-edited">
                Last edited {new Date(active.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
              </div>
              <div ref={bodyRef} className="note-body" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Note body"
                onInput={() => queueSave({ body: bodyRef.current.innerHTML })} />
            </>
          ) : (
            <div className="empty">No notes yet. Tap “New note” to jot something down.</div>
          )}
        </div>
      </div>
      {confirmNote && active && (
        <ConfirmDelete character={data.user.character} title="Delete note?" itemName={active.title}
          busy={deleting} onCancel={() => setConfirmNote(false)} onConfirm={removeNote} />
      )}
    </>
  );
}
