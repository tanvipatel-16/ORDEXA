// Today / Weekly / Monthly pages + Add/Edit task modal.
import React, { useState } from 'react';
import { api } from '../api/client';
import { Character, TaskRow, Modal, ProgressBar, PRIORITY_COLOR, ConfirmDelete, ShareButton } from '../components/ui';
import { listText, taskLine } from '../lib/share';
import { today, addDays, weekDays, fmtLong, fmtShort, parse, expressionFor } from '../lib/dates';

// "6:00 PM" -> "18:00" for <input type="time">; Anytime/garbage -> ''.
function labelToTime(label) {
  const m = /^(1[0-2]|[1-9]):([0-5]\d)\s(AM|PM)$/.exec(label || '');
  if (!m) return '';
  let h = Number(m[1]) % 12;
  if (m[3] === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}
function timeToLabel(time) {
  if (!time) return 'Anytime';
  const [h, min] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(min).padStart(2, '0')} ${suffix}`;
}
export const validDateStr = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
};

export function TaskModal({ task, defaultDate, onClose, refresh, toast }) {
  const [form, setForm] = useState({
    title: task?.title || '', category: task?.category || 'Personal',
    priority: task?.priority || 'Low', dueDate: task?.dueDate || defaultDate || today(),
    time: labelToTime(task?.timeLabel),
  });
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function save(e) {
    e.preventDefault();
    if (!form.title.trim()) { toast('Task title is required.'); return; }
    if (!validDateStr(form.dueDate)) { toast('Pick a real date between 2000 and 2100.'); return; }
    if (form.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) { toast('Pick a real time, or leave it empty for Anytime.'); return; }
    setBusy(true);
    const body = { title: form.title.trim(), category: form.category, priority: form.priority, dueDate: form.dueDate, timeLabel: timeToLabel(form.time) };
    try {
      if (task) await api(`/tasks/${task.id}`, { method: 'PUT', body });
      else await api('/tasks', { method: 'POST', body });
      await refresh(); onClose(); toast(task ? 'Task updated.' : 'Task added.');
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={task ? 'Edit task' : 'Add task'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="task-title">Task</label>
          <input id="task-title" value={form.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="What needs doing?" required autoFocus /></div>
        <div className="form-row">
          <div className="field"><label htmlFor="task-date">Date</label>
            <input id="task-date" type="date" value={form.dueDate} min="2000-01-01" max="2100-12-31" onChange={(e) => set('dueDate', e.target.value)} required /></div>
          <div className="field"><label htmlFor="task-time">Time <span className="field-hint">(empty = Anytime)</span></label>
            <input id="task-time" type="time" value={form.time} onChange={(e) => set('time', e.target.value)} /></div>
        </div>
        <div className="field"><label htmlFor="task-category">Category</label>
          <select id="task-category" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {['Personal', 'Work', 'Health', 'Errands', 'Home', 'Study', 'Finance'].map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div className="field"><span className="field-label" id="task-priority-label">Priority</span>
          <div className="priority-pick" role="group" aria-labelledby="task-priority-label">
            {['High', 'Medium', 'Low'].map((p) => (
              <button type="button" key={p} aria-pressed={form.priority === p} className={form.priority === p ? 'active' : ''} onClick={() => set('priority', p)}>
                <span className={`priority-dot priority-${p.toLowerCase()}`} />{p}
              </button>
            ))}
          </div></div>
        {confirmingDelete ? (
          <div className="modal-actions">
            <button type="button" className="btn-soft" onClick={() => setConfirmingDelete(false)}>Keep task</button>
            <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
              setBusy(true);
              try { await api(`/tasks/${task.id}`, { method: 'DELETE' }); await refresh(); onClose(); toast('Task deleted.'); }
              catch (err) { toast(err.message); setBusy(false); }
            }}>{busy ? 'Deleting…' : 'Yes, delete'}</button>
          </div>
        ) : (
          <div className="modal-actions">
            {task && <button type="button" className="btn-danger-soft" onClick={() => setConfirmingDelete(true)}>Delete</button>}
            <button type="button" className="btn-soft" onClick={onClose}>Cancel</button>
            <button className="btn-black" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function useTaskActions(refresh, toast, character = 'Pebble') {
  const [modal, setModal] = useState(null); // {task?, date?}
  const [confirmTask, setConfirmTask] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const toggle = async (task) => {
    try { await api(`/tasks/${task.id}`, { method: 'PUT', body: { isDone: !task.isDone } }); await refresh(); }
    catch (e) { toast(e.message); }
  };
  const remove = (task) => setConfirmTask(task); // asks first, sad character
  async function doRemove() {
    setDeleting(true);
    try {
      await api(`/tasks/${confirmTask.id}`, { method: 'DELETE' });
      setConfirmTask(null); await refresh(); toast('Task deleted.');
    } catch (e) { toast(e.message); } finally { setDeleting(false); }
  }
  const modalEl = (
    <>
      {modal && <TaskModal task={modal.task} defaultDate={modal.date} onClose={() => setModal(null)} refresh={refresh} toast={toast} />}
      {confirmTask && (
        <ConfirmDelete character={character} title="Delete task?" itemName={confirmTask.title}
          busy={deleting} onCancel={() => setConfirmTask(null)} onConfirm={doRemove} />
      )}
    </>
  );
  return { toggle, remove, openAdd: (date) => setModal({ date }), openEdit: (task) => setModal({ task }), modalEl };
}

export function TodayPage({ data, refresh, toast }) {
  const { toggle, remove, openAdd, openEdit, modalEl } = useTaskActions(refresh, toast, data.user.character);
  const [t, setT] = useState(today()); // ‹ › browse past/future days
  const todays = data.tasks.filter((x) => x.dueDate === t);
  const pending = todays.filter((x) => !x.isDone);
  const done = todays.filter((x) => x.isDone);
  const pct = todays.length ? Math.round((done.length / todays.length) * 100) : 0;
  const expr = data.user.characterReactions ? expressionFor(pct, todays.length) : 'Calm';
  return (
    <>
      <div className="page-head">
        <div><h1>{t === today() ? 'Today' : fmtShort(t)}</h1><div className="page-sub">{fmtLong(t)}{t < today() ? ' · past day' : ''}</div></div>
        <div className="page-head-actions">
          <span className="cal-nav">
            <button className="icon-btn" onClick={() => setT(addDays(t, -1))} aria-label="Previous day">‹</button>
            {t !== today() && <button className="btn-soft" onClick={() => setT(today())}>Today</button>}
            <button className="icon-btn" onClick={() => setT(addDays(t, 1))} aria-label="Next day">›</button>
          </span>
          <ShareButton title="Today's list" toast={toast}
            text={() => listText(`${t === today() ? 'Today' : fmtShort(t)} · ${fmtLong(t)}`, todays.length ? todays.map(taskLine) : ['Nothing planned.'])} />
          <button className="btn-black" onClick={() => openAdd(t)}>Add task</button>
        </div>
      </div>
      <div className="today-grid">
        <div className="card">
          <div className="section-label">Pending · {pending.length}</div>
          {pending.length === 0 && <div className="empty">Nothing pending. Rest easy. 🌿</div>}
          {pending.map((task) => <TaskRow key={task.id} task={task} onToggle={toggle} onEdit={openEdit} onDelete={remove} />)}
          <div className="section-label section-label-mt">Completed · {done.length}</div>
          {done.length === 0 && <div className="empty">Tick your first task — that satisfying feeling is waiting.</div>}
          {done.map((task) => <TaskRow key={task.id} task={task} onToggle={toggle} onEdit={openEdit} onDelete={remove} />)}
        </div>
        <div className="card progress-card">
          <h3 className="card-title">{t === today() ? "Today's progress" : 'Day progress'}</h3>
          <ProgressBar pct={pct} />
          <div className="muted-note">{done.length} of {todays.length} tasks done</div>
          <Character name={data.user.character} expression={expr} size={150} />
          <p className="progress-msg">
            {todays.length === 0 ? 'A calm, empty day. Add one gentle task.'
              : pct >= 100 ? 'All done for today ✓ Rest easy.'
              : done.length ? `${done.length} down, ${pending.length} to go. You're on track.`
              : 'One gentle step at a time.'}
          </p>
          {pending[0] && (
            <div className="next-up">
              <div className="section-label">Next up</div>
              <b>{pending[0].title}</b>
            </div>
          )}
        </div>
      </div>
      {modalEl}
    </>
  );
}

export function WeeklyPage({ data, refresh, toast }) {
  const { openAdd, openEdit, modalEl } = useTaskActions(refresh, toast, data.user.character);
  const [anchor, setAnchor] = useState(today()); // ‹ › browse past/future weeks
  const days = weekDays(anchor);
  const t = today();
  return (
    <>
      <div className="page-head">
        <div><h1>Weekly</h1><div className="page-sub">{fmtShort(days[0])} – {fmtShort(days[6])} {parse(days[6]).getFullYear()}{days[6] < t ? ' · past week' : ''}</div></div>
        <div className="page-head-actions">
          <div className="legend">
            {['High', 'Medium', 'Low'].map((p) => <span key={p}><span className={`priority-dot priority-${p.toLowerCase()}`} />{p}</span>)}
          </div>
          <span className="cal-nav">
            <button className="icon-btn" onClick={() => setAnchor(addDays(anchor, -7))} aria-label="Previous week">‹</button>
            {!days.includes(t) && <button className="btn-soft" onClick={() => setAnchor(t)}>This week</button>}
            <button className="icon-btn" onClick={() => setAnchor(addDays(anchor, 7))} aria-label="Next week">›</button>
          </span>
          <ShareButton title="Weekly list" toast={toast} text={() => listText(
            `Weekly · ${fmtShort(days[0])} – ${fmtShort(days[6])}`,
            days.flatMap((d) => {
              const list = data.tasks.filter((x) => x.dueDate === d);
              return list.length ? [`${parse(d).toLocaleDateString('en-IN', { weekday: 'short' })} ${fmtShort(d)}:`, ...list.map(taskLine)] : [];
            }).length ? days.flatMap((d) => {
              const list = data.tasks.filter((x) => x.dueDate === d);
              return list.length ? [`${parse(d).toLocaleDateString('en-IN', { weekday: 'short' })} ${fmtShort(d)}:`, ...list.map(taskLine)] : [];
            }) : ['Nothing planned this week.'],
          )} />
          <button className="btn-black" onClick={() => openAdd(t)}>Add task</button>
        </div>
      </div>
      <div className="week-grid">
        {days.map((d) => {
          const list = data.tasks.filter((x) => x.dueDate === d);
          return (
            <div key={d} className={`day-col ${d === t ? 'today-col' : ''}`}>
              <div className="dow">{parse(d).toLocaleDateString('en-IN', { weekday: 'short' })}</div>
              <div className="dnum">{parse(d).getDate()}</div>
              {list.map((task) => (
                <button key={task.id} type="button" className={`chip ${task.isDone ? 'done' : ''}`} onClick={() => openEdit(task)}>
                  {task.title}
                  <span className="chip-meta">{task.timeLabel}<span className={`priority-dot priority-${task.priority.toLowerCase()}`} /></span>
                </button>
              ))}
              <button type="button" className="text-btn muted-btn" onClick={() => openAdd(d)}>+ Add</button>
            </div>
          );
        })}
      </div>
      {modalEl}
    </>
  );
}

export function MonthlyPage({ data, refresh, toast }) {
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [modal, setModal] = useState(null); // {task?, week}
  const [confirmTask, setConfirmTask] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const first = new Date(cursor.y, cursor.m, 1);
  const lastDay = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const monthKey = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
  // Monthly planning is its own list (MonthlyTask), separate from
  // dated Today/Weekly tasks — adding a task today never lands here.
  const monthTasks = (data.monthlyTasks || []).filter((x) => x.month === monthKey);
  const doneCount = monthTasks.filter((x) => x.isDone).length;
  const weeks = [1, 2, 3, 4, 5]
    .map((w) => ({ w, from: (w - 1) * 7 + 1, to: Math.min(w * 7, lastDay) }))
    .filter(({ from }) => from <= lastDay);
  const move = (n) => setCursor((c) => { const d = new Date(c.y, c.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const toggle = async (task) => {
    try { await api(`/monthly-tasks/${task.id}`, { method: 'PUT', body: { isDone: !task.isDone } }); await refresh(); }
    catch (e) { toast(e.message); }
  };
  async function doRemove() {
    setDeleting(true);
    try {
      await api(`/monthly-tasks/${confirmTask.id}`, { method: 'DELETE' });
      setConfirmTask(null); await refresh(); toast('Monthly task deleted.');
    } catch (e) { toast(e.message); } finally { setDeleting(false); }
  }
  const monthLabel = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Monthly</h1>
          <div className="page-sub">{monthLabel} · {doneCount} of {monthTasks.length} monthly tasks done{monthKey < today().slice(0, 7) ? ' · past month' : ''}</div>
        </div>
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => move(-1)} aria-label="Previous month">‹</button>
          {monthKey !== today().slice(0, 7) && (
            <button className="btn-soft" onClick={() => setCursor({ y: now.getFullYear(), m: now.getMonth() })}>This month</button>
          )}
          <button className="icon-btn" onClick={() => move(1)} aria-label="Next month">›</button>
          <ShareButton title="Monthly list" toast={toast} text={() => listText(
            `Monthly · ${monthLabel}`,
            weeks.flatMap(({ w }) => {
              const list = monthTasks.filter((x) => x.week === w);
              return list.length ? [`Week ${w}:`, ...list.map(taskLine)] : [];
            }).length ? weeks.flatMap(({ w }) => {
              const list = monthTasks.filter((x) => x.week === w);
              return list.length ? [`Week ${w}:`, ...list.map(taskLine)] : [];
            }) : ['Nothing planned this month.'],
          )} />
          <button className="btn-black" onClick={() => setModal({ week: 1 })}>Add monthly task</button>
        </div>
      </div>
      <div className="month-weeks">
        {weeks.map(({ w, from, to }) => {
          const list = monthTasks.filter((x) => x.week === w);
          const done = list.filter((x) => x.isDone).length;
          const pct = list.length ? Math.round((done / list.length) * 100) : 0;
          return (
            <div className="month-week" key={w}>
              <div className="month-week-head">
                <h3>Week {w} <span className="week-range">· {from} – {to} {first.toLocaleDateString('en-IN', { month: 'short' })}</span></h3>
                <div className="row-center-gap">
                  <span className="muted-small">{done} of {list.length} done</span>
                  <ProgressBar pct={pct} />
                  <button type="button" className="text-btn" onClick={() => setModal({ week: w })}>+ Add</button>
                </div>
              </div>
              {list.length === 0 && <div className="empty empty-compact">A quiet week. Nothing planned.</div>}
              {list.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={toggle}
                  onEdit={(t) => setModal({ task: t, week: t.week })} onDelete={setConfirmTask} />
              ))}
            </div>
          );
        })}
      </div>
      {modal && (
        <MonthlyTaskModal task={modal.task} month={monthKey} monthLabel={monthLabel} defaultWeek={modal.week}
          onClose={() => setModal(null)} refresh={refresh} toast={toast} />
      )}
      {confirmTask && (
        <ConfirmDelete character={data.user.character} title="Delete monthly task?" itemName={confirmTask.title}
          busy={deleting} onCancel={() => setConfirmTask(null)} onConfirm={doRemove} />
      )}
    </>
  );
}

function MonthlyTaskModal({ task, month, monthLabel, defaultWeek, onClose, refresh, toast }) {
  const [form, setForm] = useState({
    title: task?.title || '', category: task?.category || 'Personal',
    priority: task?.priority || 'Low', week: task?.week || defaultWeek || 1,
  });
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function save(e) {
    e.preventDefault();
    if (!form.title.trim()) { toast('Task title is required.'); return; }
    setBusy(true);
    const body = { title: form.title.trim(), category: form.category, priority: form.priority, month, week: Number(form.week) };
    try {
      if (task) await api(`/monthly-tasks/${task.id}`, { method: 'PUT', body });
      else await api('/monthly-tasks', { method: 'POST', body });
      await refresh(); onClose(); toast(task ? 'Monthly task updated.' : 'Monthly task added.');
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  }
  return (
    <Modal title={task ? 'Edit monthly task' : 'Add monthly task'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><label htmlFor="monthly-title">Task</label>
          <input id="monthly-title" value={form.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="What should this month hold?" required autoFocus /></div>
        <div className="form-row">
          <div className="field"><label htmlFor="monthly-month">Month</label>
            <input id="monthly-month" value={monthLabel} readOnly aria-readonly="true" /></div>
          <div className="field"><label htmlFor="monthly-week">Week</label>
            <select id="monthly-week" value={form.week} onChange={(e) => set('week', e.target.value)}>
              {[1, 2, 3, 4, 5].map((w) => <option key={w} value={w}>Week {w}</option>)}
            </select></div>
        </div>
        <div className="field"><label htmlFor="monthly-category">Category</label>
          <select id="monthly-category" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {['Personal', 'Work', 'Health', 'Errands', 'Home', 'Study', 'Finance'].map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div className="field"><span className="field-label" id="monthly-priority-label">Priority</span>
          <div className="priority-pick" role="group" aria-labelledby="monthly-priority-label">
            {['High', 'Medium', 'Low'].map((p) => (
              <button type="button" key={p} className={form.priority === p ? 'active' : ''} onClick={() => set('priority', p)}>
                <span className={`priority-dot priority-${p.toLowerCase()}`} />{p}
              </button>
            ))}
          </div></div>
        {confirmingDelete ? (
          <div className="modal-actions">
            <button type="button" className="btn-soft" onClick={() => setConfirmingDelete(false)}>Keep task</button>
            <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
              setBusy(true);
              try { await api(`/monthly-tasks/${task.id}`, { method: 'DELETE' }); await refresh(); onClose(); toast('Monthly task deleted.'); }
              catch (err) { toast(err.message); setBusy(false); }
            }}>{busy ? 'Deleting…' : 'Yes, delete'}</button>
          </div>
        ) : (
          <div className="modal-actions">
            {task && <button type="button" className="btn-danger-soft" onClick={() => setConfirmingDelete(true)}>Delete</button>}
            <button type="button" className="btn-soft" onClick={onClose}>Cancel</button>
            <button className="btn-black" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
          </div>
        )}
      </form>
    </Modal>
  );
}
