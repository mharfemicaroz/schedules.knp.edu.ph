import assert from 'node:assert/strict';
import { lockAllSchedules } from '../src/utils/lockAllSchedules.js';
const requests = [], progress = [];
const result = await lockAllSchedules({ schoolyear: '2026-2027', semester: '2nd', onProgress: item => progress.push(item),
  lockBatch: async payload => {
    requests.push(payload);
    const batch = requests.length;
    return { total: 600, processed: Math.min(batch * 250, 600), locked: batch === 3 ? 50 : 100,
      throughId: 700, nextAfterId: batch * 250, done: batch === 3 };
  } });
assert.deepEqual(progress.map(item => item.percent), [41, 83, 100]);
assert.equal(result.locked, 250);
assert.equal(requests[1].throughId, 700); assert.equal(requests[1].afterId, 250);
assert.ok(requests.every(item => item.schoolyear === '2026-2027' && item.semester === '2nd'));
await assert.rejects(() => lockAllSchedules({ lockBatch: async () => ({ total: 1, processed: 0, nextAfterId: 0 }), onProgress() {} }), /did not advance/);
let calls = 0;
await lockAllSchedules({ onProgress() {}, lockBatch: async () => {
  if (calls++ === 0) { const error = new Error('Busy'); error.body = '{"retryable":true}'; throw error; }
  return { total: 0, processed: 0, locked: 0, done: true };
} });
assert.equal(calls, 2);
await assert.rejects(() => lockAllSchedules({ onProgress() {}, lockBatch: async () => { throw new Error('Forbidden'); } }), /Forbidden/);
console.log('Lock All progress: committed batch percentages, stable scope, retries, errors and cursor safety passed');
