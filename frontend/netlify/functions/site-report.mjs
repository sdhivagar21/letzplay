import { sendReport } from '../lib/analytics.mjs';

// Runs on Netlify's servers every day at 12:00 noon India time (06:30 UTC)
// and emails the owner yesterday's report. No computer needs to be on.
export default async () => {
  try {
    const r = await sendReport();
    console.log('site_report', r.sent ? `sent for ${r.days.join(',')}` : `skipped: ${r.why}`);
  } catch (err) {
    console.error('site_report_failed', err?.message);
  }
};

export const config = { schedule: '30 6 * * *' };
