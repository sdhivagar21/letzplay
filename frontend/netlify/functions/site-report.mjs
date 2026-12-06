import { sendReport } from '../lib/analytics.mjs';

// Runs every day at 9:00 AM India time (03:30 UTC) and emails the report
// when 3 days have passed since the last one.
export default async () => {
  try {
    const r = await sendReport();
    console.log('site_report', r.sent ? `sent for ${r.days.join(',')}` : `skipped: ${r.why}`);
  } catch (err) {
    console.error('site_report_failed', err?.message);
  }
};

export const config = { schedule: '30 3 * * *' };
