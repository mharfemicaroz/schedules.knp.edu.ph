const text = value => String(value || '').trim();
const nameKey = value => text(value).toLocaleLowerCase().replace(/\s+/g, ' ');

export function buildFacultyPrintEntries(faculties, schedules) {
  const byId = new Map();
  const byName = new Map();
  for (const row of schedules) {
    const id = row.facultyId ?? row.faculty_id ?? row.facultyProfile?.id;
    const name = nameKey(row.facultyName || row.faculty || row.instructor || row.facultyProfile?.faculty);
    const key = id != null ? String(id) : name;
    const map = id != null ? byId : byName;
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({
      ...row,
      code: row.code || row.courseName || row.course_name || row.prospectus?.course_name || '',
      title: row.title || row.courseTitle || row.course_title || row.prospectus?.course_title || '',
      unit: row.unit ?? row.units ?? 0,
      room: row.room || row.blockInfo?.room || '',
      section: row.section || row.blockCode || row.block_code || row.blockInfo?.block_code || '',
    });
  }
  return faculties.map(faculty => {
    const name = text(faculty.name || faculty.faculty || faculty.full_name);
    const items = [...(byId.get(String(faculty.id)) || []), ...(byName.get(nameKey(name)) || [])];
    return { faculty, key: String(faculty.id), name,
      department: text(faculty.department || faculty.dept || faculty.department_name || faculty.departmentName) || 'Unassigned',
      employment: text(faculty.employment), items,
      units: items.reduce((sum, row) => sum + (Number(row.unit) || 0), 0) };
  }).sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name));
}

export function filterFacultyPrintEntries(entries, { department = '', employment = '', search = '', includeEmpty = false } = {}) {
  const query = nameKey(search);
  return entries.filter(entry => (includeEmpty || entry.items.length > 0)
    && (!department || entry.department === department)
    && (!employment || entry.employment === employment)
    && (!query || nameKey(`${entry.name} ${entry.department}`).includes(query)));
}
