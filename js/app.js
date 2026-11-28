/* ==========================================================================
   Controlador Principal Compartido (mac.html y movil.html)
   Mantiene una sola fuente de verdad para datos, lógica y asistencia
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});

  const state = {
    view: 'mac', // 'mac' | 'movil'
    groupId: null,
    date: null,
    roster: null,
    globalAccountMap: null,
    session: null,
    history: [],
    scanMode: 'PRESENTE', // 'PRESENTE' | 'RETARDO'
    searchQuery: '',
    statusFilter: 'ALL', // 'ALL' | 'PENDIENTE' | 'PRESENTE' | 'RETARDO' | 'AUSENTE'
    lastHighlightedAccount: null,
    mobileTab: 'lista',
    pendingConfirmAction: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(message, type) {
    const container = $('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateUrlParams() {
    try {
      const url = new URL(global.location.href);
      url.searchParams.set('grupo', state.groupId);
      url.searchParams.set('fecha', state.date);
      global.history.replaceState({}, '', url.toString());
    } catch (_) {
      // Algunos navegadores restringen replaceState en file://
    }
  }

  function focusScannerInput() {
    const input = $('scannerInput');
    if (!input) return;
    if (state.view === 'movil' && state.mobileTab !== 'escaner') return;
    const dynamicModal = $('dynamicModal');
    const backupModal = $('backupModal');
    const confirmModal = $('confirmModal');
    if (
      (dynamicModal && !dynamicModal.classList.contains('hidden')) ||
      (backupModal && !backupModal.classList.contains('hidden')) ||
      (confirmModal && !confirmModal.classList.contains('hidden'))
    ) {
      return;
    }
    input.focus({ preventScroll: true });
    updateScannerFocusBadge(true);
  }

  function updateScannerFocusBadge(isFocused) {
    const pill = $('scannerFocusPill');
    if (!pill) return;
    if (isFocused) {
      pill.classList.add('active');
      pill.innerHTML = '<span class="dot"></span> Lector activo';
    } else {
      pill.classList.remove('active');
      pill.innerHTML = '<span class="dot"></span> Activar lector (F2)';
    }
  }

  function renderScanFeedback(result) {
    const box = $('scanFeedback');
    if (!box) return;
    if (!result) {
      box.className = 'scan-feedback';
      box.innerHTML = '<div class="scan-feedback-title">Listo para escanear</div><div class="scan-feedback-meta">Acerque la credencial al lector</div>';
      return;
    }
    const cls = result.severity === 'success'
      ? 'status-success'
      : result.severity === 'warning'
        ? 'status-warning'
        : 'status-error';
    box.className = `scan-feedback ${cls}`;
    let extraBtn = '';
    if (result.code === 'WRONG_GROUP' && result.student) {
      const targetUrl = ENP4.Device.buildTargetUrl(result.student.group, {
        fecha: state.date,
        mode: state.view
      });
      extraBtn = `<div style="margin-top:8px"><a class="btn" style="text-decoration:none;padding:4px 10px;font-size:12px" href="${targetUrl}">Ir al grupo ${result.student.group}</a></div>`;
    }
    box.innerHTML = `
      <div class="scan-feedback-title">${escapeHtml(result.title)}</div>
      <div class="scan-feedback-meta">${escapeHtml(result.meta)}</div>
      <div class="scan-feedback-result">${escapeHtml(result.resultText)}</div>
      ${extraBtn}
    `;
  }

  function renderStats() {
    const stats = ENP4.Attendance.computeStats(state.roster.students, state.session.records);
    const map = {
      statTotal: stats.total,
      statPresente: stats.presente,
      statRetardo: stats.retardo,
      statAusente: stats.ausente,
      statPendiente: stats.sinRegistrar
    };
    for (const [id, val] of Object.entries(map)) {
      const el = $(id);
      if (el) el.textContent = String(val);
    }
    const footerCount = $('tableFooterSummary');
    if (footerCount) {
      footerCount.textContent = `${stats.registered} de ${stats.total} registrados · ${stats.percentage.toFixed(1)}% de asistencia`;
    }
  }

  function getFilteredStudents() {
    const q = state.searchQuery.trim().toLowerCase();
    return (state.roster.students || []).filter((st) => {
      const rec = state.session.records[st.account];
      const status = rec ? rec.status : 'PENDIENTE';
      if (state.statusFilter !== 'ALL' && status !== state.statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.account.includes(q) ||
        String(st.nl) === q
      );
    });
  }

  function renderStudentsMac(filtered) {
    const tbody = $('studentsTableBody');
    if (!tbody) return;
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No hay estudiantes que coincidan con el filtro actual.</td></tr>';
      return;
    }

    const rows = filtered.map((st) => {
      const rec = state.session.records[st.account];
      const status = rec ? rec.status : null;
      const dotCls = status ? status.toLowerCase() : '';
      const hlCls = state.lastHighlightedAccount === st.account ? 'row-highlight' : '';
      return `
        <tr data-account="${st.account}" class="${hlCls}">
          <td class="col-nl">${st.nl}</td>
          <td class="col-name">
            <span class="student-status-dot ${dotCls}" title="${ENP4.Attendance.formatStatusLabel(status)}"></span>
            ${escapeHtml(st.name)}
          </td>
          <td class="col-account">${st.account}</td>
          <td class="col-actions">
            <div class="status-control" role="group" aria-label="Asistencia de ${escapeHtml(st.name)}">
              <button type="button" class="status-btn presente ${status === 'PRESENTE' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="PRESENTE">Presente</button>
              <button type="button" class="status-btn retardo ${status === 'RETARDO' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="RETARDO">Retardo</button>
              <button type="button" class="status-btn ausente ${status === 'AUSENTE' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="AUSENTE">Ausente</button>
            </div>
          </td>
        </tr>
      `;
    });
    tbody.innerHTML = rows.join('');
  }

  function renderStudentsMovil(filtered) {
    const list = $('movilStudentList');
    if (!list) return;
    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state">No hay estudiantes que coincidan con el filtro.</div>';
      return;
    }

    const cards = filtered.map((st) => {
      const rec = state.session.records[st.account];
      const status = rec ? rec.status : null;
      const statusCls = status ? status.toLowerCase() : '';
      const badgeLabel = status ? ENP4.Attendance.formatStatusLabel(status) : 'Pendiente';
      return `
        <article class="movil-student-item ${statusCls ? 'status-' + statusCls : ''}" data-account="${st.account}">
          <div class="movil-student-top">
            <div>
              <div class="movil-student-name">${escapeHtml(st.name)}</div>
              <div class="movil-student-sub">N.L. ${st.nl} · ${st.account}</div>
            </div>
            <span class="movil-status-badge ${statusCls}">${badgeLabel}</span>
          </div>
          <div class="movil-btn-group">
            <button type="button" class="movil-status-btn presente ${status === 'PRESENTE' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="PRESENTE">Presente</button>
            <button type="button" class="movil-status-btn retardo ${status === 'RETARDO' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="RETARDO">Retardo</button>
            <button type="button" class="movil-status-btn ausente ${status === 'AUSENTE' ? 'selected' : ''}" data-action="status" data-account="${st.account}" data-status="AUSENTE">Ausente</button>
          </div>
        </article>
      `;
    });
    list.innerHTML = cards.join('');
  }

  function renderStudentList() {
    const filtered = getFilteredStudents();
    if (state.view === 'movil') {
      renderStudentsMovil(filtered);
    } else {
      renderStudentsMac(filtered);
    }
  }

  async function refreshHistory() {
    state.history = await ENP4.DB.listGroupSessions(state.groupId);
    const container = $('historyList');
    if (!container) return;

    if (state.history.length === 0) {
      container.innerHTML = '<div class="history-empty">Aún no hay fechas guardadas para este grupo.</div>';
      return;
    }

    const itemCls = state.view === 'movil' ? 'movil-history-btn' : 'history-item';
    container.innerHTML = state.history.map((s) => {
      const st = ENP4.Attendance.computeStats(state.roster.students, s.records);
      const isCurrent = s.date === state.date;
      return `
        <button type="button" class="${itemCls} ${isCurrent ? 'active' : ''}" data-history-date="${s.date}">
          <span>${ENP4.Attendance.formatDateSpanish(s.date)}</span>
          <span class="history-counts">P:${st.presente} R:${st.retardo} A:${st.ausente}</span>
        </button>
      `;
    }).join('');
  }

  async function switchDate(newDate) {
    if (!newDate || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return;
    state.date = newDate;
    state.lastHighlightedAccount = null;
    const dateInput = $('datePicker');
    if (dateInput) dateInput.value = newDate;
    updateUrlParams();
    state.session = await ENP4.DB.getSession(state.groupId, state.date);
    renderStats();
    renderStudentList();
    renderScanFeedback(null);
    await refreshHistory();
    focusScannerInput();
  }

  let isProcessingScan = false;
  async function handleBarcodeSubmit(rawCode) {
    const code = String(rawCode || '').trim();
    if (!code || isProcessingScan) return;
    isProcessingScan = true;
    try {

    const result = await ENP4.Attendance.registerScan({
      rawCode: code,
      groupId: state.groupId,
      date: state.date,
      scanStatus: state.scanMode,
      roster: state.roster,
      globalAccountMap: state.globalAccountMap,
      session: state.session
    });

    state.session = result.session;
    if (result.ok && result.student) {
      state.lastHighlightedAccount = result.student.account;
      await refreshHistory();
    }
    renderScanFeedback(result);
    renderStats();
    renderStudentList();

    const input = $('scannerInput');
    if (input) {
      input.value = '';
      focusScannerInput();
    }
    } finally {
      isProcessingScan = false;
    }
  }

  async function handleManualClick(account, clickedStatus) {
    const current = state.session.records[account];
    const nextStatus = current && current.status === clickedStatus ? null : clickedStatus;
    state.session = await ENP4.Attendance.setManualStatus({
      groupId: state.groupId,
      date: state.date,
      account,
      status: nextStatus,
      session: state.session,
      method: 'manual'
    });
    state.lastHighlightedAccount = account;
    renderStats();
    renderStudentList();
    await refreshHistory();
  }

  /* ---- Lista Dinámica Aleatoria ---- */
  function openDynamicModal() {
    const dlState = ENP4.DynamicList.startOrResume(
      state.groupId,
      state.date,
      state.roster.students,
      state.session.records
    );
    const modal = $('dynamicModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    renderDynamicModal(dlState);
  }

  function closeDynamicModal(resetSession) {
    const modal = $('dynamicModal');
    if (modal) modal.classList.add('hidden');
    if (resetSession) {
      ENP4.DynamicList.finish(state.groupId, state.date);
    }
    focusScannerInput();
  }

  function renderDynamicModal(dlState) {
    const progress = ENP4.DynamicList.getProgress(state.roster.students, state.session.records);
    const progressText = $('dynamicProgressText');
    const progressPct = $('dynamicProgressPct');
    const progressFill = $('dynamicProgressFill');
    const pausedBanner = $('dynamicPausedBanner');
    const studentCard = $('dynamicStudentCard');
    const actionsRow = $('dynamicActionsRow');
    const pauseBtn = $('dynamicPauseBtn');
    const prevBtn = $('dynamicPrevBtn');

    if (progressText) {
      progressText.textContent = `${progress.completed} de ${progress.total} estudiantes`;
    }
    if (progressPct) {
      progressPct.textContent = `${progress.percent}%`;
    }
    if (progressFill) {
      progressFill.style.width = `${progress.percent}%`;
    }
    if (prevBtn) {
      prevBtn.disabled = !dlState || dlState.index <= 0;
    }

    const currentStudent = ENP4.DynamicList.getCurrentStudent(dlState, state.roster.byAccount);

    if (!currentStudent || dlState.finished) {
      if (pausedBanner) pausedBanner.classList.add('hidden');
      if (actionsRow) actionsRow.classList.add('hidden');
      if (pauseBtn) pauseBtn.disabled = true;
      if (studentCard) {
        studentCard.innerHTML = `
          <div class="dynamic-student-nl">Lista completada</div>
          <div class="dynamic-student-name">Todos los estudiantes han sido registrados</div>
          <div class="dynamic-student-account">${progress.completed} de ${progress.total} con estado asignado</div>
        `;
      }
      return;
    }

    if (pauseBtn) {
      pauseBtn.disabled = false;
      pauseBtn.textContent = dlState.paused ? 'Continuar' : 'Pausar';
    }

    if (dlState.paused) {
      if (pausedBanner) pausedBanner.classList.remove('hidden');
      if (actionsRow) actionsRow.classList.add('hidden');
    } else {
      if (pausedBanner) pausedBanner.classList.add('hidden');
      if (actionsRow) actionsRow.classList.remove('hidden');
    }

    const existing = state.session.records[currentStudent.account];
    const existingHint = existing
      ? ` · Estado actual: ${ENP4.Attendance.formatStatusLabel(existing.status)}`
      : '';

    if (studentCard) {
      studentCard.innerHTML = `
        <div class="dynamic-student-nl">N.L. ${currentStudent.nl} · Pendientes: ${progress.pending}</div>
        <div class="dynamic-student-name">${escapeHtml(currentStudent.name)}</div>
        <div class="dynamic-student-account">${currentStudent.account}${escapeHtml(existingHint)}</div>
      `;
    }
  }

  async function handleDynamicMark(status) {
    const dlState = ENP4.DynamicList.getState(state.groupId, state.date);
    if (!dlState || dlState.paused || dlState.finished) return;
    const student = ENP4.DynamicList.getCurrentStudent(dlState, state.roster.byAccount);
    if (!student) return;

    state.session = await ENP4.Attendance.setManualStatus({
      groupId: state.groupId,
      date: state.date,
      account: student.account,
      status,
      session: state.session,
      method: 'dynamic-list'
    });
    state.lastHighlightedAccount = student.account;
    ENP4.DynamicList.advance(dlState);
    renderStats();
    renderStudentList();
    renderDynamicModal(dlState);
    await refreshHistory();
  }

  /* ---- Confirmación antes de acciones destructivas ---- */
  function openConfirmModal(title, message, onConfirm) {
    const modal = $('confirmModal');
    if (!modal) return;
    $('confirmTitle').textContent = title;
    $('confirmMessage').textContent = message;
    state.pendingConfirmAction = onConfirm;
    modal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    const modal = $('confirmModal');
    if (modal) modal.classList.add('hidden');
    state.pendingConfirmAction = null;
  }

  /* ---- Descarga de PDF ---- */
  async function handleDownloadPdf() {
    const btn = $('downloadPdfBtn');
    if (btn) btn.disabled = true;
    try {
      const stats = ENP4.Attendance.computeStats(state.roster.students, state.session.records);
      const info = await ENP4.PDF.downloadReport({
        roster: state.roster,
        date: state.date,
        records: state.session.records,
        stats
      });
      showToast(`PDF descargado: ${info.filename}`, 'success');
    } catch (err) {
      showToast(`Error al generar PDF: ${err.message}`, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ---- Navegación móvil por pestañas ---- */
  function setMobileTab(tab) {
    state.mobileTab = tab;
    const panels = ['lista', 'escaner', 'historial'];
    for (const p of panels) {
      const el = $(`tabPanel-${p}`);
      if (el) el.classList.toggle('hidden', p !== tab);
    }
    document.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mobileTab === tab);
    });
    if (tab === 'escaner') {
      setTimeout(() => focusScannerInput(), 60);
    }
  }

  /* ---- Enlace de eventos ---- */
  function bindEvents() {
    // Selector de fecha
    const datePicker = $('datePicker');
    if (datePicker) {
      datePicker.addEventListener('change', (e) => switchDate(e.target.value));
    }

    // Campo de escáner (registra automáticamente al presionar Enter / NumpadEnter / Return móvil)
    const scannerInput = $('scannerInput');
    const scannerForm = $('scannerForm');
    if (scannerForm && scannerInput) {
      scannerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        handleBarcodeSubmit(scannerInput.value);
      });
    }
    if (scannerInput) {
      scannerInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === 'NumpadEnter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13) {
          e.preventDefault();
          handleBarcodeSubmit(scannerInput.value);
        }
      });
      scannerInput.addEventListener('focus', () => updateScannerFocusBadge(true));
      scannerInput.addEventListener('blur', () => updateScannerFocusBadge(false));
    }

    // Captura global para lector de códigos de barras: aunque el foco haya salido del campo,
    // al escanear dígitos y presionar Enter se registra automáticamente.
    let globalScanBuffer = '';
    let globalScanTimer = null;
    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName || '').toUpperCase();
      const isTypingElsewhere = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      const anyModalOpen = ['dynamicModal', 'backupModal', 'confirmModal'].some((id) => {
        const el = $(id);
        return el && !el.classList.contains('hidden');
      });
      if (isTypingElsewhere || anyModalOpen) {
        globalScanBuffer = '';
        return;
      }

      if (e.key === 'Enter' || e.key === 'NumpadEnter' || e.code === 'Enter' || e.keyCode === 13) {
        if (globalScanBuffer.length >= 9) {
          e.preventDefault();
          const captured = globalScanBuffer;
          globalScanBuffer = '';
          handleBarcodeSubmit(captured);
        } else {
          globalScanBuffer = '';
        }
        return;
      }

      if (/^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        globalScanBuffer += e.key;
        clearTimeout(globalScanTimer);
        globalScanTimer = setTimeout(() => {
          globalScanBuffer = '';
        }, 1200);
      }
    });

    const scannerFocusPill = $('scannerFocusPill');
    if (scannerFocusPill) {
      scannerFocusPill.addEventListener('click', () => focusScannerInput());
    }

    // Modo de escaneo (Presente / Retardo)
    document.querySelectorAll('[data-scan-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.scanMode = btn.dataset.scanMode;
        document.querySelectorAll('[data-scan-mode]').forEach((b) => {
          b.classList.toggle('active', b.dataset.scanMode === state.scanMode);
        });
        focusScannerInput();
      });
    });

    // Búsqueda y filtros
    const searchInput = $('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderStudentList();
      });
    }

    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.dataset.filter;
        document.querySelectorAll('[data-filter]').forEach((b) => {
          b.classList.toggle('active', b.dataset.filter === state.statusFilter);
        });
        renderStudentList();
      });
    });

    // Delegación de clics en lista de estudiantes (Mac y Móvil)
    const listRoot = state.view === 'movil' ? $('movilStudentList') : $('studentsTableBody');
    if (listRoot) {
      listRoot.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action="status"]');
        if (!btn) return;
        handleManualClick(btn.dataset.account, btn.dataset.status);
      });
    }

    // Delegación en historial
    const historyList = $('historyList');
    if (historyList) {
      historyList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-history-date]');
        if (!btn) return;
        switchDate(btn.dataset.historyDate);
        if (state.view === 'movil') setMobileTab('lista');
      });
    }

    // Botones superiores
    const dynamicBtn = $('dynamicListBtn');
    if (dynamicBtn) dynamicBtn.addEventListener('click', openDynamicModal);

    const pdfBtn = $('downloadPdfBtn');
    if (pdfBtn) pdfBtn.addEventListener('click', handleDownloadPdf);

    // Controles de Lista Dinámica
    document.querySelectorAll('[data-dynamic-status]').forEach((btn) => {
      btn.addEventListener('click', () => handleDynamicMark(btn.dataset.dynamicStatus));
    });

    const dynamicPauseBtn = $('dynamicPauseBtn');
    if (dynamicPauseBtn) {
      dynamicPauseBtn.addEventListener('click', () => {
        const dlState = ENP4.DynamicList.getState(state.groupId, state.date);
        if (!dlState) return;
        ENP4.DynamicList.togglePause(dlState);
        renderDynamicModal(dlState);
      });
    }

    const dynamicPrevBtn = $('dynamicPrevBtn');
    if (dynamicPrevBtn) {
      dynamicPrevBtn.addEventListener('click', () => {
        const dlState = ENP4.DynamicList.getState(state.groupId, state.date);
        if (!dlState) return;
        ENP4.DynamicList.goPrevious(dlState);
        renderDynamicModal(dlState);
      });
    }

    const dynamicFinishBtn = $('dynamicFinishBtn');
    if (dynamicFinishBtn) {
      dynamicFinishBtn.addEventListener('click', () => closeDynamicModal(true));
    }

    const dynamicCloseBtn = $('dynamicCloseBtn');
    if (dynamicCloseBtn) {
      dynamicCloseBtn.addEventListener('click', () => {
        const dlState = ENP4.DynamicList.getState(state.groupId, state.date);
        if (dlState && !dlState.finished) dlState.paused = true;
        closeDynamicModal(false);
      });
    }

    // Respaldos
    const backupBtn = $('backupBtn');
    const backupModal = $('backupModal');
    if (backupBtn && backupModal) {
      backupBtn.addEventListener('click', () => backupModal.classList.remove('hidden'));
    }
    const backupCloseBtn = $('backupCloseBtn');
    if (backupCloseBtn && backupModal) {
      backupCloseBtn.addEventListener('click', () => {
        backupModal.classList.add('hidden');
        focusScannerInput();
      });
    }

    const exportBackupBtn = $('exportBackupBtn');
    if (exportBackupBtn) {
      exportBackupBtn.addEventListener('click', async () => {
        try {
          const res = await ENP4.Backup.exportBackup();
          showToast(`Respaldo guardado (${res.totalSessions} sesiones)`, 'success');
        } catch (err) {
          showToast(`Error al exportar: ${err.message}`, 'error');
        }
      });
    }

    const importBackupInput = $('importBackupInput');
    if (importBackupInput) {
      importBackupInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const replaceCheck = $('replaceOnImport');
        const replaceMode = Boolean(replaceCheck && replaceCheck.checked);
        const msg = replaceMode
          ? `Se reemplazarán todos los registros actuales con "${file.name}". ¿Desea continuar?`
          : `Se importarán y combinarán las sesiones de "${file.name}". ¿Desea continuar?`;
        openConfirmModal('Importar respaldo', msg, async () => {
          try {
            const res = await ENP4.Backup.importBackupFile(file, replaceMode);
            state.session = await ENP4.DB.getSession(state.groupId, state.date);
            renderStats();
            renderStudentList();
            await refreshHistory();
            showToast(`Respaldo importado (${res.importedSessions} sesiones)`, 'success');
          } catch (err) {
            showToast(`Error al importar: ${err.message}`, 'error');
          } finally {
            importBackupInput.value = '';
          }
        });
      });
    }

    // Limpiar asistencia del día (con confirmación)
    const clearDayBtn = $('clearDayBtn');
    if (clearDayBtn) {
      clearDayBtn.addEventListener('click', () => {
        const stats = ENP4.Attendance.computeStats(state.roster.students, state.session.records);
        if (stats.registered === 0) {
          showToast('No hay registros que eliminar en esta fecha.');
          return;
        }
        openConfirmModal(
          'Eliminar registros del día',
          `Se eliminarán ${stats.registered} registros del grupo ${state.groupId} correspondientes al ${ENP4.Attendance.formatDateSpanish(state.date)}. Esta acción no se puede deshacer.`,
          async () => {
            await ENP4.DB.deleteSession(state.groupId, state.date);
            ENP4.DynamicList.finish(state.groupId, state.date);
            state.session = ENP4.DB.createEmptySession(state.groupId, state.date);
            state.lastHighlightedAccount = null;
            renderStats();
            renderStudentList();
            renderScanFeedback(null);
            await refreshHistory();
            showToast('Registros del día eliminados', 'warning');
          }
        );
      });
    }

    // Modal de confirmación
    const confirmCancelBtn = $('confirmCancelBtn');
    if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', closeConfirmModal);

    const confirmAcceptBtn = $('confirmAcceptBtn');
    if (confirmAcceptBtn) {
      confirmAcceptBtn.addEventListener('click', async () => {
        const fn = state.pendingConfirmAction;
        closeConfirmModal();
        if (typeof fn === 'function') await fn();
      });
    }

    // Cambiar de vista (Mac <-> Móvil) conservando grupo y fecha
    const switchViewBtn = $('switchViewBtn');
    if (switchViewBtn) {
      switchViewBtn.addEventListener('click', () => {
        const target = state.view === 'mac' ? 'movil' : 'mac';
        ENP4.Device.setOverride(target);
        global.location.href = ENP4.Device.buildTargetUrl(state.groupId, {
          fecha: state.date,
          mode: target
        });
      });
    }

    // Pestañas móviles
    document.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setMobileTab(btn.dataset.mobileTab));
    });

    // Atajos de teclado (Mac)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        focusScannerInput();
      }
      const dynamicModal = $('dynamicModal');
      if (dynamicModal && !dynamicModal.classList.contains('hidden')) {
        if (e.key === '1' || e.key.toLowerCase() === 'p') handleDynamicMark('PRESENTE');
        else if (e.key === '2' || e.key.toLowerCase() === 'r') handleDynamicMark('RETARDO');
        else if (e.key === '3' || e.key.toLowerCase() === 'a') handleDynamicMark('AUSENTE');
      }
    });
  }

  async function init(viewType) {
    state.view = viewType === 'movil' ? 'movil' : 'mac';

    const params = new URLSearchParams(global.location.search);
    const gid = ENP4.Device.sanitizeGroupId(params.get('grupo'));
    if (!gid) {
      global.location.replace('index.html');
      return;
    }

    state.groupId = gid;
    const rawDate = params.get('fecha');
    state.date = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : ENP4.Attendance.getTodayISO();

    await ENP4.DB.openDB();
    const [roster, globalMapInfo] = await Promise.all([
      ENP4.DB.loadGroupRoster(state.groupId),
      ENP4.DB.loadGlobalAccountMap()
    ]);

    state.roster = roster;
    state.globalAccountMap = globalMapInfo.map;

    // Aplicar tema del grupo
    document.documentElement.setAttribute('data-theme', roster.theme || 'azul');
    document.title = `Grupo ${roster.group} — Asistencia ENP 4 UNAM`;

    const groupNumEl = $('groupNumberTitle');
    if (groupNumEl) groupNumEl.textContent = roster.group;

    const groupSubEl = $('groupSubjectTitle');
    if (groupSubEl) groupSubEl.textContent = roster.subject || '';

    const datePicker = $('datePicker');
    if (datePicker) datePicker.value = state.date;

    state.session = await ENP4.DB.getSession(state.groupId, state.date);
    updateUrlParams();

    bindEvents();
    renderStats();
    renderStudentList();
    renderScanFeedback(null);
    await refreshHistory();

    if (state.view === 'mac') {
      focusScannerInput();
    } else {
      setMobileTab('lista');
    }
  }

  ENP4.App = {
    init,
    getState: () => state
  };
})(window);
