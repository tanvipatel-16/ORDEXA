// Browser reminders. Honest limit: these fire while ORDEXA is open in
// a browser tab (checked every minute). A fully closed browser cannot
// be woken without Web Push infrastructure, which ORDEXA does not have
// yet — Settings says this plainly instead of pretending.
import { today, addDays } from './dates';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notificationPermission = () => (notificationsSupported() ? Notification.permission : 'unsupported');

export async function enableNotifications() {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

export function showNotification(title, body) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false;
  try { new Notification(title, { body, icon: '/favicon.ico' }); return true; } catch { return false; }
}

export function testNotification() {
  return showNotification('ORDEXA reminders are on 🌿', 'This is how your reminders will look.');
}

const seenKey = (kind) => `ordexa-reminder-${kind}-${today()}`;
const alreadySent = (kind) => { try { return localStorage.getItem(seenKey(kind)) === '1'; } catch { return false; } };
const markSent = (kind) => { try { localStorage.setItem(seenKey(kind), '1'); } catch { /* private mode */ } };

// Called every minute while the app is open. Each kind fires at most
// once a day, and only after its time has passed.
export function checkReminders(data) {
  if (!data?.user || notificationPermission() !== 'granted') return;
  const user = data.user;
  const now = new Date();
  const hour = now.getHours();

  if (user.reminderDaily && hour >= 8 && !alreadySent('daily')) {
    const todays = (data.tasks || []).filter((t) => t.dueDate === today());
    const pending = todays.filter((t) => !t.isDone);
    markSent('daily');
    showNotification(
      'Good morning from ORDEXA 🌿',
      todays.length === 0
        ? 'A calm, empty day. Add one gentle task when you are ready.'
        : `${pending.length} of ${todays.length} tasks still open today${pending[0] ? ` — next: ${pending[0].title}` : ''}.`,
    );
  }

  // Sunday evening weekly planning (getDay: 0 = Sunday), from 6 PM.
  if (user.reminderWeekly && now.getDay() === 0 && hour >= 18 && !alreadySent('weekly')) {
    markSent('weekly');
    showNotification('Plan your week 🌿', 'Sunday evening — open ORDEXA Weekly and set up the week ahead.');
  }

  if (user.reminderDeadline && hour >= 8 && !alreadySent('deadline')) {
    const tomorrow = addDays(today(), 1);
    const due = (data.tasks || []).filter((t) => t.dueDate === tomorrow && !t.isDone);
    if (due.length) {
      markSent('deadline');
      showNotification(
        'Due tomorrow',
        due.length === 1 ? `“${due[0].title}” is due tomorrow.` : `${due.length} tasks are due tomorrow: ${due.slice(0, 3).map((t) => t.title).join(', ')}${due.length > 3 ? '…' : ''}`,
      );
    }
  }
}
