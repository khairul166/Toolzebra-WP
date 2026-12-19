/**
 * ToolZebra — National University (NU) Bangladesh CGPA Calculator
 * (/assets/js/tools/nu-cgpa-calculator.js)
 *
 * Driven directly by /data/nu-honours-cgpa-data.json (injected as window.toolnestNuCgpaData).
 * All dropdowns (Program → Syllabus → Department → Year), Non-Major Subject Picker,
 * and course lists are generated strictly from that JSON file.
 */
(function () {
  'use strict';

  const NU_GRADES = [
    { letter: 'A+', point: 4.0,  range: '80% – 100%', minMarks: 80 },
    { letter: 'A',  point: 3.75, range: '75% – 79%',  minMarks: 75 },
    { letter: 'A-', point: 3.5,  range: '70% – 74%',  minMarks: 70 },
    { letter: 'B+', point: 3.25, range: '65% – 69%',  minMarks: 65 },
    { letter: 'B',  point: 3.0,  range: '60% – 64%',  minMarks: 60 },
    { letter: 'B-', point: 2.75, range: '55% – 59%',  minMarks: 55 },
    { letter: 'C+', point: 2.5,  range: '50% – 54%',  minMarks: 50 },
    { letter: 'C',  point: 2.25, range: '45% – 49%',  minMarks: 45 },
    { letter: 'D',  point: 2.0,  range: '40% – 44%',  minMarks: 40 },
    { letter: 'F',  point: 0.0,  range: 'Below 40%',  minMarks: 0  }
  ];

  const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  function toBnNum(num) {
    return String(num).replace(/\d/g, function (d) { return BN_DIGITS[Number(d)] || d; });
  }

  function gradeFromCgpa(cgpa) {
    const g = Number(cgpa);
    if (!Number.isFinite(g) || g < 0) return NU_GRADES[NU_GRADES.length - 1];
    for (let i = 0; i < NU_GRADES.length; i++) {
      if (g + 1e-9 >= NU_GRADES[i].point) return NU_GRADES[i];
    }
    return NU_GRADES[NU_GRADES.length - 1];
  }

  function getClassInfo(cgpa, hasFailedCourse) {
    if (hasFailedCourse) {
      return {
        label: 'Incomplete (F Grade)',
        badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
        detail: 'Clear failed course(s) via improvement exam to receive final class.'
      };
    }
    if (cgpa >= 3.0) {
      return {
        label: 'First Class (1st Class)',
        badgeClass: 'bg-success-subtle text-success border border-success-subtle',
        detail: 'CGPA 3.00 – 4.00 qualifies as First Class under NU grading rules.'
      };
    }
    if (cgpa >= 2.25) {
      return {
        label: 'Second Class (2nd Class)',
        badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
        detail: 'CGPA 2.25 – 2.99 qualifies as Second Class under NU grading rules.'
      };
    }
    if (cgpa >= 2.0) {
      return {
        label: 'Third Class / Pass',
        badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
        detail: 'CGPA 2.00 – 2.24 qualifies as Third Class / Pass.'
      };
    }
    return {
      label: 'Fail (Below 2.00)',
      badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
      detail: 'Minimum CGPA 2.00 is required to pass.'
    };
  }

  function showToast(msg, type) {
    if (window.ToolZebra && typeof window.ToolZebra.showToast === 'function') {
      window.ToolZebra.showToast(msg, type || 'info');
    }
  }

  function copyText(text, btn) {
    if (window.ToolZebra && typeof window.ToolZebra.copyToClipboard === 'function') {
      window.ToolZebra.copyToClipboard(text, btn);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('Copied to clipboard!', 'success');
      });
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatCourseTag(typeStr) {
    const t = String(typeStr || '').toLowerCase();
    if (!t || t === 'major') return { label: '', isNonMajor: false };
    if (t === 'compulsory') return { label: 'Compulsory', isNonMajor: false };
    if (t === 'elective') return { label: 'Elective', isNonMajor: false };
    if (t === 'practical') return { label: 'Practical', isNonMajor: false };
    if (t === 'viva') return { label: 'Viva', isNonMajor: false };
    if (t === 'non_major' || t === 'non-major') return { label: 'Non-Major', isNonMajor: true };
    return { label: t.charAt(0).toUpperCase() + t.slice(1), isNonMajor: false };
  }

  function initNuCgpaCalculator() {
    const workspace = document.getElementById('tn-nu-cgpa-workspace');
    if (!workspace) return;

    const NU_DATA = (window.toolnestNuCgpaData && typeof window.toolnestNuCgpaData === 'object')
      ? window.toolnestNuCgpaData
      : {};

    // Selector Bar Elements
    const programSelect = document.getElementById('tn-nu-program');
    const syllabusSelect = document.getElementById('tn-nu-syllabus');
    const departmentSelect = document.getElementById('tn-nu-department');
    const yearSelect = document.getElementById('tn-nu-year');
    const selectorInfo = document.getElementById('tn-nu-selector-info');

    // Non-Major Subject Picker Elements
    const nonMajorCard = document.getElementById('tn-nu-nonmajor-card');
    const nonMajorTitle = document.getElementById('tn-nu-nonmajor-title');
    const nonMajorBadge = document.getElementById('tn-nu-nonmajor-badge');
    const nonMajorDesc = document.getElementById('tn-nu-nonmajor-desc');
    const nonMajorHint = document.getElementById('tn-nu-nonmajor-hint');
    const nonMajorOptionsWrap = document.getElementById('tn-nu-nonmajor-options');

    // View Containers
    const calcBody = document.getElementById('tn-nu-calculator-body');
    const paneSubject = document.getElementById('tn-nu-pane-subject');
    const paneYearly = document.getElementById('tn-nu-pane-yearly');

    // Subject Table Elements
    const coursesHeading = document.getElementById('tn-nu-courses-heading');
    const coursesMeta = document.getElementById('tn-nu-courses-meta');
    const subjectBody = document.getElementById('tn-nu-subject-tbody');
    const prevCheck = document.getElementById('tn-nu-prev-check');
    const prevFields = document.getElementById('tn-nu-prev-fields');
    const prevCgpaInput = document.getElementById('tn-nu-prev-cgpa');
    const prevCreditsInput = document.getElementById('tn-nu-prev-credits');

    // Year-wise Table Elements
    const yearBody = document.getElementById('tn-nu-year-tbody');
    const addYearBtn = document.getElementById('tn-nu-add-year');
    const presetBtns = workspace.querySelectorAll('[data-nu-preset]');

    // Action Buttons & Summary Elements
    const copyBtn = document.getElementById('tn-nu-copy-btn');
    const printBtn = document.getElementById('tn-nu-print-btn');
    const resetBtn = document.getElementById('tn-nu-reset-btn');
    const summaryWrap = document.getElementById('tn-nu-results');
    const outCgpa = document.getElementById('tn-nu-out-cgpa');
    const outLetter = document.getElementById('tn-nu-out-letter');
    const outCredits = document.getElementById('tn-nu-out-credits');
    const outPoints = document.getElementById('tn-nu-out-points');
    const outClassBadge = document.getElementById('tn-nu-out-class');
    const outClassDetail = document.getElementById('tn-nu-out-class-detail');
    const outMarksRange = document.getElementById('tn-nu-out-marks-range');
    const outFailedNote = document.getElementById('tn-nu-out-failed-note');

    let activeTab = 'subject'; // 'subject' | 'yearly'
    let activeNonMajor = null; // { pick, groups }
    let selectedNonMajors = [];
    let currentYearData = null;
    let lastSummaryText = '';
    let lastResult = null;

    function populateSelect(selectEl, placeholder, items, disabled) {
      if (!selectEl) return;
      selectEl.innerHTML = '<option value="">' + escapeHtml(placeholder) + '</option>';
      (items || []).forEach(function (item) {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        selectEl.appendChild(opt);
      });
      selectEl.disabled = Boolean(disabled);
    }

    function updateSelectorInfo(message) {
      if (!selectorInfo) return;
      if (!message) {
        selectorInfo.textContent = '';
        selectorInfo.classList.add('d-none');
        return;
      }
      selectorInfo.textContent = message;
      selectorInfo.classList.remove('d-none');
    }

    function getSelectionLabel() {
      const parts = [];
      [programSelect, syllabusSelect, departmentSelect, yearSelect].forEach(function (sel) {
        if (sel && sel.value && sel.selectedIndex >= 0) {
          parts.push(sel.options[sel.selectedIndex].text);
        }
      });
      return parts.join(' • ');
    }

    function getSelectedDepartmentObj() {
      const prog = NU_DATA[programSelect.value];
      const syl = prog && prog.syllabuses ? prog.syllabuses[syllabusSelect.value] : null;
      return (syl && syl.departments) ? syl.departments[departmentSelect.value] : null;
    }

    function buildGradeOptions(selectedPoint) {
      const hasValue = selectedPoint !== '' && selectedPoint !== null && selectedPoint !== undefined && Number.isFinite(Number(selectedPoint));
      let opts = '<option value=""' + (!hasValue ? ' selected' : '') + '>Select Grade</option>';
      opts += NU_GRADES.map(function (g) {
        const selected = hasValue && Number(selectedPoint) === g.point ? ' selected' : '';
        return '<option value="' + g.point.toFixed(2) + '"' + selected + '>' +
          g.letter + ' (' + g.point.toFixed(2) + ')</option>';
      }).join('');
      return opts;
    }

    function createSubjectRow(course) {
      const tr = document.createElement('tr');
      const credits = Number(course.credits) || 0;
      const tag = formatCourseTag(course.type);
      const tagClass = tag.isNonMajor ? ' is-nonmajor' : '';
      const tagHtml = tag.label ? '<span class="tn-nu-course-submeta' + tagClass + '">' + escapeHtml(tag.label) + '</span>' : '';

      tr.innerHTML =
        '<td class="tn-nu-col-code">' + escapeHtml(course.code || '—') + '</td>' +
        '<td><div class="tn-nu-course-title-text">' + escapeHtml(course.title || '') + tagHtml + '</div></td>' +
        '<td class="tn-nu-col-credits">' +
          '<span class="tn-nu-sub-credit-text">' + escapeHtml(credits) + '</span>' +
          '<input type="hidden" class="tn-nu-sub-credit" value="' + escapeHtml(credits) + '">' +
        '</td>' +
        '<td class="tn-nu-col-grade">' +
          '<select class="form-select tn-nu-grade-select tn-nu-sub-grade" aria-label="Grade for ' + escapeHtml(course.title || course.code || 'course') + '">' +
            buildGradeOptions('') +
          '</select>' +
        '</td>' +
        '<td class="tn-nu-col-points tn-nu-sub-gp">—</td>';

      tr.querySelector('.tn-nu-sub-grade').addEventListener('change', calculateActive);

      subjectBody.appendChild(tr);
    }

    function createYearRow(data) {
      const tr = document.createElement('tr');
      const d = data || { label: 'Year ' + (yearBody.children.length + 1), credits: 28, gpa: '' };
      tr.innerHTML =
        '<td><input type="text" class="form-control form-control-sm tn-nu-yr-label" value="' + escapeHtml(d.label) + '" aria-label="Year or Semester Name"></td>' +
        '<td style="width: 130px;"><input type="number" class="form-control form-control-sm tn-nu-yr-credit" min="0.5" max="100" step="0.5" value="' + escapeHtml(d.credits) + '" aria-label="Year Credits"></td>' +
        '<td style="width: 150px;"><input type="number" class="form-control form-control-sm tn-nu-yr-gpa" min="0" max="4" step="0.01" placeholder="e.g. 3.45" value="' + escapeHtml(d.gpa) + '" aria-label="Year GPA"></td>' +
        '<td class="text-center small fw-semibold tn-nu-yr-points" style="width: 110px;">—</td>' +
        '<td class="text-end" style="width: 48px;"><button type="button" class="btn btn-sm btn-outline-danger tn-nu-remove-year" title="Remove row" aria-label="Remove row"><i class="bi bi-trash3" aria-hidden="true"></i></button></td>';

      tr.querySelectorAll('input').forEach(function (el) {
        el.addEventListener('input', calculateActive);
        el.addEventListener('change', calculateActive);
      });
      tr.querySelector('.tn-nu-remove-year').addEventListener('click', function () {
        if (yearBody.children.length > 1) {
          tr.remove();
          calculateActive();
        } else {
          showToast('Keep at least one year/semester row.', 'warning');
        }
      });

      yearBody.appendChild(tr);
    }

    function hideNonMajorCard() {
      activeNonMajor = null;
      selectedNonMajors = [];
      if (!nonMajorCard) return;
      nonMajorCard.classList.add('d-none');
      nonMajorCard.classList.remove('is-complete');
      if (nonMajorOptionsWrap) nonMajorOptionsWrap.innerHTML = '';
    }

    function updateNonMajorCardUI() {
      if (!nonMajorCard || !activeNonMajor) return;
      const pick = activeNonMajor.pick;
      const chosen = selectedNonMajors.length;
      const remaining = Math.max(0, pick - chosen);
      const isComplete = remaining === 0;

      nonMajorCard.classList.toggle('is-complete', isComplete);
      if (nonMajorTitle) nonMajorTitle.textContent = 'আপনার নন-মেজর সাবজেক্ট বাছাই করুন';
      if (nonMajorBadge) nonMajorBadge.textContent = toBnNum(chosen) + '/' + toBnNum(pick);
      if (nonMajorDesc) {
        nonMajorDesc.textContent = 'যে ' + toBnNum(pick) + 'টি বিষয় আপনার নন-মেজর, শুধু সেগুলো ট্যাপ করুন। বাকিটা CGPA-তে হিসাব করা হবে না।';
      }
      if (nonMajorHint) {
        nonMajorHint.textContent = isComplete
          ? 'নন-মেজর সাবজেক্ট নির্বাচন সম্পন্ন হয়েছে! নিচের সাবজেক্ট লিস্ট আপডেট হয়েছে।'
          : 'আর ' + toBnNum(remaining) + 'টি নন-মেজর সাবজেক্ট বাছাই করলেই নিচের সাবজেক্ট লিস্ট ঠিক হবে।';
      }
      if (nonMajorOptionsWrap) {
        nonMajorOptionsWrap.querySelectorAll('.tn-nu-nonmajor-btn').forEach(function (btn) {
          const isSel = selectedNonMajors.indexOf(btn.getAttribute('data-nm-name')) !== -1;
          btn.classList.toggle('is-selected', isSel);
          btn.setAttribute('aria-pressed', String(isSel));
        });
      }
    }

    function renderNonMajorCard(nonMajorDef) {
      if (!nonMajorCard || !nonMajorOptionsWrap || !nonMajorDef || !nonMajorDef.groups) {
        hideNonMajorCard();
        return;
      }
      const groupNames = Object.keys(nonMajorDef.groups);
      if (groupNames.length === 0) {
        hideNonMajorCard();
        return;
      }

      activeNonMajor = {
        pick: Math.min(Number(nonMajorDef.pick) || groupNames.length, groupNames.length),
        groups: nonMajorDef.groups
      };
      selectedNonMajors = [];
      nonMajorOptionsWrap.innerHTML = '';

      groupNames.forEach(function (groupName) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tn-nu-nonmajor-btn';
        btn.setAttribute('data-nm-name', groupName);
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = groupName;
        btn.addEventListener('click', function () {
          const idx = selectedNonMajors.indexOf(groupName);
          if (idx !== -1) {
            selectedNonMajors.splice(idx, 1);
          } else if (selectedNonMajors.length >= activeNonMajor.pick) {
            showToast('আপনি সর্বোচ্চ ' + toBnNum(activeNonMajor.pick) + 'টি নন-মেজর সাবজেক্ট নির্বাচন করতে পারবেন। আগে একটি বাদ দিন।', 'warning');
            return;
          } else {
            selectedNonMajors.push(groupName);
          }
          updateNonMajorCardUI();
          renderCurrentYearCourses();
        });
        nonMajorOptionsWrap.appendChild(btn);
      });

      updateNonMajorCardUI();
      nonMajorCard.classList.remove('d-none');
    }

    function renderCurrentYearCourses() {
      if (!currentYearData || !subjectBody) return;

      // Preserve any already-selected grades by course code when toggling non-major groups
      const savedGrades = {};
      subjectBody.querySelectorAll('tr').forEach(function (tr) {
        const codeCell = tr.querySelector('.tn-nu-col-code');
        const gSel = tr.querySelector('.tn-nu-sub-grade');
        if (codeCell && gSel && gSel.value !== '') {
          savedGrades[codeCell.textContent.trim()] = gSel.value;
        }
      });

      subjectBody.innerHTML = '';
      if (coursesHeading) {
        coursesHeading.textContent = currentYearData.heading || ((currentYearData.label || 'COURSES').toUpperCase());
      }

      const list = Array.isArray(currentYearData.courses) ? currentYearData.courses.slice() : [];
      if (activeNonMajor && selectedNonMajors.length > 0) {
        selectedNonMajors.forEach(function (gName) {
          const groupCourses = activeNonMajor.groups[gName] || [];
          groupCourses.forEach(function (gc) {
            list.push({
              code: gc.code || '',
              title: gc.title || '',
              credits: gc.credits,
              type: 'non_major'
            });
          });
        });
      }

      list.forEach(function (c) {
        createSubjectRow(c);
        const lastRow = subjectBody.lastElementChild;
        if (lastRow && c.code && savedGrades[String(c.code)]) {
          const gSel = lastRow.querySelector('.tn-nu-sub-grade');
          if (gSel) gSel.value = savedGrades[String(c.code)];
        }
      });

      calculateActive();
    }

    function hideCalculatorBody() {
      currentYearData = null;
      if (calcBody) calcBody.classList.add('d-none');
      if (subjectBody) subjectBody.innerHTML = '';
      hideNonMajorCard();
      updateSelectorInfo('');
    }

    function showViewPane(mode) {
      activeTab = mode;
      if (calcBody) calcBody.classList.remove('d-none');
      if (paneSubject) paneSubject.classList.toggle('d-none', mode !== 'subject');
      if (paneYearly) paneYearly.classList.toggle('d-none', mode !== 'yearly');
      calculateActive();
    }

    function loadDepartmentAllYears(deptObj) {
      yearBody.innerHTML = '';
      const yearKeys = Object.keys(deptObj.years || {}).sort(function (a, b) { return Number(a) - Number(b); });
      yearKeys.forEach(function (yk) {
        const yObj = deptObj.years[yk];
        const fixedCredits = (yObj.courses || []).reduce(function (sum, c) { return sum + (Number(c.credits) || 0); }, 0);
        createYearRow({
          label: yObj.label || ('Year ' + yk),
          credits: fixedCredits || 28,
          gpa: ''
        });
      });
    }

    function bindSelectorBar() {
      if (!programSelect || !syllabusSelect || !departmentSelect || !yearSelect) return;

      // Populate Programs directly from JSON
      const progItems = Object.keys(NU_DATA).map(function (key) {
        return { value: key, label: NU_DATA[key].label || key };
      });
      populateSelect(programSelect, 'Select Program', progItems, progItems.length === 0);

      programSelect.addEventListener('change', function () {
        const prog = NU_DATA[programSelect.value];
        const sylItems = (prog && prog.syllabuses)
          ? Object.keys(prog.syllabuses).map(function (sk) {
              return { value: sk, label: prog.syllabuses[sk].label || sk };
            })
          : [];
        populateSelect(syllabusSelect, 'Select Syllabus', sylItems, sylItems.length === 0);
        populateSelect(departmentSelect, 'Select Department', [], true);
        populateSelect(yearSelect, 'Select Year', [], true);
        hideCalculatorBody();
      });

      syllabusSelect.addEventListener('change', function () {
        const prog = NU_DATA[programSelect.value];
        const syl = (prog && prog.syllabuses) ? prog.syllabuses[syllabusSelect.value] : null;
        const deptItems = (syl && syl.departments)
          ? Object.keys(syl.departments).sort().map(function (dk) {
              return { value: dk, label: dk };
            })
          : [];
        populateSelect(departmentSelect, 'Select Department', deptItems, deptItems.length === 0);
        populateSelect(yearSelect, 'Select Year', [], true);
        hideCalculatorBody();
      });

      departmentSelect.addEventListener('change', function () {
        const deptObj = getSelectedDepartmentObj();
        const yearKeys = (deptObj && deptObj.years)
          ? Object.keys(deptObj.years).sort(function (a, b) { return Number(a) - Number(b); })
          : [];
        const yearItems = yearKeys.map(function (yk) {
          return { value: yk, label: deptObj.years[yk].label || ('Year ' + yk) };
        });
        if (yearKeys.length > 1) {
          yearItems.push({ value: 'all', label: 'All Years (Final CGPA)' });
        }
        populateSelect(yearSelect, 'Select Year', yearItems, yearItems.length === 0);
        hideCalculatorBody();
      });

      yearSelect.addEventListener('change', function () {
        const deptObj = getSelectedDepartmentObj();
        const yrVal = yearSelect.value;
        if (!deptObj || !yrVal) {
          hideCalculatorBody();
          return;
        }

        if (yrVal === 'all') {
          hideNonMajorCard();
          loadDepartmentAllYears(deptObj);
          showViewPane('yearly');
          updateSelectorInfo('Loaded ' + getSelectionLabel() + '. Enter each year\'s GPA below.');
        } else {
          const yObj = deptObj.years ? deptObj.years[yrVal] : null;
          if (!yObj) {
            hideCalculatorBody();
            return;
          }
          currentYearData = yObj;
          renderNonMajorCard(yObj.non_major || null);
          renderCurrentYearCourses();
          showViewPane('subject');
          updateSelectorInfo('Loaded ' + getSelectionLabel() + '.');
        }
      });
    }

    function updateSummaryUI(result) {
      lastResult = result || null;
      if (!result || result.totalCredits <= 0) {
        outCgpa.textContent = '0.00';
        outLetter.textContent = '—';
        outCredits.textContent = '0';
        outPoints.textContent = '0.00';
        outClassBadge.textContent = 'Select grades to calculate';
        outClassBadge.className = 'badge bg-secondary-subtle text-secondary border border-secondary-subtle';
        outClassDetail.textContent = 'Pick your course grades above to see your GPA, letter grade, and class equivalent.';
        outMarksRange.textContent = '—';
        if (outFailedNote) outFailedNote.classList.add('d-none');
        lastSummaryText = '';
        return;
      }

      const cgpaFixed = result.cgpa.toFixed(2);
      const gradeInfo = gradeFromCgpa(result.cgpa);
      const classInfo = getClassInfo(result.cgpa, result.hasFailed);

      outCgpa.textContent = cgpaFixed;
      outLetter.textContent = result.hasFailed ? 'F' : gradeInfo.letter;
      outCredits.textContent = Number.isInteger(result.totalCredits)
        ? String(result.totalCredits)
        : result.totalCredits.toFixed(1);
      outPoints.textContent = result.totalPoints.toFixed(2);

      outClassBadge.textContent = classInfo.label;
      outClassBadge.className = 'badge ' + classInfo.badgeClass;
      outClassDetail.textContent = classInfo.detail;
      outMarksRange.textContent = result.hasFailed ? 'Below 40% in failed course(s)' : gradeInfo.range;

      if (outFailedNote) {
        if (result.failedCount > 0) {
          outFailedNote.textContent = result.failedCount + ' course(s) marked F (0.00). Under National University rules, you must clear F-grade courses via improvement exams to complete your degree.';
          outFailedNote.classList.remove('d-none');
        } else {
          outFailedNote.classList.add('d-none');
        }
      }

      const selectionLine = getSelectionLabel();
      const nonMajorLine = selectedNonMajors.length > 0 ? ('Non-Major: ' + selectedNonMajors.join(', ')) : '';
      lastSummaryText = [
        'NU CGPA Calculator Result (ToolZebra)',
        '--------------------------------------',
        selectionLine ? 'Program: ' + selectionLine : '',
        nonMajorLine,
        'CGPA: ' + cgpaFixed + ' / 4.00',
        'Letter Grade: ' + (result.hasFailed ? 'F' : gradeInfo.letter),
        'Class Equivalent: ' + classInfo.label,
        'Equivalent Marks Range: ' + (result.hasFailed ? 'Incomplete' : gradeInfo.range),
        'Total Credits: ' + outCredits.textContent,
        'Total Weighted Points: ' + result.totalPoints.toFixed(2)
      ].filter(Boolean).join('\n');
    }

    function calculateSubjectWise() {
      const rows = subjectBody.querySelectorAll('tr');
      let totalCredits = 0;
      let totalPoints = 0;
      let failedCount = 0;
      let activeCount = 0;
      let gradedCount = 0;

      rows.forEach(function (tr) {
        const creditVal = parseFloat(tr.querySelector('.tn-nu-sub-credit').value);
        const gradeSel = tr.querySelector('.tn-nu-sub-grade');
        const gpCell = tr.querySelector('.tn-nu-sub-gp');

        if (Number.isFinite(creditVal) && creditVal > 0) activeCount++;

        const rawGrade = gradeSel ? gradeSel.value : '';
        const point = rawGrade !== '' ? parseFloat(rawGrade) : null;

        if (Number.isFinite(creditVal) && creditVal > 0 && point !== null && Number.isFinite(point)) {
          const wp = creditVal * point;
          totalCredits += creditVal;
          totalPoints += wp;
          gradedCount++;
          if (point === 0) failedCount++;
          gpCell.textContent = wp.toFixed(2);
          gpCell.className = 'tn-nu-col-points tn-nu-sub-gp' + (point === 0 ? ' text-danger' : '');
        } else {
          gpCell.textContent = '—';
          gpCell.className = 'tn-nu-col-points tn-nu-sub-gp text-muted';
        }
      });

      if (coursesMeta) {
        const creditDisplay = Number.isInteger(totalCredits) ? String(totalCredits) : totalCredits.toFixed(1);
        coursesMeta.textContent = gradedCount + ' of ' + activeCount + ' active graded · ' + creditDisplay + ' credits counted';
      }

      if (prevCheck && prevCheck.checked) {
        const pCgpa = parseFloat(prevCgpaInput.value);
        const pCred = parseFloat(prevCreditsInput.value);
        if (Number.isFinite(pCgpa) && pCgpa >= 0 && pCgpa <= 4 && Number.isFinite(pCred) && pCred > 0) {
          totalCredits += pCred;
          totalPoints += pCgpa * pCred;
        }
      }

      updateSummaryUI({
        totalCredits: totalCredits,
        totalPoints: totalPoints,
        cgpa: totalCredits > 0 ? totalPoints / totalCredits : 0,
        hasFailed: failedCount > 0,
        failedCount: failedCount
      });
    }

    function calculateYearWise() {
      const rows = yearBody.querySelectorAll('tr');
      let totalCredits = 0;
      let totalPoints = 0;
      let failedCount = 0;

      rows.forEach(function (tr) {
        const creditVal = parseFloat(tr.querySelector('.tn-nu-yr-credit').value);
        const rawGpa = tr.querySelector('.tn-nu-yr-gpa').value.trim();
        const gpaVal = parseFloat(rawGpa);
        const ptCell = tr.querySelector('.tn-nu-yr-points');

        if (rawGpa !== '' && Number.isFinite(creditVal) && creditVal > 0 && Number.isFinite(gpaVal) && gpaVal >= 0 && gpaVal <= 4) {
          const wp = creditVal * gpaVal;
          totalCredits += creditVal;
          totalPoints += wp;
          if (gpaVal === 0) failedCount++;
          ptCell.textContent = wp.toFixed(2);
          ptCell.className = 'text-center small fw-semibold tn-nu-yr-points' + (gpaVal === 0 ? ' text-danger' : '');
        } else {
          ptCell.textContent = '—';
          ptCell.className = 'text-center small fw-semibold tn-nu-yr-points text-muted';
        }
      });

      updateSummaryUI({
        totalCredits: totalCredits,
        totalPoints: totalPoints,
        cgpa: totalCredits > 0 ? totalPoints / totalCredits : 0,
        hasFailed: failedCount > 0,
        failedCount: failedCount
      });
    }

    function calculateActive() {
      if (activeTab === 'yearly') {
        calculateYearWise();
      } else {
        calculateSubjectWise();
      }
      if (summaryWrap) summaryWrap.classList.remove('d-none');
    }

    // Bind controls
    if (prevCheck) {
      prevCheck.addEventListener('change', function () {
        prevFields.classList.toggle('d-none', !prevCheck.checked);
        calculateActive();
      });
    }
    [prevCgpaInput, prevCreditsInput].forEach(function (el) {
      if (el) {
        el.addEventListener('input', calculateActive);
        el.addEventListener('change', calculateActive);
      }
    });

    if (addYearBtn) {
      addYearBtn.addEventListener('click', function () {
        createYearRow();
        calculateActive();
      });
    }
    presetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.getAttribute('data-nu-preset');
        const map = {
          honours: [
            { label: '1st Year (Honours)', credits: 28, gpa: '' },
            { label: '2nd Year (Honours)', credits: 28, gpa: '' },
            { label: '3rd Year (Honours)', credits: 32, gpa: '' },
            { label: '4th Year (Honours)', credits: 40, gpa: '' }
          ],
          degree: [
            { label: '1st Year (Degree Pass)', credits: 24, gpa: '' },
            { label: '2nd Year (Degree Pass)', credits: 24, gpa: '' },
            { label: '3rd Year (Degree Pass)', credits: 24, gpa: '' }
          ],
          masters: [
            { label: '1st Semester / Part-1', credits: 16, gpa: '' },
            { label: '2nd Semester / Part-2', credits: 16, gpa: '' }
          ]
        };
        yearBody.innerHTML = '';
        (map[key] || map.honours).forEach(createYearRow);
        presetBtns.forEach(function (b) {
          b.className = 'btn btn-sm ' + (b === btn ? 'tn-btn--primary' : 'tn-btn--outline');
        });
        calculateActive();
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastSummaryText) {
          showToast('Select grades or enter GPA first before copying.', 'warning');
          return;
        }
        copyText(lastSummaryText, copyBtn);
      });
    }

    function letterFromPoint(point) {
      const p = Number(point);
      if (!Number.isFinite(p)) return '—';
      for (let i = 0; i < NU_GRADES.length; i++) {
        if (Math.abs(NU_GRADES[i].point - p) < 0.005) return NU_GRADES[i].letter;
      }
      return gradeFromCgpa(p).letter;
    }

    function formatArchiveDate(d) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const day = String(d.getDate()).padStart(2, '0');
      return day + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
    }

    function formatCreditNum(n) {
      const val = Number(n);
      if (!Number.isFinite(val)) return '0';
      return Number.isInteger(val) ? String(val) : val.toFixed(1);
    }

    function getSelectText(sel) {
      if (!sel || !sel.value || sel.selectedIndex < 0) return '';
      return String(sel.options[sel.selectedIndex].text || '').trim();
    }

    function getCleanCourseTitle(tr) {
      const wrap = tr.querySelector('.tn-nu-course-title-text');
      if (!wrap) return '';
      const clone = wrap.cloneNode(true);
      const tagEl = clone.querySelector('.tn-nu-course-submeta');
      let tagText = '';
      if (tagEl) {
        tagText = String(tagEl.textContent || '').trim();
        tagEl.remove();
      }
      const baseTitle = String(clone.textContent || '').trim();
      return tagText === 'Non-Major' ? (baseTitle + ' (Non-Major)') : baseTitle;
    }

    function buildArchiveSheetHtml() {
      const programText = getSelectText(programSelect) || 'Honours';
      const syllabusText = getSelectText(syllabusSelect) || '—';
      const deptText = getSelectText(departmentSelect) || '—';
      const yearText = getSelectText(yearSelect) || (activeTab === 'yearly' ? 'All Years (Final CGPA)' : '—');
      const shortYearText = yearSelect && yearSelect.value === 'all' ? 'All Years (Final)' : yearText;

      const hasResult = Boolean(lastResult && lastResult.totalCredits > 0);
      const cgpaStr = hasResult ? lastResult.cgpa.toFixed(2) : '-.--';
      const gradeInfo = hasResult ? gradeFromCgpa(lastResult.cgpa) : null;
      const letterStr = hasResult ? (lastResult.hasFailed ? 'F' : gradeInfo.letter) : '—';
      const classInfo = hasResult ? getClassInfo(lastResult.cgpa, lastResult.hasFailed) : null;
      const classLabel = classInfo ? classInfo.label : 'Pending Grades';
      const marksBand = hasResult
        ? (lastResult.hasFailed ? 'Below 40% in failed course(s)' : gradeInfo.range)
        : '—';
      const totalCreditsStr = hasResult ? formatCreditNum(lastResult.totalCredits) : '0';
      const totalPointsStr = hasResult ? lastResult.totalPoints.toFixed(2) : '0.00';

      const digitBoxesHtml = cgpaStr.split('').map(function (ch) {
        if (ch === '.') {
          return '<span class="tn-nua-digit-box tn-nua-digit-box--dot">.</span>';
        }
        return '<span class="tn-nua-digit-box">' + escapeHtml(ch) + '</span>';
      }).join('');

      const crestSvg =
        '<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<circle cx="40" cy="40" r="37" fill="#eff6ff" stroke="#1d6fb8" stroke-width="3"/>' +
          '<circle cx="40" cy="40" r="30.5" fill="#ffffff" stroke="#1c3a63" stroke-width="1.2" stroke-dasharray="3 2"/>' +
          '<path d="M40 16L62 27L40 38L18 27L40 16Z" fill="#1c3a63"/>' +
          '<path d="M25 31.5V43C25 46.8 31.7 50 40 50C48.3 50 55 46.8 55 43V31.5L40 39L25 31.5Z" fill="#1d6fb8"/>' +
          '<path d="M58 29V45" stroke="#d97706" stroke-width="2.5" stroke-linecap="round"/>' +
          '<circle cx="58" cy="46.5" r="2.6" fill="#d97706"/>' +
          '<path d="M26 55.5C30.5 53 35.5 53 40 56C44.5 53 49.5 53 54 55.5V62C49.5 59.5 44.5 59.5 40 62.5C35.5 59.5 30.5 59.5 26 62V55.5Z" fill="#e0f2fe" stroke="#1c3a63" stroke-width="1.3" stroke-linejoin="round"/>' +
        '</svg>';

      const gridIconSvg =
        '<svg viewBox="0 0 16 16" fill="#1d6fb8" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M1 2.5A1.5 1.5 0 0 1 2.5 1h11A1.5 1.5 0 0 1 15 2.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 13.5v-11zM2.5 2a.5.5 0 0 0-.5.5V5h4V2H2.5zM7 2v3h7V2.5a.5.5 0 0 0-.5-.5H7zm7 4H7v4h7V6zm0 5H7v3h6.5a.5.5 0 0 0 .5-.5V11zM6 14v-3H2v2.5a.5.5 0 0 0 .5.5H6zm-4-4h4V6H2v4z"/>' +
        '</svg>';

      const clockIconSvg =
        '<svg viewBox="0 0 16 16" fill="#64748b" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M8 3.5a.5.5 0 0 0-1 0V9a.5.5 0 0 0 .252.434l3.5 2a.5.5 0 0 0 .496-.868L8 8.71V3.5z"/>' +
          '<path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16zm7-8A7 7 0 1 1 1 8a7 7 0 0 1 14 0z"/>' +
        '</svg>';

      const shieldIconSvg =
        '<svg viewBox="0 0 16 16" fill="#16a34a" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M5.338 1.59a61.44 61.44 0 0 0-2.837.856.481.481 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.725 10.725 0 0 0 2.287 2.233c.346.244.652.42.893.533.12.057.218.095.293.118a.55.55 0 0 0 .101.025.615.615 0 0 0 .1-.025c.076-.023.174-.061.294-.118.24-.113.547-.29.893-.533a10.726 10.726 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524zM5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.775 11.775 0 0 1-2.517 2.453 7.159 7.159 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7.158 7.158 0 0 1-1.048-.625 11.777 11.777 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 62.456 62.456 0 0 1 5.072.56z"/>' +
          '<path d="M10.854 5.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 7.793l2.646-2.647a.5.5 0 0 1 .708 0z"/>' +
        '</svg>';

      let tableHtml = '';
      let sectionHeading = '';
      let rowCount = 0;
      let gradedCount = 0;
      let activeCount = 0;

      if (activeTab === 'yearly') {
        sectionHeading = programText + ' — Year-wise CGPA Result';
        const rows = yearBody ? yearBody.querySelectorAll('tr') : [];
        const bodyRows = [];
        rows.forEach(function (tr) {
          const label = String((tr.querySelector('.tn-nu-yr-label') || {}).value || '').trim();
          const creditsRaw = parseFloat((tr.querySelector('.tn-nu-yr-credit') || {}).value);
          const gpaRawStr = String((tr.querySelector('.tn-nu-yr-gpa') || {}).value || '').trim();
          const gpaVal = parseFloat(gpaRawStr);
          const valid = gpaRawStr !== '' && Number.isFinite(creditsRaw) && creditsRaw > 0 && Number.isFinite(gpaVal) && gpaVal >= 0 && gpaVal <= 4;
          const crText = Number.isFinite(creditsRaw) ? formatCreditNum(creditsRaw) : '—';
          const gpaText = valid ? gpaVal.toFixed(2) : '—';
          const ptsText = valid ? (creditsRaw * gpaVal).toFixed(2) : '—';
          const failCls = valid && gpaVal === 0 ? ' tn-nua-grade-fail' : '';
          activeCount++;
          if (valid) gradedCount++;
          bodyRows.push(
            '<tr>' +
              '<td class="tn-nua-col-year">' + escapeHtml(label || 'Year') + '</td>' +
              '<td class="tn-nua-col-yr-num">' + escapeHtml(crText) + '</td>' +
              '<td class="tn-nua-col-yr-num' + failCls + '">' + escapeHtml(gpaText) + '</td>' +
              '<td class="tn-nua-col-yr-num">' + escapeHtml(ptsText) + '</td>' +
            '</tr>'
          );
        });
        rowCount = bodyRows.length;
        tableHtml =
          '<table class="tn-nua-table">' +
            '<thead>' +
              '<tr>' +
                '<th style="width:46%;">Academic Year / Semester</th>' +
                '<th style="width:18%;">Total Credits</th>' +
                '<th style="width:18%;">GPA (4.00)</th>' +
                '<th style="width:18%;">Weighted Points</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              bodyRows.join('') +
              '<tr class="tn-nua-summary-row">' +
                '<td colspan="4">' +
                  'Final CGPA: ' + escapeHtml(hasResult ? cgpaStr : '—') +
                  (hasResult ? '<span class="tn-nua-summary-extra">(Total Credits: ' + escapeHtml(totalCreditsStr) + ' &bull; Weighted Points: ' + escapeHtml(totalPointsStr) + ' &bull; Grade: ' + escapeHtml(letterStr) + ')</span>' : '') +
                '</td>' +
              '</tr>' +
            '</tbody>' +
          '</table>';
      } else {
        sectionHeading = programText + ' ' + shortYearText + ' Course wise Result';
        const rows = subjectBody ? subjectBody.querySelectorAll('tr') : [];
        const bodyRows = [];
        rows.forEach(function (tr) {
          const code = String((tr.querySelector('.tn-nu-col-code') || {}).textContent || '').trim();
          const title = getCleanCourseTitle(tr);
          const creditVal = parseFloat((tr.querySelector('.tn-nu-sub-credit') || {}).value);
          const rawGrade = String((tr.querySelector('.tn-nu-sub-grade') || {}).value || '');
          const point = rawGrade !== '' ? parseFloat(rawGrade) : null;
          const valid = Number.isFinite(creditVal) && creditVal > 0 && point !== null && Number.isFinite(point);
          const letter = valid ? letterFromPoint(point) : '—';
          const wp = valid ? (creditVal * point).toFixed(2) : '—';
          const failCls = valid && point === 0 ? ' tn-nua-grade-fail' : '';
          if (Number.isFinite(creditVal) && creditVal > 0) activeCount++;
          if (valid) gradedCount++;
          bodyRows.push(
            '<tr>' +
              '<td class="tn-nua-col-code">' + escapeHtml(code || '—') + '</td>' +
              '<td class="tn-nua-col-title">' + escapeHtml(title || '') + '</td>' +
              '<td class="tn-nua-col-credit">' + escapeHtml(Number.isFinite(creditVal) ? formatCreditNum(creditVal) : '—') + '</td>' +
              '<td class="tn-nua-col-grade' + failCls + '">' + escapeHtml(letter) + '</td>' +
              '<td class="tn-nua-col-points">' + escapeHtml(wp) + '</td>' +
            '</tr>'
          );
        });
        rowCount = bodyRows.length;

        let prevRowHtml = '';
        let summaryLabel = 'Year GPA';
        if (prevCheck && prevCheck.checked) {
          const pCgpa = parseFloat(prevCgpaInput ? prevCgpaInput.value : '');
          const pCred = parseFloat(prevCreditsInput ? prevCreditsInput.value : '');
          if (Number.isFinite(pCgpa) && pCgpa >= 0 && pCgpa <= 4 && Number.isFinite(pCred) && pCred > 0) {
            summaryLabel = 'Cumulative CGPA';
            prevRowHtml =
              '<tr class="tn-nua-prev-row">' +
                '<td colspan="2" style="text-align:right;">Previous Completed Academic Record</td>' +
                '<td style="text-align:center;">' + escapeHtml(formatCreditNum(pCred)) + '</td>' +
                '<td style="text-align:center;">' + escapeHtml(pCgpa.toFixed(2)) + '</td>' +
                '<td style="text-align:center;">' + escapeHtml((pCgpa * pCred).toFixed(2)) + '</td>' +
              '</tr>';
          }
        }

        tableHtml =
          '<table class="tn-nua-table">' +
            '<thead>' +
              '<tr>' +
                '<th style="width:15%;">Course Code</th>' +
                '<th style="width:53%;">Title of Course</th>' +
                '<th style="width:9%;">Credit</th>' +
                '<th style="width:12%;">Letter Grade</th>' +
                '<th style="width:11%;">Points</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              bodyRows.join('') +
              prevRowHtml +
              '<tr class="tn-nua-summary-row">' +
                '<td colspan="5">' +
                  escapeHtml(summaryLabel) + ': ' + escapeHtml(hasResult ? cgpaStr : '—') +
                  (hasResult ? '<span class="tn-nua-summary-extra">(Total Credits: ' + escapeHtml(totalCreditsStr) + ' &bull; Weighted Points: ' + escapeHtml(totalPointsStr) + ' &bull; Grade: ' + escapeHtml(letterStr) + ')</span>' : '') +
                '</td>' +
              '</tr>' +
            '</tbody>' +
          '</table>';
      }

      const nonMajorCardHtml = selectedNonMajors.length > 0
        ? '<div class="tn-nua-meta-card">' +
            '<div class="tn-nua-meta-label">Selected Non-Major Subjects</div>' +
            '<div class="tn-nua-meta-value">' + escapeHtml(selectedNonMajors.join(', ')) + '</div>' +
          '</div>'
        : '';

      const compactCls = rowCount >= 13 ? ' is-compact' : '';
      const generatedDate = formatArchiveDate(new Date());

      return (
        '<div class="tn-nua-sheet' + compactCls + '">' +
          '<div class="tn-nua-header">' +
            '<div class="tn-nua-crest">' + crestSvg + '</div>' +
            '<div class="tn-nua-header-text">' +
              '<h1 class="tn-nua-title">National University (NU) — CGPA Calculator</h1>' +
              '<p class="tn-nua-subtitle">' + escapeHtml(programText + ' ' + shortYearText + ' — Syllabus ' + syllabusText) + '</p>' +
              '<span class="tn-nua-badge-pill">Result Summary Sheet</span>' +
            '</div>' +
          '</div>' +

          '<div class="tn-nua-meta-grid">' +
            '<div class="tn-nua-meta-row tn-nua-meta-row--2">' +
              '<div class="tn-nua-meta-card">' +
                '<div class="tn-nua-meta-label">Program</div>' +
                '<div class="tn-nua-meta-value tn-nua-meta-value--lg">' + escapeHtml(programText) + '</div>' +
                '<div class="tn-nua-meta-sub">Courses Graded: ' + escapeHtml(gradedCount + ' of ' + activeCount) + '</div>' +
              '</div>' +
              '<div class="tn-nua-meta-card">' +
                '<div class="tn-nua-meta-label">' + (activeTab === 'yearly' ? 'Final CGPA (Out of 4.00)' : 'Calculated GPA / CGPA') + '</div>' +
                '<div class="tn-nua-digit-wrap">' +
                  digitBoxesHtml +
                  '<div class="tn-nua-digit-meta">Grade: <strong>' + escapeHtml(letterStr) + '</strong><br>Credits: ' + escapeHtml(totalCreditsStr) + '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="tn-nua-meta-card">' +
              '<div class="tn-nua-meta-label">Department / Subject</div>' +
              '<div class="tn-nua-meta-value">' + escapeHtml(deptText.toUpperCase()) + '</div>' +
            '</div>' +

            nonMajorCardHtml +

            '<div class="tn-nua-meta-row tn-nua-meta-row--3">' +
              '<div class="tn-nua-meta-card">' +
                '<div class="tn-nua-meta-label">Syllabus</div>' +
                '<div class="tn-nua-meta-value">' + escapeHtml(syllabusText) + '</div>' +
              '</div>' +
              '<div class="tn-nua-meta-card">' +
                '<div class="tn-nua-meta-label">Academic Year</div>' +
                '<div class="tn-nua-meta-value">' + escapeHtml(shortYearText) + '</div>' +
              '</div>' +
              '<div class="tn-nua-meta-card">' +
                '<div class="tn-nua-meta-label">Class / Division Equivalent</div>' +
                '<div class="tn-nua-meta-value">' + escapeHtml(classLabel) + '</div>' +
                '<div class="tn-nua-meta-sub">Marks Band: ' + escapeHtml(marksBand) + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="tn-nua-section-head">' + gridIconSvg + '<span>' + escapeHtml(sectionHeading) + '</span></div>' +

          tableHtml +

          '<div class="tn-nua-bottom">' +
            '<div class="tn-nua-note-box">' +
              '<div class="tn-nua-note-title">NU 4.00 Grading Scale Note</div>' +
              'A+ (4.00) &bull; A (3.75) &bull; A- (3.50) &bull; B+ (3.25) &bull; B (3.00) &bull; B- (2.75) &bull; C+ (2.50) &bull; C (2.25) &bull; D (2.00) &bull; F (0.00)<br>' +
              'This sheet is an unofficial student estimate calculated in your browser. Verify official results at results.nu.ac.bd.' +
            '</div>' +
            '<div class="tn-nua-sign-block">' +
              '<div class="tn-nua-sign-kicker">Unofficial Calculation</div>' +
              '<div class="tn-nua-sign-main">ToolZebra CGPA Calculator</div>' +
              '<div class="tn-nua-sign-sub">toolzebra.xyz</div>' +
            '</div>' +
          '</div>' +

          '<div class="tn-nua-footer">' +
            '<span class="tn-nua-footer-item">' + clockIconSvg + '<span>NU Scale: 4.00 Grading System (1st Class: 3.00&ndash;4.00)</span></span>' +
            '<span class="tn-nua-footer-item">' + shieldIconSvg + '<span>Generated on ' + escapeHtml(generatedDate) + ' by ToolZebra</span></span>' +
          '</div>' +
        '</div>'
      );
    }

    function mountArchivePrintRoot() {
      if (!calcBody || calcBody.classList.contains('d-none')) return false;
      let root = document.getElementById('tn-nu-archive-root');
      if (!root) {
        root = document.createElement('div');
        root.id = 'tn-nu-archive-root';
        document.body.appendChild(root);
      } else if (root.parentNode !== document.body) {
        document.body.appendChild(root);
      }
      root.innerHTML = buildArchiveSheetHtml();
      document.body.classList.add('tn-nu-printing');
      return true;
    }

    function cleanupArchivePrintRoot() {
      document.body.classList.remove('tn-nu-printing');
    }

    window.addEventListener('beforeprint', function () {
      mountArchivePrintRoot();
    });
    window.addEventListener('afterprint', function () {
      cleanupArchivePrintRoot();
    });

    if (printBtn) {
      printBtn.addEventListener('click', function () {
        if (!mountArchivePrintRoot()) {
          showToast('Select your Program, Syllabus, Department, and Year first.', 'warning');
          return;
        }
        window.print();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (activeTab === 'subject') {
          if (currentYearData) renderCurrentYearCourses();
          if (prevCheck) prevCheck.checked = false;
          if (prevFields) prevFields.classList.add('d-none');
          if (prevCgpaInput) prevCgpaInput.value = '';
          if (prevCreditsInput) prevCreditsInput.value = '';
        } else {
          const deptObj = getSelectedDepartmentObj();
          if (deptObj) loadDepartmentAllYears(deptObj);
        }
        calculateActive();
      });
    }

    // Start cleanly — nothing displays below selector until all 4 dropdowns are selected
    bindSelectorBar();
    hideCalculatorBody();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNuCgpaCalculator);
  } else {
    initNuCgpaCalculator();
  }
})();
