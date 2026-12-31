import test from 'node:test';
import assert from 'node:assert/strict';
import AcademicProfile from '../src/models/AcademicProfile.js';
import Assessment from '../src/models/Assessment.js';
import { studyReminders } from '../src/services/academicService.js';
import { dateKey, getAppTimeZone } from '../src/utils/date.js';

test('reminders prioritize profile setup and use only this student and day', async t => {
  const user = 'student';
  let profile = null;
  let opened = null;
  t.mock.method(AcademicProfile, 'findOne', filter => {
    assert.deepEqual(filter, { user });
    return { select: () => ({ lean: async () => profile }) };
  });
  t.mock.method(Assessment, 'exists', async filter => {
    assert.deepEqual(filter, { user, day: dateKey() });
    return opened;
  });
  async function check(needsProfile, dailyUnopened) {
    assert.deepEqual(await studyReminders(user), {
      needsProfile, dailyUnopened, day: dateKey(), timeZone: getAppTimeZone()
    });
  }
  await check(true, false);
  profile = {}; // legacy OAU profile
  await check(false, true);
  profile = { programme: 'general_jupeb' };
  await check(false, true);
  opened = { _id: 'today' };
  await check(false, false);
  profile = { programme: 'oau_jupeb' };
  await check(false, false);
});
