const $ = id => document.getElementById(id);
const err = e => {
  $('message').textContent = e.message || String(e);
};
async function request(url, options) {
  const r = await fetch(url, options);
  if (!r.ok) throw new Error(await r.text());
  return r.status === 202 ? null : r.json();
}
const flags = text => text.split('\n').map(s => s.trim()).filter(Boolean);
function selectHTML(choices, initial) {
  const e = document.createElement('select');
  for (const [v, t] of choices) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t;
    e.append(o);
  }
  e.value = initial;
  return e;
}
function addStudent(path) {
  if (!path || [...document.querySelectorAll('.student')].some(x => x.dataset.path === path))
    return;
  const row = document.createElement('div');
  row.className = 'student';
  row.dataset.path = path;
  const label = document.createElement('label'), check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = true;
  label.append(check, document.createTextNode(' ' + path));
  row.append(label);
  const details = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = 'Build overrides';
  details.append(summary);
  const std = selectHTML(
      [['', 'Inherit standard'], ...['c++11', 'c++14', 'c++17', 'c++20', 'c++23'].map(x => [x, x])],
      '');
  std.className = 'std';
  std.setAttribute('aria-label', `C++ standard override for ${path}`);
  const opt = selectHTML(
      [
        ['', 'Inherit optimization'], ['default', 'Compiler default'],
        ...['-O0', '-O1', '-O2', '-O3', '-Os'].map(x => [x, x])
      ],
      '');
  opt.className = 'opt';
  opt.setAttribute('aria-label', `Optimization override for ${path}`);
  const extra = document.createElement('textarea');
  extra.placeholder = 'Additional arguments, one per line';
  extra.className = 'extra';
  extra.setAttribute('aria-label', `Additional flags override for ${path}`);
  const override = document.createElement('label'), cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.className = 'override-extra';
  override.append(cb, document.createTextNode(' Override additional flags'));
  const effective = document.createElement('p');
  effective.className = 'muted effective';
  details.append(std, opt, override, extra, effective);
  row.append(details);
  $('students').append(row);
  updateEffective();
  updateSnapshot();
}
function buildFor(row) {
  const opt = row.querySelector('.opt').value;
  return {
    Standard: row.querySelector('.std').value,
    Optimization: opt,
    Extra: row.querySelector('.override-extra').checked ? flags(row.querySelector('.extra').value) :
                                                          null
  };
}
function updateEffective() {
  for (const row of document.querySelectorAll('.student')) {
    const b = buildFor(row), opt = row.querySelector('.opt').value;
    const args = ['-std=' + (b.Standard || $('standard').value)];
    if (opt === 'default') {
    } else if (b.Optimization || $('optimization').value)
      args.push(b.Optimization || $('optimization').value);
    args.push(...(b.Extra === null ? flags($('extra').value) : b.Extra));
    row.querySelector('.effective').textContent = 'Effective flags: ' + args.join(' ');
  }
}
document.addEventListener('input', updateEffective);
document.addEventListener('change', updateEffective);
$('add-student').onclick = () => addStudent($('student-path').value.trim());
$('discover').onclick = async () => {
  try {
    for (const p of await request(
             '/api/discover?' +
             new URLSearchParams({base: $('base').value, pattern: $('pattern').value})))
      addStudent(p);
  } catch (e) {
    err(e)
  }
};
document.querySelectorAll('[data-browse]').forEach(button => {
  button.onclick = async () => {
    button.disabled = true;
    try {
      const response = await fetch('/api/pick-folder', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({path: $(button.dataset.browse).value})
      });
      if (!response.ok) throw new Error(await response.text());
      if (response.status !== 204) {
        const selected = await response.json();
        $(button.dataset.browse).value = selected.path;
        if (button.dataset.browse === 'tests') await loadExercises();
        updateSnapshot();
      }
    } catch (e) {
      err(e);
    } finally {
      button.disabled = false;
    }
  };
});
async function upload(entries, target) {
  try {
    const form = new FormData();
    for (const [file, path] of entries) {
      form.append('files', file, file.name);
      form.append('paths', path)
    }
    const roots = await request('/api/upload', {method: 'POST', body: form});
    if (target === 'tests') {
      if (roots.length !== 1) throw new Error('Select one tests folder');
      $('tests').value = roots[0];
      await loadExercises()
    } else
      roots.forEach(addStudent)
  } catch (e) {
    err(e)
  }
}
for (const target of ['tests', 'students']) {
  $(target + '-upload').onchange = e =>
      upload([...e.target.files].map(f => [f, f.webkitRelativePath]), target);
  const drop = $(target + '-drop');
  drop.ondragover = e => {
    e.preventDefault();
    drop.classList.add('active')
  };
  drop.ondragleave = () => drop.classList.remove('active');
  drop.ondrop = async e => {
    e.preventDefault();
    drop.classList.remove('active');
    try {
      const out = [];
      async function walk(entry, prefix) {
        if (entry.isFile) {
          const f = await new Promise((res, rej) => entry.file(res, rej));
          out.push([f, prefix + entry.name])
        } else if (entry.isDirectory) {
          const reader = entry.createReader();
          let batch;
          do {
            batch = await new Promise((res, rej) => reader.readEntries(res, rej));
            for (const child of batch) await walk(child, prefix + entry.name + '/')
          } while (batch.length)
        }
      }
      for (const item of e.dataTransfer.items) {
        const entry = item.webkitGetAsEntry();
        if (entry) await walk(entry, '')
      }
      if (!out.length) throw new Error('No files found in dropped folders');
      await upload(out, target)
    } catch (ex) {
      err(ex)
    }
  };
}
let loadedTestsPath = '';
let exerciseRequest = 0;
$('tests').addEventListener('input', () => {
  loadedTestsPath = '';
  exerciseRequest++;
  $('selection').textContent = 'Choose or enter a tests folder to see its exercises.';
});
$('tests').addEventListener('change', loadExercises);
$('scan-tests').addEventListener('click', loadExercises);
async function loadExercises() {
  const path = $('tests').value.trim();
  const requestNumber = ++exerciseRequest;
  loadedTestsPath = '';
  if (!path) {
    $('selection').textContent = 'Choose a tests folder to see its exercises.';
    return;
  }
  $('selection').textContent = 'Loading exercises…';
  try {
    const exercises = await request('/api/exercises?' + new URLSearchParams({path}));
    if (requestNumber !== exerciseRequest || path !== $('tests').value.trim()) return;
    const container = $('selection');
    container.replaceChildren();
    for (const exercise of exercises) {
      const row = document.createElement('div');
      row.className = 'exercise-selection';
      row.dataset.exercise = exercise.number;
      const label = document.createElement('label');
      const all = document.createElement('input');
      all.type = 'checkbox';
      all.className = 'exercise-check';
      all.checked = exercise.cases.length > 0;
      all.disabled = !exercise.cases.length;
      label.append(
          all, document.createTextNode(` Exercise ${exercise.number} (${exercise.folder})`));
      row.append(label);
      if (!exercise.cases.length) {
        const note = document.createElement('span');
        note.className = 'muted';
        note.textContent = ' No input files found.';
        row.append(note);
      } else {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = `${exercise.cases.length} input file(s)`;
        details.append(summary);
        for (const name of exercise.cases) {
          const caseLabel = document.createElement('label');
          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.className = 'case-check';
          checkbox.checked = true;
          checkbox.value = name;
          checkbox.onchange = () => {
            const cases = [...row.querySelectorAll('.case-check')];
            const count = cases.filter(item => item.checked).length;
            all.checked = count === cases.length;
            all.indeterminate = count > 0 && count < cases.length;
          };
          caseLabel.append(checkbox, document.createTextNode(' ' + name));
          details.append(caseLabel);
        }
        all.onchange = () => {
          for (const checkbox of row.querySelectorAll('.case-check'))
            checkbox.checked = all.checked;
          all.indeterminate = false;
        };
        row.append(details);
      }
      container.append(row);
    }
    loadedTestsPath = path;
    updateSnapshot();
  } catch (e) {
    if (requestNumber !== exerciseRequest) return;
    $('selection').textContent = 'Could not load exercises.';
    updateSnapshot();
    err(e);
  }
}
// The review and the request are derived from the same selection state.
function selectedRun(singleStudent) {
  const exercises = {};
  const rows = [...document.querySelectorAll('.exercise-selection')].filter(
      row => !row.querySelector('.exercise-check').disabled);
  let selectedCount = 0;
  let allSelected = rows.length > 0;
  for (const row of rows) {
    const cases = [...row.querySelectorAll('.case-check')];
    const selected = cases.filter(item => item.checked).map(item => item.value);
    if (selected.length) {
      exercises[row.dataset.exercise] = selected.length === cases.length ? [] : selected;
      selectedCount += selected.length;
    }
    if (selected.length !== cases.length) allSelected = false;
  }
  const timeout = Number($('timeout').value);
  const students = [...document.querySelectorAll('.student')]
                       .filter(x => singleStudent ? x.dataset.path === singleStudent :
                                                   x.querySelector('input[type=checkbox]').checked)
                       .map(x => ({Path: x.dataset.path, Build: buildFor(x)}));
  return {
    payload: {
      TestsFolder: $('tests').value.trim(),
      Students: students,
      Incremental: $('incremental').checked,
      Selection: {Exercises: allSelected ? {} : exercises},
      Timeout: timeout * 1000000000,
      Build: {
        Standard: $('standard').value,
        Optimization: $('optimization').value,
        Extra: flags($('extra').value)
      }
    }, selectedCount, allSelected, timeout
  };
}
function updateSnapshot() {
  const {payload, selectedCount, allSelected, timeout} = selectedRun();
  const build = payload.Build;
  const lines = [
    `Tests folder: ${payload.TestsFolder || 'Not selected'}`,
    `Students: ${payload.Students.length ? payload.Students.map(s => s.Path).join(', ') : 'None selected'}`,
    `Tests: ${!loadedTestsPath || loadedTestsPath !== payload.TestsFolder ? 'Scan a tests folder' :
        !selectedCount ? 'None selected' : allSelected ? 'All exercises and input files' :
        Object.entries(payload.Selection.Exercises).map(([exercise, cases]) =>
          `Exercise ${exercise}: ${cases.length ? cases.join(', ') : 'all input files'}`).join('; ')}`,
    `Build: ${build.Standard}, ${build.Optimization || 'compiler default'}, flags: ${build.Extra.join(' ') || 'none'}`,
    `Timeout: ${Number.isInteger(timeout) && timeout >= 1 && timeout <= 86400 ? timeout + ' seconds' : 'Invalid'}`,
    `Incremental: ${payload.Incremental ? 'On' : 'Off'}`
  ];
  for (const student of payload.Students) {
    const override = student.Build;
    if (override.Standard || override.Optimization || override.Extra !== null) {
      lines.push(`Override for ${student.Path}: standard ${override.Standard || 'inherit'}, ` +
          `optimization ${override.Optimization || 'inherit'}, flags ` +
          `${override.Extra === null ? 'inherit' : override.Extra.join(' ') || 'none'}`);
    }
  }
  $('run-snapshot').textContent = lines.join('\n');
}
document.addEventListener('input', updateSnapshot);
document.addEventListener('change', updateSnapshot);
async function runStudents(singleStudent) {
  try {
    $('message').textContent = '';
    const {payload, selectedCount, timeout} = selectedRun(singleStudent);
    updateSnapshot();
    if (!loadedTestsPath || loadedTestsPath !== payload.TestsFolder)
      throw new Error('Choose a valid tests folder first.');
    if (!selectedCount) throw new Error('Select at least one exercise or input file.');
    if (!Number.isInteger(timeout) || timeout < 1 || timeout > 86400)
      throw new Error('Timeout must be between 1 and 86400 seconds.');
    await request('/api/run', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    });
    refreshStatus();
  } catch (e) {
    if (singleStudent) $('show-setup').click();
    err(e);
  }
}
updateSnapshot();
$('run').onclick = () => runStudents();

let activeReport = '';
function studentReportID(name) {
  return name.trim().replaceAll(' ', '_').replaceAll('/', '_') || 'student';
}
function reportStudentID(url) {
  const parsed = new URL(url, window.location.href);
  if ((parsed.pathname === '/reports' || parsed.pathname === '/static/index.html' ||
       parsed.pathname === '/static/') && parsed.hash) {
    try { return decodeURIComponent(parsed.hash.slice(1)); } catch (_) { return ''; }
  }
  const match = parsed.pathname.match(/^\/static\/([^/]+)\/report\.html$/);
  if (match) {
    try { return decodeURIComponent(match[1]); } catch (_) { return ''; }
  }
  return '';
}
function markActiveReport() {
  const studentID = reportStudentID(activeReport);
  document.querySelectorAll('.report-row').forEach(row => {
    const active = !$('report-panel').hidden &&
        (row.querySelector('a').getAttribute('href') === activeReport ||
         (studentID && row.dataset.studentId === studentID));
    row.classList.toggle('active', !!active);
    const link = row.querySelector('a');
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
function syncFrameLocation() {
  try {
    const url = new URL($('report-frame').contentWindow.location.href);
    if (url.origin !== window.location.origin) return;
    activeReport = url.pathname + url.search + url.hash;
    markActiveReport();
  } catch (_) {
    // Cross-origin frames are not inspectable.
  }
}
$('report-frame').addEventListener('load', () => {
  try {
    const frame = $('report-frame').contentWindow;
    if (frame.location.origin !== window.location.origin) return;
    // The combined report uses replaceState, which does not emit hashchange.
    const replace = frame.history.replaceState;
    frame.history.replaceState = function(...args) {
      const result = replace.apply(this, args);
      syncFrameLocation();
      return result;
    };
    frame.addEventListener('hashchange', syncFrameLocation);
    frame.addEventListener('popstate', syncFrameLocation);
    syncFrameLocation();
  } catch (_) {
    // Cross-origin frames are not inspectable.
  }
});
function showReport(url) {
  activeReport = url;
  $('report-frame').src = url;
  $('setup').hidden = true;
  $('report-panel').hidden = false;
  document.body.classList.add('report-open');
  markActiveReport();
}
$('show-setup').onclick = () => {
  $('report-panel').hidden = true;
  $('setup').hidden = false;
  document.body.classList.remove('report-open');
  markActiveReport();
};
$('show-summary').onclick = event => {
  event.preventDefault();
  $('show-setup').click();
  $('run-summary').scrollIntoView({behavior: 'smooth'});
};
function handleReportClick(event) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  showReport(event.currentTarget.getAttribute('href'));
}
document.querySelectorAll('[data-report]')
    .forEach(link => link.addEventListener('click', handleReportClick));
let resultSignature = '';
let previousResults = new Map();
async function results() {
  const [data, files] =
      await Promise.all([request('/api/results'), request('/api/static-reports')]);
  const signature = JSON.stringify([data, files]);
  if (signature === resultSignature) {
    // A static report may be republished after its database result is saved.
    if (!$('report-panel').hidden && activeReport.startsWith('/static/')) {
      $('report-frame').src = activeReport;
    }
    return;
  }
  const totals = await request('/api/summary');
  const currentResults =
      new Map((data || []).map(item => [item.StudentName || item.ID, JSON.stringify(item)]));
  const activeStudent = (data || []).find(item => {
    const name = item.StudentName || item.ID;
    const staticName = studentReportID(name);
    return '/reports/' + encodeURIComponent(name) === activeReport ||
        '/static/' + encodeURIComponent(staticName) + '/report.html' === activeReport;
  });
  const changedActive = activeStudent &&
      previousResults.has(activeStudent.StudentName || activeStudent.ID) &&
      previousResults.get(activeStudent.StudentName || activeStudent.ID) !==
          currentResults.get(activeStudent.StudentName || activeStudent.ID);
  const activePath = new URL(activeReport || '/', window.location.href).pathname;
  if (!$('report-panel').hidden &&
      (changedActive ||
       (resultSignature &&
        ['/reports', '/static/', '/static/index.html', '/static/summary/',
         '/static/summary/index.html'].includes(activePath)))) {
    $('report-frame').src = activeReport;
  }
  previousResults = currentResults;
  resultSignature = signature;
  renderSummary(totals);
  const container = $('results');
  container.replaceChildren();
  const byName = new Set();
  for (const item of data || []) {
    const name = item.StudentName || item.ID;
    byName.add(studentReportID(name));
    const row = document.createElement('div');
    row.className = 'report-row';
    row.dataset.studentId = studentReportID(name);
    const link = document.createElement('a');
    link.href = '/reports/' + encodeURIComponent(name);
    link.textContent = name;
    link.addEventListener('click', handleReportClick);
    row.append(link);
    if (item.StudentPath) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rerun';
      button.textContent = '🔄';
      button.title = `Rerun ${name}`;
      button.setAttribute('aria-label', button.title);
      button.onclick = () => {
        addStudent(item.StudentPath);
        runStudents(item.StudentPath);
      };
      row.append(button);
    }
    container.append(row);
  }
  for (const name of files) {
    if (byName.has(name)) continue;
    const row = document.createElement('div');
    row.className = 'report-row';
    row.dataset.studentId = studentReportID(name);
    const link = document.createElement('a');
    link.href = '/static/' + encodeURIComponent(name) + '/report.html';
    link.textContent = name;
    link.addEventListener('click', handleReportClick);
    row.append(link);
    container.append(row);
  }
  if (!container.hasChildNodes()) container.textContent = 'No saved results yet.';
  markActiveReport();
}
function appendRow(body, values) {
  const row = document.createElement('tr');
  for (const value of values) {
    const cell = document.createElement('td');
    if (value instanceof Node) cell.append(value);
    else cell.textContent = String(value ?? 0);
    row.append(cell);
  }
  body.append(row);
}
function passRate(student) {
  const total = Number(student.Total) || 0;
  const passed = Number(student.Passed) || 0;
  const container = document.createElement('span');
  container.className = 'pass-rate';
  if (total <= 0) {
    container.textContent = 'No tests';
    return container;
  }
  const percent = Math.round(passed * 100 / total);
  const label = `${passed}/${total} (${percent}%)`;
  const text = document.createElement('span');
  text.textContent = label;
  const bar = document.createElement('progress');
  bar.max = total;
  bar.value = passed;
  bar.setAttribute('aria-label', `Pass rate: ${label}`);
  container.append(text, bar);
  return container;
}
function renderSummary(data) {
  const students = data.students || [];
  const rows = (data.summary && data.summary.Rows) || [];
  $('run-summary').hidden = students.length === 0;
  $('show-summary').hidden = students.length === 0;
  const studentTable = $('student-summary');
  studentTable.replaceChildren();
  for (const student of students) {
    const missing = (student.Groups || [])
                        .reduce(
                            (n, group) => n +
                                (group.Results || [])
                                    .filter(item => item.FailureType === 'source_missing')
                                    .length,
                            0);
    appendRow(studentTable, [
      student.StudentName, student.Total, student.Passed, passRate(student), student.Failed, student.CompileFails,
      student.RuntimeFails, student.DiffFails, missing
    ]);
  }
  const exerciseTable = $('exercise-summary');
  exerciseTable.replaceChildren();
  for (const row of rows)
    appendRow(exerciseTable, [
      row.Exercise, row.Total, row.AllPass, row.Partial, row.AllFail, row.CompileFail,
      row.NotSubmitted
    ]);
}
let lastResultsRevision;
let pollTimer;
let pollRunning = false;
async function refreshStatus() {
  if (pollRunning) return;
  clearTimeout(pollTimer);
  pollRunning = true;
  try {
    // Mark the previous response as stale so an HTTP error cannot be mistaken
    // for a successful refresh when HTMX leaves the existing markup in place.
    $('progress-body').querySelector('[data-status]')?.removeAttribute('data-status');
    await htmx.ajax('GET', '/fragments/status', {target: '#progress-body', swap: 'innerHTML'});
    const fragment = $('progress-body').querySelector('[data-status]');
    if (!fragment) throw new Error('Could not refresh run status');
    const status = JSON.parse(fragment.dataset.status);
    $('progress-log').textContent = (status.messages || []).join('\n');
    $('run').disabled = status.running;
    if (status.error) $('message').textContent = status.error;
    if (lastResultsRevision !== status.results_revision) {
      await results();
      lastResultsRevision = status.results_revision;
    }
  } catch (e) {
    err(e);
  } finally {
    pollRunning = false;
    pollTimer = setTimeout(refreshStatus, 1000);
  }
}
refreshStatus();
