import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { prospectusCourseType } from '../src/utils/courseType.js';
const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const source = fs.readFileSync(new URL('../src/components/CourseSummaryView.jsx', import.meta.url), 'utf8');
const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
const callbacks = {};
traverse(ast, { VariableDeclarator(path) {
  if (['coverageStats', 'scopedCourses', 'activeBlocks'].includes(path.node.id.name)) callbacks[path.node.id.name] = path.node.init.arguments[0];
} });
const context = vm.createContext({ prospectusCourseType, semester: '2nd Semester', schoolYear: '2026-2027', program: '' });
vm.runInContext(source.slice(source.indexOf('const normalizeProgramCode'), source.indexOf('function RadialGauge')), context);
const evaluate = name => vm.runInContext(`(${source.slice(callbacks[name].start, callbacks[name].end)})()`, context);
const course = (id, code, type, programcode = 'BSAB', extras = {}) => ({ id, courseName: code, coursetype: type, programcode, yearlevel: '1st Year', semester: '2nd Semester', ...extras });
context.allProspectus = [course(1, 'GE-1', 'General Education'), course(10, 'GE 1', 'GENED'),
  course(2, 'EDUC1', 'PROFED'), course(3, 'AGB1', 'MAJOR'), course(4, 'OTHER1', ''),
  course(5, 'GE1', 'GENED', 'BSED-MATH'), course(6, 'M1', 'MANDATED', 'BSED-MATH'),
  course(7, 'IR1', 'IR', 'BSED-MATH'), course(8, 'EL1', 'ELECTIVE', 'BSED-MATH'),
  course(9, 'OLD1', 'GENED', 'BSAB', { is_active: false }), course(11, 'FIRST1', 'GENED', 'BSAB', { semester: '1st Semester' })];
context.blocks = [{ blockCode: 'BSAB 1-1' }, { blockCode: 'BSAB 1-2' }, { blockCode: 'BSED-MATH 1-1' },
  { blockCode: 'BSAB 2-1' }, { blockCode: 'BSAB 1-3', is_active: false }];
const schedule = (code, block, extra = {}) => ({ courseName: code, blockCode: block, faculty: 'Sample Faculty', sy: '2026-2027', sem: '2nd Semester', term: '1st', ...extra });
context.existing = [schedule('GE1', 'BSAB 1-1'), schedule('GE-1', 'BSAB 1-1'), schedule('EDUC1', 'BSAB 1-1', { faculty: 'TBA' }),
  schedule('AGB1', 'BSAB 1-2', { faculty: '', facultyId: 98 }), schedule('GE1', 'BSED-MATH 1-1'),
  schedule('EDUC1', 'BSAB 1-2', { sy: '2025-2026' }), schedule('IR1', 'BSED-MATH 1-1', { sem: '1st Semester' })];
context.activeBlocks = evaluate('activeBlocks');
context.scopedCourses = evaluate('scopedCourses');
const stats = evaluate('coverageStats');
assert.equal(stats.total, 12);
assert.equal(stats.assigned, 3);
assert.equal(stats.byCourseType.reduce((sum, row) => sum + row.count, 0), stats.total);
assert.equal(stats.byCourseType.reduce((sum, row) => sum + row.assigned, 0), stats.assigned);
const gened = stats.byCourseType.find(row => row.type === 'GENED');
assert.equal(gened.count, 3); assert.equal(gened.assigned, 2); assert.equal(gened.unassigned, 1);
assert.equal(stats.byCourseType.find(row => row.type === 'Unclassified').count, 2);
assert.equal(stats.byCourseType.find(row => row.type === 'PROFED').assigned, 0);
context.program = 'BSAB';
assert.equal(evaluate('coverageStats').total, 8);
assert.equal(evaluate('coverageStats').byCourseType.length, 4);
context.program = 'MISSING';
assert.equal(evaluate('coverageStats').byCourseType.length, 0);
context.program = ''; context.scopedCourses = [];
assert.ok(evaluate('coverageStats').byCourseType.every(row => row.assigned === 0));
context.scopedCourses = context.allProspectus.flatMap(row => context.activeBlocks.map(block => schedule(row.courseName, block.blockCode)));
assert.ok(evaluate('coverageStats').byCourseType.every(row => row.assigned === row.count));
context.allProspectus = null;
assert.equal(evaluate('coverageStats').byCourseType.length, 0);
assert.equal(prospectusCourseType({ courseType: 'prof ed' }), 'PROFED');
assert.equal(prospectusCourseType({ coursetype: 'NSTP' }), 'NSTP');
assert.equal(prospectusCourseType({}), 'Unclassified');
console.log('Course type coverage: prospectus types, course/block counts, deduplication, placeholders, filters, percentages and empty data passed');
