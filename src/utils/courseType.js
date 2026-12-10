export function prospectusCourseType(row) {
  const raw = String(row.coursetype || row.courseType || row.course_type || '').trim();
  const key = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const aliases = {
    GENED: 'GENED', GENERALEDUCATION: 'GENED', GE: 'GENED',
    PROFED: 'PROFED', PROFESSIONALEDUCATION: 'PROFED',
    MAJOR: 'MAJOR', IR: 'IR', MANDATED: 'MANDATED', ELECTIVE: 'ELECTIVE',
  };
  return aliases[key] || raw.toUpperCase() || 'Unclassified';
}
