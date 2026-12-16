import assert from 'node:assert/strict';
import XLSX from 'xlsx';
import { COURSE_LOADING_CSV_COLUMNS, buildCourseLoadingCsv, courseLoadingCsvRows, courseLoadingCsvFilename, needsCourseTypeLookup } from '../src/utils/courseLoadingCsv.js';

const rows = [{ id: 1, courseName: ' ACCT 101 ', courseTitle: ' Accounting, "Theory"\n& Practice ',
  blockCode: ' BSBA-HRM 2-1 ', unit: 3, programcode: ' BSBA-HRM ', faculty: ' DORIS PATEÑO ',
  term: ' 2nd ', time: ' 4-5PM ', room: ' EB 102 ', prospectus: { courseType: ' IR ' } },
  { course_name: ' AGB 101 ', course_title: ' Español / Peñaflor / 中文 ', section: ' BSAB 1-1 ', units: 0,
    programcode: ' BSAB ', instructor: ' Pen\u0303a ', term: 'Sem', time: 'TBA', room: '', prospectus_id: 12 },
  { courseName: 'EDUC 1', courseTitle: 'Education', blockInfo: { block_code: 'BSED-MATH 1-1', room: 'BP 101' },
    programcode: 'BSED-MATH', yearlevel: '1st Year', sem: '2nd', facultyProfile: { faculty: 'Faculty Ñ' } }];
const prospectus = [{ id: 12, coursetype: 'MAJOR' },
  { programcode: 'BSED-MATH', courseName: 'EDUC 1', yearlevel: '1st Year', semester: '2nd Semester', coursetype: 'Professional Education' },
  { programcode: 'OTHER', courseName: 'EDUC 1', yearlevel: '1st Year', semester: '2nd Semester', coursetype: 'IR' }];
const csv = buildCourseLoadingCsv(rows, prospectus);
const bytes = new TextEncoder().encode(csv);
assert.deepEqual(Array.from(bytes.slice(0, 3)), [0xEF, 0xBB, 0xBF]);
const book = XLSX.read(bytes, { type: 'array', raw: true });
const imported = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: '' });
assert.deepEqual(imported[0], ['Code', 'Title', 'Section', 'Units', 'Program', 'Type', 'Faculty', 'Term', 'Time', 'Room']);
assert.deepEqual(imported[0], COURSE_LOADING_CSV_COLUMNS);
assert.equal(imported.length, rows.length + 1);
assert.ok(imported.every(row => row.length === 10));
assert.equal(imported[1][1], 'Accounting, "Theory"\n& Practice');
assert.equal(imported[1][6], 'DORIS PATEÑO');
assert.equal(imported[2][1], 'Español / Peñaflor / 中文');
assert.equal(imported[2][6], 'Peña');
assert.equal(String(imported[2][3]), '0');
assert.equal(imported[2][5], 'MAJOR');
assert.equal(imported[3][5], 'PROFED');
assert.equal(imported[3][9], 'BP 101');
assert.ok(courseLoadingCsvRows(rows, prospectus).flat().every(value => value === value.trim()));
assert.ok(csv.endsWith('\r\n'));
assert.equal(needsCourseTypeLookup([rows[0]]), false);
assert.equal(needsCourseTypeLookup(rows), true);
const ambiguous = [...prospectus, { ...prospectus[1], coursetype: 'MAJOR' }];
assert.equal(courseLoadingCsvRows([rows[2]], ambiguous)[0][5], '', 'Do not guess ambiguous course types');
assert.equal(courseLoadingCsvFilename('2026-2027', '2nd Semester', new Date('2026-12-15T18:04:05Z')),
  'course-loading_2026-2027_2nd-Semester_2026-12-16_020405.csv');
console.log('CSV export: exact screenshot columns, Excel UTF-8 round-trip, ñ/Unicode, whitespace, quotes/newlines, type lookup and timestamp passed');
