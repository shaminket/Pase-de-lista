/* ==========================================================================
   Lector y Normalizador de Códigos de Barras (9 dígitos exactos)
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  let audioCtx = null;

  /**
   * Normaliza un código escaneado:
   * 1. Elimina espacios y caracteres no numéricos.
   * 2. Exige al menos 9 dígitos.
   * 3. Extrae estrictamente los primeros 9 dígitos.
   */
  function normalizeBarcode(rawInput) {
    if (rawInput === null || rawInput === undefined) return null;
    const digits = String(rawInput).replace(/\D/g, '');
    if (digits.length < 9) return null;
    return digits.slice(0, 9);
  }

  /**
   * Búsqueda exacta (sin coincidencias parciales arbitrarias).
   */
  function identifyStudent(rawInput, currentGroupId, currentRosterMap, globalAccountMap) {
    const normalized = normalizeBarcode(rawInput);
    if (!normalized) {
      return {
        found: false,
        code: 'INVALID_FORMAT',
        normalized: null,
        student: null,
        message: 'Estudiante no identificado'
      };
    }

    if (currentRosterMap && currentRosterMap.has(normalized)) {
      return {
        found: true,
        inCurrentGroup: true,
        code: 'MATCH_CURRENT_GROUP',
        normalized,
        student: currentRosterMap.get(normalized)
      };
    }

    if (globalAccountMap && globalAccountMap.has(normalized)) {
      const otherStudent = globalAccountMap.get(normalized);
      return {
        found: true,
        inCurrentGroup: false,
        code: 'WRONG_GROUP',
        normalized,
        student: otherStudent,
        message: `Pertenece al grupo ${otherStudent.group} (no a ${currentGroupId})`
      };
    }

    return {
      found: false,
      inCurrentGroup: false,
      code: 'NOT_FOUND',
      normalized,
      student: null,
      message: 'Estudiante no identificado'
    };
  }

  function playTone(type) {
    try {
      const AudioContextClass = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'warning') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      }
    } catch (_) {
      // Silencio si el navegador restringe Web Audio
    }
  }

  ENP4.Barcode = {
    normalizeBarcode,
    identifyStudent,
    playTone
  };
})(window);
