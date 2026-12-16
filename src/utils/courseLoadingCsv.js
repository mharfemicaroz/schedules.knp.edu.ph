import { prospectusCourseType } from './courseType.js';

export const COURSE_LOADING_CSV_COLUMNS = ['Code', 'Title', 'Section', 'Units', 'Program', 'Type', 'Faculty', 'Term', 'Time', 'Room'];
const clean = value => String(value ?? '').normalize('NFC').trim();
const key = value => clean(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
const semesterKey = value => {
  const normalized = key(value);
  return normalized.startsWith('1') ? '1st' : normalized.startsWith('2') ? '2nd' : normalized.startsWith('S') ? 'Summer' : normalized;
};
const codeOf = row => row.courseName || row.course_name || row.code || row.prospectus?.courseName || row.prospectus?.course_name;
const programOf = row => row.programcode || row.program || row.prospectus?.programcode;
const rawType = row => row.coursetype || row.courseType || row.course_type
  || row.prospectus?.coursetype || row.prospectus?.courseType;

export function needsCourseTypeLookup(schedules) {
  return schedules.some(row => !clean(rawType(row)));
}

export function courseLoadingCsvRows(schedules, prospectus = []) {
  const byId = new Map(prospectus.filter(row => row.id != null && clean(row.id)).map(row => [String(row.id), row]));
  const byCourse = new Map();
  const courseKey = row => [key(programOf(row)), key(codeOf(row))].join('|');
  prospectus.forEach(row => {
    const entry = byCourse.get(courseKey(row)) || [];
    entry.push(row); byCourse.set(courseKey(row), entry);
  });
  const typeFor = row => {
    let type = clean(rawType(row));
    if (!type) type = clean(rawType(byId.get(String(row.prospectusId ?? row.prospectus_id)) || {}));
    if (!type) {
      const year = clean(row.yearlevel).match(/\d+/)?.[0];
      const sem = semesterKey(row.semester || row.sem);
      const candidates = (byCourse.get(courseKey(row)) || []).filter(item =>
        (!year || clean(item.yearlevel).match(/\d+/)?.[0] === year)
        && (!sem || semesterKey(item.semester || item.sem) === sem));
      const types = new Set(candidates.map(item => clean(rawType(item))).filter(Boolean).map(value => prospectusCourseType({ coursetype: value })));
      if (types.size === 1) type = [...types][0];
    }
    return type ? prospectusCourseType({ coursetype: type }) : '';
  };
  return schedules.map(row => [
    codeOf(row), row.courseTitle || row.course_title || row.title || row.prospectus?.courseTitle || row.prospectus?.course_title,
    row.blockCode || row.block_code || row.section || row.blockInfo?.block_code,
    row.unit ?? row.units, programOf(row), typeFor(row),
    row.facultyName || row.facultyProfile?.faculty || (typeof row.faculty === 'string' ? row.faculty : '') || row.instructor,
    row.term, row.time || row.schedule, row.room || row.blockInfo?.room,
  ].map(clean)).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })
    || a[2].localeCompare(b[2], undefined, { numeric: true }) || a[7].localeCompare(b[7]));
}

export function buildCourseLoadingCsv(schedules, prospectus = []) {
  const quote = value => `"${clean(value).replace(/"/g, '""')}"`;
  return '\uFEFF' + [COURSE_LOADING_CSV_COLUMNS, ...courseLoadingCsvRows(schedules, prospectus)]
    .map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}

export function courseLoadingCsvFilename(schoolyear, semester, date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(part => [part.type, part.value]));
  const safe = value => clean(value).replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-|-$/g, '');
  return `course-loading_${safe(schoolyear)}_${safe(semester)}_${parts.year}-${parts.month}-${parts.day}_${parts.hour}${parts.minute}${parts.second}.csv`;
}
