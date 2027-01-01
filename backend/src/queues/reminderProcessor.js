import { MedicineReminder, MedicineReminderLog } from '../models/MedicineReminder.js';

/**
 * Creates idempotent dose rows for every active reminder that's due
 * today. Runs hourly (see reminderQueue.js) — safe to run more often
 * than strictly necessary because it's idempotent either way.
 *
 * Improvement over the original: the original checked-then-inserted
 * (`exists = db.scalar(...); if not exists: db.add(...)`), which has a
 * small race window if the job somehow ran twice concurrently. This
 * uses `findOneAndUpdate` with `upsert: true` against the unique
 * (reminderId, scheduledFor) index instead — atomic, so concurrent runs
 * can never create a duplicate dose row for the same slot.
 */
export async function processReminderDoseGeneration() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const reminders = await MedicineReminder.find({
    isActive: true,
    startDate: { $lte: now },
    $or: [{ endDate: null }, { endDate: { $gte: start } }],
  });

  let created = 0;
  for (const reminder of reminders) {
    for (const timeStr of reminder.times) {
      const match = /^(\d{1,2}):(\d{2})/.exec(String(timeStr));
      if (!match) continue;
      const [, hh, mm] = match;
      const scheduledFor = new Date(start);
      scheduledFor.setHours(Number(hh), Number(mm), 0, 0);

      const result = await MedicineReminderLog.findOneAndUpdate(
        { reminderId: reminder._id, scheduledFor },
        { $setOnInsert: { status: 'PENDING' } },
        { upsert: true, new: false, includeResultMetadata: true }
      );
      if (!result.lastErrorObject?.updatedExisting) created += 1;
    }
  }
  return { created };
}
