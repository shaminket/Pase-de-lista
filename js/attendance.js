/* ==========================================================================
   Motor Compartido de Asistencia (Escáner + Manual + Estadísticas)
   Usado de forma idéntica por mac.html y movil.html
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  const VALID_STATUSES = ['PRESENTE', 'RETARDO', 'AUSENTE'];

  const STATUS_LABELS = {
    PRESENTE: 'Presente',
    RETARDO: 'Retardo',
    AUSENTE: 'Ausente',
    SIN_REGISTRAR: 'Sin registrar'
  };

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDateSpanish(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-').map(Number);
    const months = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    return `${d} de ${months[m - 1]} de ${y}`;
  }

  function formatStatusLabel(status) {
    return STATUS_LABELS[status] || STATUS_LABELS.SIN_REGISTRAR;
  }

  /**
   * Registra asistencia desde el lector de códigos de barras.
   * No duplica registros si el estudiante ya tiene un estado ese día.
   */
  async function registerScan(params) {
    const {
      rawCode,
      groupId,
      date,
      scanStatus,
      roster,
      globalAccountMap,
      session
    } = params;

    const targetStatus = scanStatus === 'RETARDO' ? 'RETARDO' : 'PRESENTE';
    const lookup = ENP4.Barcode.identifyStudent(
      rawCode,
      groupId,
      roster.byAccount,
      globalAccountMap
    );

    if (!lookup.found) {
      ENP4.Barcode.playTone('error');
      return {
        ok: false,
        severity: 'error',
        code: lookup.code,
        title: 'Estudiante no identificado',
        meta: lookup.normalized ? `Cuenta leída: ${lookup.normalized}` : `Código leído: ${String(rawCode || '').trim()}`,
        resultText: 'Sin registro en la base de datos',
        student: null,
        session
      };
    }

    if (!lookup.inCurrentGroup) {
      ENP4.Barcode.playTone('error');
      return {
        ok: false,
        severity: 'error',
        code: 'WRONG_GROUP',
        title: lookup.student.name,
        meta: `${lookup.student.account} · Grupo ${lookup.student.group}`,
        resultText: `Pertenece al grupo ${lookup.student.group} (no registrado en ${groupId})`,
        student: lookup.student,
        session
      };
    }

    const student = lookup.student;
    const existing = session.records[student.account];
    if (existing && VALID_STATUSES.includes(existing.status)) {
      ENP4.Barcode.playTone('warning');
      return {
        ok: false,
        severity: 'warning',
        code: 'ALREADY_REGISTERED',
        title: student.name,
        meta: `${student.account} · Grupo ${student.group}`,
        resultText: `Asistencia ya registrada (${formatStatusLabel(existing.status)})`,
        student,
        session
      };
    }

    const nextRecords = {
      ...session.records,
      [student.account]: {
        status: targetStatus,
        timestamp: new Date().toISOString(),
        method: 'scanner',
        rawCode: String(rawCode || '').trim()
      }
    };

    const saved = await ENP4.DB.saveSession({
      ...session,
      groupId,
      date,
      records: nextRecords
    });

    ENP4.Barcode.playTone(targetStatus === 'RETARDO' ? 'warning' : 'success');

    return {
      ok: true,
      severity: targetStatus === 'RETARDO' ? 'warning' : 'success',
      code: 'REGISTERED',
      title: student.name,
      meta: `${student.account} · Grupo ${student.group}`,
      resultText: targetStatus === 'RETARDO' ? 'Retardo registrado' : 'Asistencia registrada',
      student,
      status: targetStatus,
      session: saved
    };
  }

  /**
   * Establece o actualiza manualmente el estado de un estudiante.
   * Nunca permite dos estados simultáneos.
   */
  async function setManualStatus(params) {
    const { groupId, date, account, status, session, method } = params;
    const nextRecords = { ...session.records };

    if (status === null || status === undefined) {
      delete nextRecords[account];
    } else if (VALID_STATUSES.includes(status)) {
      nextRecords[account] = {
        status,
        timestamp: new Date().toISOString(),
        method: method || 'manual'
      };
    } else {
      throw new Error(`Estado inválido: ${status}`);
    }

    return ENP4.DB.saveSession({
      ...session,
      groupId,
      date,
      records: nextRecords
    });
  }

  /**
   * Calcula conteos exactos y consistentes:
   * presente + retardo + ausente + sinRegistrar === total
   */
  function computeStats(students, records) {
    const list = students || [];
    const recs = records || {};
    let presente = 0;
    let retardo = 0;
    let ausente = 0;
    let sinRegistrar = 0;

    for (const st of list) {
      const r = recs[st.account];
      const status = r && r.status;
      if (status === 'PRESENTE') presente++;
      else if (status === 'RETARDO') retardo++;
      else if (status === 'AUSENTE') ausente++;
      else sinRegistrar++;
    }

    const total = list.length;
    const registered = presente + retardo + ausente;
    const attended = presente + retardo;
    const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

    return {
      total,
      presente,
      retardo,
      ausente,
      sinRegistrar,
      registered,
      attended,
      percentage
    };
  }

  ENP4.Attendance = {
    VALID_STATUSES,
    STATUS_LABELS,
    getTodayISO,
    formatDateSpanish,
    formatStatusLabel,
    registerScan,
    setManualStatus,
    computeStats
  };
})(window);
