import { useEffect, useState } from 'react';
import { api } from '../api';

export function useStudyReminders(userId) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let sequence = 0;
    let timer;
    let initialDay;
    async function refresh() {
      const request = ++sequence;
      clearTimeout(timer);
      try {
        const result = await api('/academic/reminders');
        if (request !== sequence) return;
        initialDay ??= result.day;
        setStatus({ ...result, userId, dashboardKey: result.day === initialDay ? 0 : result.day });
        // Check the server's calendar day without polling the API all day.
        const clock = new Intl.DateTimeFormat('en-CA', {
          timeZone: result.timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
        });
        const today = clock.format(new Date());
        function checkDay() {
          if (clock.format(new Date()) !== today) return refresh();
          timer = setTimeout(checkDay, 60000 - Date.now() % 60000);
        }
        checkDay();
      } catch {
        if (request === sequence) timer = setTimeout(refresh, 60000);
      }
    }
    function resume() {
      if (!document.hidden) refresh();
    }
    refresh();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('apex:study-change', refresh);
    window.addEventListener('online', refresh);
    return () => {
      sequence++;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('apex:study-change', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [userId]);
  return status?.userId === userId ? status : null;
}
