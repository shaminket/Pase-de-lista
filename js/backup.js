/* ==========================================================================
   Respaldo y Recuperación de Datos (Exportar / Importar JSON local)
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});

  async function exportBackup() {
    const sessions = await ENP4.DB.getAllSessions();
    const today = ENP4.Attendance.getTodayISO();
    const payload = {
      app: 'Sistema Digital de Asistencia ENP 4 UNAM',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      totalSessions: sessions.length,
      sessions
    };

    const json = JSON.stringify(payload, null, 2);
    const filename = `Respaldo_Asistencia_ENP4_${today}.json`;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);

    return { filename, totalSessions: sessions.length };
  }

  function parseBackupText(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.sessions)) {
      throw new Error('El archivo no corresponde a un respaldo válido del sistema.');
    }
    return data;
  }

  async function importBackupFile(file, replaceExisting) {
    const text = await file.text();
    const parsed = parseBackupText(text);
    const count = await ENP4.DB.importSessions(parsed.sessions, Boolean(replaceExisting));
    return {
      importedSessions: count,
      exportedAt: parsed.exportedAt || null
    };
  }

  ENP4.Backup = {
    exportBackup,
    parseBackupText,
    importBackupFile
  };
})(window);
