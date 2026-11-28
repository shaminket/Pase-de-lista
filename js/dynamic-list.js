/* ==========================================================================
   Lista Dinámica Aleatoria (sin repeticiones, respeta registros previos)
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  const sessionsState = {};

  function shuffleFisherYates(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function sessionKey(groupId, date) {
    return `${groupId}__${date}`;
  }

  /**
   * Inicia una nueva lista aleatoria solo con los estudiantes pendientes,
   * o retoma una sesión pausada conservando el orden y avances.
   */
  function startOrResume(groupId, date, students, records) {
    const key = sessionKey(groupId, date);
    const existing = sessionsState[key];

    if (existing && !existing.finished) {
      // Filtrar si alguno fue registrado externamente mientras estaba pausada
      const remainingFromCurrent = [];
      for (let i = 0; i < existing.queue.length; i++) {
        const acct = existing.queue[i];
        if (i < existing.index || !records[acct]) {
          remainingFromCurrent.push(acct);
        }
      }
      existing.queue = remainingFromCurrent;
      if (existing.index > existing.queue.length) {
        existing.index = existing.queue.length;
      }
      existing.paused = false;
      return existing;
    }

    const pendingAccounts = (students || [])
      .filter((st) => !records[st.account])
      .map((st) => st.account);

    const shuffled = shuffleFisherYates(pendingAccounts);
    const state = {
      key,
      groupId,
      date,
      queue: shuffled,
      index: 0,
      paused: false,
      finished: shuffled.length === 0,
      history: [] // índices visitados para volver al anterior
    };

    sessionsState[key] = state;
    return state;
  }

  function getState(groupId, date) {
    return sessionsState[sessionKey(groupId, date)] || null;
  }

  function getCurrentStudent(state, byAccount) {
    if (!state || state.finished || state.index >= state.queue.length) return null;
    const acct = state.queue[state.index];
    return byAccount.get(acct) || null;
  }

  function advance(state) {
    if (!state) return null;
    state.history.push(state.index);
    state.index++;
    if (state.index >= state.queue.length) {
      state.finished = true;
    }
    return state;
  }

  function goPrevious(state) {
    if (!state) return null;
    if (state.index > 0) {
      state.index--;
      state.finished = false;
      state.paused = false;
    }
    return state;
  }

  function togglePause(state) {
    if (!state) return null;
    state.paused = !state.paused;
    return state;
  }

  function finish(groupId, date) {
    const key = sessionKey(groupId, date);
    delete sessionsState[key];
  }

  function getProgress(students, records) {
    const total = (students || []).length;
    let completed = 0;
    for (const st of students || []) {
      if (records && records[st.account]) completed++;
    }
    return {
      completed,
      total,
      pending: total - completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 100
    };
  }

  ENP4.DynamicList = {
    shuffleFisherYates,
    startOrResume,
    getState,
    getCurrentStudent,
    advance,
    goPrevious,
    togglePause,
    finish,
    getProgress
  };
})(window);
