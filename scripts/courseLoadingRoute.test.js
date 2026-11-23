import assert from 'node:assert/strict';
import { courseLoadingTab, updateCourseLoadingRoute } from '../src/utils/courseLoadingRoute.js';

const views = ['blocks', 'faculty', 'courses', 'summary'];
let route = updateCourseLoadingRoute('unrelated=keep', { tab: 'faculty', facultyId: 98, facultySearch: 'DORIS PATEÑO' });
assert.equal(courseLoadingTab(route, views), 'faculty');
assert.equal(new URLSearchParams(route.toString()).get('facultySearch'), 'DORIS PATEÑO');
const facultyLocation = route.toString();
route = updateCourseLoadingRoute(route, { tab: 'blocks', blockId: 90 });
assert.equal(route.get('unrelated'), 'keep');
assert.equal(route.get('facultyId'), '98'); // Switching tabs retains each tab's last selection.
assert.equal(route.get('blockId'), '90');
assert.equal(courseLoadingTab(new URLSearchParams(facultyLocation), views), 'faculty'); // Back/refresh.
route = updateCourseLoadingRoute(route, { tab: 'courses', courseId: 647, courseProgram: 'BSAB', courseYear: '2', courseKey: 'AGB104|principles of accounting' });
const restored = new URLSearchParams(route.toString());
assert.equal(restored.get('courseId'), '647');
assert.equal(restored.get('courseKey'), 'AGB104|principles of accounting');
assert.equal(restored.get('courseProgram'), 'BSAB');
assert.equal(restored.get('courseYear'), '2');
const cleared = updateCourseLoadingRoute(route, { courseId: null, courseKey: null, courseYear: '' });
assert.equal(cleared.has('courseId'), false);
assert.equal(cleared.has('courseKey'), false);
assert.equal(cleared.has('courseYear'), false);
assert.equal(route.get('courseId'), '647'); // No mutation of current router parameters.
assert.equal(courseLoadingTab(new URLSearchParams('tab=invalid'), views), 'blocks');
assert.equal(courseLoadingTab(new URLSearchParams('tab=facultySummary'), views), 'blocks');
assert.equal(courseLoadingTab(new URLSearchParams('tab=facultySummary'), [...views, 'facultySummary']), 'facultySummary');
console.log('Course Loading route round-trip, selection history, filter and permitted-tab checks passed');
