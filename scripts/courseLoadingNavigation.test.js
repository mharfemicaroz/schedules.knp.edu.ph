import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const browserGlobals = new Set(['window', 'document', 'localStorage', 'navigator', 'alert', 'confirm',
  'requestAnimationFrame', 'cancelAnimationFrame', 'IntersectionObserver', 'ResizeObserver', 'FileReader']);
let source, reset, switchTab, restore, reloadFaculty;
const bindings = new Set();
for (const file of ['src/pages/CourseLoading.jsx', 'src/components/CoursesView.jsx', 'src/components/FacultyPrintModal.jsx', 'src/components/LockAllSchedulesModal.jsx']) {
  const text = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const ast = parse(text, { sourceType: 'module', plugins: ['jsx'] });
  traverse(ast, {
    ReferencedIdentifier(path) {
      const name = path.node.name;
      assert.ok(path.scope.hasBinding(name) || name in globalThis || browserGlobals.has(name),
        `${file}:${path.node.loc.start.line}: undefined identifier ${name}`);
      if (file.includes('/pages/')) bindings.add(name);
    },
    VariableDeclarator(path) {
      if (!file.includes('/pages/')) return;
      if (path.node.id.name === 'clearTransientState') reset = path.node.init.arguments[0];
      if (path.node.id.name === 'switchViewMode') switchTab = path.node.init.arguments[0];
      if (path.node.id.name === 'reloadFacultyView') reloadFaculty = path.node.init;
    },
    CallExpression(path) {
      if (!file.includes('/pages/') || path.node.callee.property?.name !== 'useEffect') return;
      const callback = path.node.arguments[0];
      if (text.slice(callback.start, callback.end).includes('const changedTab = previousRouteTab.current')) restore = callback;
    },
  });
  if (file.includes('/pages/')) source = text;
}
assert.ok(reset && switchTab && restore);
const calls = [];
const context = { String };
for (const name of bindings) {
  if (/^set[A-Z]/.test(name)) context[name] = (...args) => calls.push([name, ...args]);
}
Object.assign(context, {
  blockRequestVersion: { current: 0 }, facultyRequestVersion: { current: 0 },
  allowedViews: ['blocks', 'faculty', 'courses', 'summary', 'facultySummary'],
  updateRoute: value => calls.push(['route', value]),
  filteredVisibleBlocks: [{ id: 90 }], filteredFaculty: [{ id: 98 }],
  routeBlockId: '90', routeFacultyId: '98', selectedBlock: null, selectedFaculty: null,
  previousRouteTab: { current: 'blocks' },
});
vm.createContext(context);
const callback = node => vm.runInContext(`(${source.slice(node.start, node.end)})`, context);
const clear = callback(reset);
const selectTab = callback(switchTab);
context.routeLoaders = { current: {
  clearTransientState: clear,
  onSelectBlock: block => calls.push(['block', block.id]),
  fetchFacultySchedules: faculty => calls.push(['faculty', faculty.id]),
} };
const restoreSelection = callback(restore);
// Execute the actual reset and navigation callbacks for all 25 transitions.
for (const from of context.allowedViews) {
  for (const to of context.allowedViews) {
    calls.length = 0;
    context.previousRouteTab.current = from;
    context.viewMode = to;
    assert.doesNotThrow(() => selectTab(to), `${from} -> ${to}: tab click`);
    assert.equal(calls.filter(call => call[0] === 'setRows').length, 0, 'Click delegates reset to URL restoration');
    assert.doesNotThrow(restoreSelection, `${from} -> ${to}: URL restoration`);
    assert.equal(calls.filter(call => call[0] === 'setRows').length, from === to ? 0 : 1);
    if (to === 'blocks') assert.ok(calls.some(call => call[0] === 'block' && call[1] === 90));
    if (to === 'faculty') assert.ok(calls.some(call => call[0] === 'faculty' && call[1] === 98));
  }
}
context.viewMode = 'blocks';
context.routeBlockId = 'missing';
context.selectedBlock = { id: 90 };
assert.doesNotThrow(restoreSelection);
context.viewMode = 'faculty';
context.routeFacultyId = 'missing';
context.selectedFaculty = { id: 98 };
assert.doesNotThrow(restoreSelection);
// The Reload button must refresh both the detail and the shared data that
// invalidates sidebar totals, and wait for both requests.
assert.ok(reloadFaculty);
const completed = [];
let finishDetail, finishShared;
context.clearSelectedFacultyOverloadOverride = () => completed.push('override');
context.fetchFacultySchedules = () => { completed.push('detail'); return new Promise(resolve => { finishDetail = resolve; }); };
context.reloadSchedulesForLoad = () => { completed.push('shared'); return new Promise(resolve => { finishShared = resolve; }); };
let finished = false;
const reload = callback(reloadFaculty)().then(() => { finished = true; });
assert.deepEqual(completed, ['override', 'detail', 'shared']);
finishDetail();
await Promise.resolve();
assert.equal(finished, false);
finishShared();
await reload;
assert.equal(finished, true);
console.log('Course Loading: no undefined identifiers; all 25 tab transitions and missing selections passed');
console.log('Faculty Reload refreshes detail and shared sidebar data and waits for both');
