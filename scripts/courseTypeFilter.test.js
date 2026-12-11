import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { prospectusCourseType } from '../src/utils/courseType.js';
import { updateCourseLoadingRoute } from '../src/utils/courseLoadingRoute.js';
const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const source = fs.readFileSync(new URL('../src/components/CoursesView.jsx', import.meta.url), 'utf8');
const nodes = {};
traverse(parse(source, { sourceType: 'module', plugins: ['jsx'] }), { VariableDeclarator(path) {
  if (['eligibleCourseOptions', 'courseTypeOptions', 'courseOptions'].includes(path.node.id.name)) nodes[path.node.id.name] = path.node.init.arguments[0];
} });
const row = (id, code, type, extra = {}) => ({ id, courseName: code, courseTitle: code, coursetype: type,
  programcode: 'BSAB', yearlevel: '1st Year', semester: '2nd Semester', ...extra });
const context = vm.createContext({
  prospectusCourseType, program: 'BSAB', year: '1', courseType: '', query: '',
  settingsLoad: { semester: '2nd' }, isAdmin: false, allowedDepts: ['BSAB'],
  normalizeSem: value => String(value || '').toLowerCase().slice(0, 3),
  norm: value => String(value || '').toLowerCase().trim(),
  normCode: value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
  courseIsActive: value => value.is_active !== false,
  hasMappedScheduleForProspectus: value => value.id === 9,
  choosePreferredProspectusRow: (current, candidate) => current || candidate,
  allProspectus: [row(1, 'GE 1', 'General Education'), row(2, 'GE1', 'MAJOR', { courseTitle: 'GE 1' }),
    row(3, 'EDUC 1', 'Professional Education'), row(4, 'OTHER', ''),
    row(5, 'HIDDEN', 'IR', { programcode: 'BSED' }), row(6, 'YEAR2', 'IR', { yearlevel: '2nd Year' }),
    row(7, 'SEM1', 'IR', { semester: '1st Semester' }), row(8, 'INACTIVE', 'MANDATED', { is_active: false }),
    row(9, 'MAPPED', 'ELECTIVE', { is_active: false })],
});
const evaluate = key => vm.runInContext(`(${source.slice(nodes[key].start, nodes[key].end)})()`, context);
const refresh = () => {
  context.eligibleCourseOptions = evaluate('eligibleCourseOptions');
  return evaluate('courseOptions');
};
refresh();
assert.deepEqual(Array.from(evaluate('courseTypeOptions')), ['ELECTIVE', 'GENED', 'MAJOR', 'PROFED', 'Unclassified']);
context.courseType = 'MAJOR';
assert.equal(refresh().length, 1);
assert.equal(refresh()[0].id, 2, 'Filter by type before grouping equivalent course codes');
context.courseType = 'PROFED';
assert.equal(refresh()[0].id, 3);
context.courseType = 'Unclassified';
assert.equal(refresh()[0].id, 4);
context.courseType = 'GENED'; context.query = 'missing';
assert.equal(refresh().length, 0);
assert.ok(evaluate('courseTypeOptions').includes('GENED'), 'Keep the selected type visible when search has no results');
context.query = ''; context.courseType = '';
assert.ok(refresh().some(item => item.id === 9), 'Mapped inactive courses retain existing visibility rules');
context.program = ''; refresh();
assert.ok(!context.eligibleCourseOptions.some(item => item.id === 5), 'Keep department access filtering');
const changed = updateCourseLoadingRoute('tab=courses&courseProgram=BSAB&courseYear=1&courseId=2&courseKey=GE1',
  { courseType: 'MAJOR', courseId: null, courseKey: null });
const restored = new URLSearchParams(changed.toString());
assert.equal(restored.get('courseType'), 'MAJOR');
assert.equal(restored.get('courseProgram'), 'BSAB');
assert.equal(restored.get('courseYear'), '1');
assert.equal(restored.has('courseId'), false);
assert.equal(updateCourseLoadingRoute(restored, { courseType: '' }).has('courseType'), false);
console.log('Courses type filter: aliases, grouping, program/year/semester/search, mapped courses, access and URL persistence passed');
