import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { computeTeachingOverload } from '../src/utils/teachingOverload.js';
import { buildFacultyPrintEntries, filterFacultyPrintEntries } from '../src/utils/facultyPrint.js';
import { buildTable, buildPrintPage, buildPrintDocument, printContent } from '../src/utils/printDesign.js';

const faculties = [
  { id: 98, faculty: 'Doris Pateño', dept: 'BSAB', employment: 'Part-time' },
  { id: 81, name: 'Mharfe Micaroz', department: 'BSED', employment: 'Full-time' },
  { id: 99, name: 'No Load', dept: 'BSAB', employment: 'Full-time' },
];
const entries = buildFacultyPrintEntries(faculties, [
  { id: 1, faculty_id: 98, course_name: 'AGB 104', course_title: 'Principles of Accounting', unit: 3, term: '1st', blockInfo: { room: 'OB 113', block_code: 'BSAB 2-1' } },
  { id: 2, facultyId: 81, code: 'M 109', title: 'Modern Geometry', unit: 3, term: 'Sem' },
  { id: 3, instructor: ' DORIS PATEÑO ', courseName: 'AGB 105', units: 2 },
  { id: 4, faculty_id: 777, instructor: 'Doris Pateño', unit: 99 }, // Never match an incorrect ID by name.
]);
const doris = entries.find(entry => entry.key === '98');
assert.equal(doris.items.length, 2);
assert.equal(doris.units, 5);
assert.equal(doris.items[0].code, 'AGB 104');
assert.equal(doris.items[0].room, 'OB 113');
assert.equal(doris.items[0].section, 'BSAB 2-1');
assert.equal(filterFacultyPrintEntries(entries).length, 2);
assert.equal(filterFacultyPrintEntries(entries, { includeEmpty: true }).length, 3);
assert.deepEqual(filterFacultyPrintEntries(entries, { department: 'BSAB', employment: 'Part-time', search: 'PATEÑO' }).map(entry => entry.key), ['98']);
assert.equal(filterFacultyPrintEntries(entries, { department: 'BSBA' }).length, 0);
// Passing only accessible faculty prevents otherwise-present schedules appearing in the batch.
assert.equal(buildFacultyPrintEntries([faculties[0]], [{ faculty_id: 81, unit: 3 }])[0].items.length, 0);

const pageA = { content: { title: 'Faculty: Doris Pateño', bodyHtml: '<p>Doris courses</p>' }, options: { compact: true, preparedBy: 'BSAB Head' } };
const pageB = { content: { title: 'Faculty: Mharfe Micaroz', bodyHtml: '<p>Mharfe courses</p>' }, options: { compact: true, preparedBy: 'BSED Head' } };
const singleA = buildPrintPage(pageA.content, pageA.options);
const singleB = buildPrintPage(pageB.content, pageB.options);
const individual = buildPrintDocument(pageA.content, pageA.options);
assert.ok(individual.includes(singleA.html));
const batch = buildPrintDocument({ title: 'Faculty Teaching Loads' }, { compact: true, pages: [pageA, pageB], fitFacultyPages: true });
assert.ok(batch.includes(singleA.html));
assert.ok(batch.includes(singleB.html));
assert.equal((batch.match(/<section class="prt-batch-page">/g) || []).length, 2);
assert.equal((batch.match(/class='inst-hero'/g) || []).length, 2);
assert.equal((batch.match(/Conforme:/g) || []).length, 2);
assert.ok(batch.includes('BSAB Head') && batch.includes('BSED Head'));
assert.ok(batch.includes('page-break-after: always'));
assert.ok(batch.includes('page.style.zoom'));
let written = '';
const target = { closed: false, document: { open() {}, write(html) { written = html; }, close() {} } };
assert.equal(printContent({ title: 'Faculty Teaching Loads' }, { pages: [pageA, pageB], printWindow: target }), true);
assert.ok(written.includes('Doris courses') && written.includes('Mharfe courses'));
assert.equal(printContent(pageA.content, { printWindow: { closed: true } }), false);
console.log('Faculty batch print: matching, filters, empty loads, shared single-page layout, signatories, page breaks and print window passed');

// Exercise the real faculty report builder, rather than a separate test template.
const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const source = fs.readFileSync(new URL('../src/pages/CourseLoading.jsx', import.meta.url), 'utf8');
const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
let reportNode;
traverse(ast, { VariableDeclarator(path) { if (path.node.id.name === 'buildFacultyPrintPage') reportNode = path.node.init; } });
assert.ok(reportNode);
const builder = vm.runInNewContext(`(${source.slice(reportNode.start, reportNode.end)})`, {
  sortFacultyScheduleItems: rows => rows,
  esc: value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
  computeTeachingOverload,
  isNSTPCourse: row => /^NSTP/.test(row.code || ''),
  getFacultyOverloadOverride: () => null,
  facultyOverloadOverrides: {},
  settingsLoad: { school_year: '2026-2027', semester: '2nd Semester' },
  encodeShareFacultyName: () => 'faculty-token',
  buildTable,
  resolvePrintSignatories: async () => ({ preparedBy: 'Academic Head', preparedRole: 'Program Head' }),
});
const faculty = { name: 'Sample Faculty', department: 'BSAB', designation: 'Adviser', employment: 'Full-time', loadReleaseUnits: 12 };
const courses = [{ code: 'AGB 104', title: 'Accounting', unit: 18, term: '1st' }, { code: 'NSTP 2', title: 'NSTP', unit: 3, term: 'Sem' }];
const detailed = await builder(faculty, courses);
const simple = await builder(faculty, courses, 'simple');
assert.equal(detailed.content.bodyHtml, (await builder(faculty, courses, 'detailed')).content.bodyHtml);
for (const page of [detailed, simple]) {
  assert.ok(page.content.bodyHtml.includes('Sample Faculty'));
  assert.ok(page.content.bodyHtml.includes('AGB 104'));
  assert.ok(!/Notice of Teaching Load|Admit only|This load is tentative|Classes for/.test(page.content.bodyHtml));
  const html = buildPrintPage(page.content, page.options).html;
  assert.ok(html.includes('Conforme:') && html.includes('Academic Head'));
}
assert.ok(detailed.content.bodyHtml.includes('Department'));
assert.ok(detailed.content.bodyHtml.includes('Load Release Units'));
assert.ok(detailed.content.bodyHtml.includes('Credited 1st Term'));
assert.ok(detailed.content.bodyHtml.includes('prt-qr-card'));
assert.ok(simple.content.bodyHtml.includes('<th>Total Courses</th><td>2</td>'));
assert.ok(simple.content.bodyHtml.includes('<th>Total Load Units</th><td>21</td>'));
assert.ok(!/Department|Designation|Load Release|Credited|Term Units|prt-qr-card|NSTP Hrs/.test(simple.content.bodyHtml));
assert.equal(simple.options.hidePrinted, true);
console.log('Detailed default and Simple report builder: course totals, signatures, omitted extra details and no notice passed');
