import assert from 'node:assert/strict';
import { roomCheckPayload, scheduleApiWithRoomCheck } from '../src/utils/scheduleRoomCheck.js';

const calls = [];
const base = {
  token: 'current-token',
  _fetch(url, options) { assert.equal(this, base); calls.push({ url, options }); return Promise.resolve({ ok: true }); },
  request(path, payload, method = 'POST') {
    return this._fetch(`https://api.test/schedules/${path}`, {
      method, headers: { Authorization: this.token }, body: JSON.stringify(payload),
    });
  },
};
let enabled = false;
const scoped = scheduleApiWithRoomCheck(base, () => enabled);
const otherView = scheduleApiWithRoomCheck(base, false);
const saveFromEarlierRender = () => scoped.request('1', { term: '1st' }, 'PUT');
await saveFromEarlierRender();
assert.equal(JSON.parse(calls.at(-1).options.body).checkRoomConflicts, false);
enabled = true;
for (const path of ['', '0/check', 'new/suggestions', '1/resolve', '1/swap', 'faculty/term-balance']) {
  await scoped.request(path, { courseName: 'AGB 104' });
  assert.equal(JSON.parse(calls.at(-1).options.body).checkRoomConflicts, true, path);
}
await saveFromEarlierRender();
assert.equal(JSON.parse(calls.at(-1).options.body).checkRoomConflicts, true, 'Retained callbacks must use the latest setting');
base.token = 'refreshed-token';
await scoped.request('new/suggestions/apply', { candidate: { time: '11-12NN' }, plan: { steps: [1] } });
const applied = JSON.parse(calls.at(-1).options.body);
assert.equal(applied.candidate.checkRoomConflicts, true);
assert.deepEqual(applied.plan, { steps: [1] });
assert.equal(calls.at(-1).options.headers.Authorization, 'refreshed-token');
await scoped.request('bulk', [{ courseName: 'A' }, { courseName: 'B' }]);
assert.ok(JSON.parse(calls.at(-1).options.body).every(item => item.checkRoomConflicts === true));
await scoped.request('bulk', { items: [{ courseName: 'A' }] });
assert.equal(JSON.parse(calls.at(-1).options.body).items[0].checkRoomConflicts, true);
await otherView.request('0/check', {});
assert.equal(JSON.parse(calls.at(-1).options.body).checkRoomConflicts, false, 'Preferences must not leak between views');
const untouched = { method: 'POST', body: JSON.stringify({ name: 'Faculty' }) };
await scoped._fetch('https://api.test/faculty/', untouched);
assert.equal(calls.at(-1).options, untouched, 'Do not change unrelated API requests');
await scoped._fetch('https://api.test/schedules/', { method: 'GET' });
assert.equal(calls.at(-1).options.body, undefined);
const changes = { time: '8-9AM', checkRoomConflicts: true };
assert.equal(roomCheckPayload(changes, false).checkRoomConflicts, false);
assert.equal(changes.checkRoomConflicts, true, 'Do not mutate draft payloads');
assert.equal(Object.hasOwn(base, 'checkRoomConflicts'), false);
console.log('Room check API scope: checks, saves, bulk, suggestions, apply, swap, live preference and auth isolation passed');
