import React from 'react';
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, ModalFooter,
  Button, HStack, VStack, Text, Input, Select, Checkbox, Spinner, Badge, Box, useToast } from '@chakra-ui/react';
import { buildFacultyPrintEntries, filterFacultyPrintEntries } from '../utils/facultyPrint';
import { printContent } from '../utils/printDesign';

export default function FacultyPrintModal({ isOpen, onClose, faculties, schoolYear, semester, loadSchedules, buildPage, format = 'detailed', onFormatChange }) {
  const toast = useToast();
  const [schedules, setSchedules] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [printing, setPrinting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [selected, setSelected] = React.useState(new Set());
  const [department, setDepartment] = React.useState('');
  const [employment, setEmployment] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [includeEmpty, setIncludeEmpty] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const loader = React.useRef(loadSchedules);
  loader.current = loadSchedules;
  React.useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true); setError(''); setSchedules([]); setSelected(new Set());
    setDepartment(''); setEmployment(''); setSearch(''); setIncludeEmpty(false);
    (async () => {
      try {
        const rows = await loader.current();
        if (active) setSchedules(rows);
      } catch (e) {
        if (active) setError(e?.message || 'Could not load faculty schedules.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [isOpen, schoolYear, semester, retry]);
  const entries = React.useMemo(() => buildFacultyPrintEntries(faculties, schedules), [faculties, schedules]);
  const visible = React.useMemo(() => filterFacultyPrintEntries(entries, { department, employment, search, includeEmpty }),
    [entries, department, employment, search, includeEmpty]);
  const chosen = visible.filter(entry => selected.has(entry.key));
  const departments = [...new Set(entries.map(entry => entry.department))];
  const employments = [...new Set(entries.map(entry => entry.employment).filter(Boolean))].sort();
  const selectShown = checked => setSelected(previous => {
    const next = new Set(previous);
    visible.forEach(entry => checked ? next.add(entry.key) : next.delete(entry.key));
    return next;
  });
  const print = async () => {
    if (!chosen.length || printing || loading) return;
    // Open on the click, before asynchronous signatory lookups, to avoid pop-up blocking.
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast({ title: 'Allow pop-ups to print', status: 'warning' }); return; }
    printWindow.document.body.textContent = 'Preparing faculty reports…';
    setPrinting(true);
    try {
      const pages = [];
      for (const entry of chosen) pages.push(await buildPage(entry.faculty, entry.items, format));
      const opened = printContent({ title: 'Faculty Teaching Loads' }, { pageSize: 'A4', orientation: 'portrait', compact: true, pages, fitFacultyPages: true, printWindow });
      if (!opened) toast({ title: 'Allow pop-ups to print', status: 'warning' });
      else onClose();
    } catch (e) { printWindow.close(); toast({ title: 'Print failed', description: e?.message || 'Could not prepare faculty reports.', status: 'error' }); }
    finally { setPrinting(false); }
  };
  return <Modal isOpen={isOpen} onClose={printing ? () => {} : onClose} size="4xl" scrollBehavior="inside" isCentered>
    <ModalOverlay /><ModalContent>
      <ModalHeader>Print Faculty Teaching Loads</ModalHeader><ModalCloseButton isDisabled={printing} />
      <ModalBody>
        <VStack align="stretch" spacing={4}>
          <Text>{schoolYear} · {semester}. One faculty report per page, using the individual Print layout.</Text>
          <Select aria-label="Batch faculty print format" value={format} onChange={e => onFormatChange(e.target.value)} isDisabled={printing}>
            <option value="detailed">Detailed — full faculty and load details</option>
            <option value="simple">Simple — name, courses, totals and signatures</option>
          </Select>
          {loading ? <HStack><Spinner /><Text>Loading current faculty schedules…</Text></HStack> : error ? <Box><Text color="red.500">{error}</Text><Button onClick={() => setRetry(value => value + 1)}>Retry</Button></Box> : <>
            <HStack flexWrap="wrap">
              <Select aria-label="Print department" placeholder="All departments" value={department} onChange={e => setDepartment(e.target.value)} isDisabled={printing}>
                {departments.map(value => <option key={value} value={value}>{value}</option>)}
              </Select>
              <Select aria-label="Print employment" placeholder="All employment types" value={employment} onChange={e => setEmployment(e.target.value)} isDisabled={printing}>
                {employments.map(value => <option key={value} value={value}>{value}</option>)}
              </Select>
              <Input placeholder="Search faculty or department" value={search} onChange={e => setSearch(e.target.value)} isDisabled={printing} />
            </HStack>
            <Checkbox isChecked={includeEmpty} onChange={e => setIncludeEmpty(e.target.checked)} isDisabled={printing}>Include faculty without schedules</Checkbox>
            <HStack justify="space-between" flexWrap="wrap">
              <HStack><Button size="sm" onClick={() => selectShown(true)} isDisabled={printing}>Select all shown</Button><Button size="sm" variant="ghost" onClick={() => selectShown(false)} isDisabled={printing}>Clear shown</Button></HStack>
              <Badge>{chosen.length} selected / {visible.length} shown</Badge>
            </HStack>
            <Text fontSize="sm">Only selected faculty matching the current filters will print.</Text>
            {!visible.length && <Text>No faculty match these filters.</Text>}
            {visible.map(entry => <Box key={entry.key} borderWidth="1px" rounded="md" p={3}>
              <Checkbox w="full" isChecked={selected.has(entry.key)} isDisabled={printing} onChange={e => {
                const checked = e.target.checked;
                setSelected(previous => { const next = new Set(previous); if (checked) next.add(entry.key); else next.delete(entry.key); return next; });
              }}>
                <Text fontWeight="semibold">{entry.name}</Text>
                <Text fontSize="sm">{entry.department} · {entry.employment || 'Employment unspecified'} · {entry.items.length} courses · {entry.units} units</Text>
              </Checkbox>
            </Box>)}
          </>}
        </VStack>
      </ModalBody>
      <ModalFooter gap={3}>
        <Button variant="ghost" onClick={onClose} isDisabled={printing}>Cancel</Button>
        <Button colorScheme="blue" onClick={print} isLoading={printing} loadingText="Preparing reports" isDisabled={loading || !!error || !chosen.length}>Print selected faculty ({chosen.length})</Button>
      </ModalFooter>
    </ModalContent>
  </Modal>;
}
