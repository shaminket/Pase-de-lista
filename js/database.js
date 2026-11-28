/* ==========================================================================
   Motor de Base de Datos Local (IndexedDB + Carga y Validación de Listas)
   Privacidad: 100% local en el navegador del dispositivo
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  const DB_NAME = 'ENP4_Asistencia_DB';
  const DB_VERSION = 1;
  const STORE_SESSIONS = 'sessions';
  const LS_FALLBACK_PREFIX = 'enp4_asistencia_session__';

  let dbInstance = null;
  let rosterCache = {};
  let globalIndexCache = null;
  let globalAccountMapCache = null;

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve) => {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (event) {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
            const store = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
            store.createIndex('by_group', 'groupId', { unique: false });
            store.createIndex('by_date', 'date', { unique: false });
          }
        };
        req.onsuccess = function (event) {
          dbInstance = event.target.result;
          resolve(dbInstance);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
  }

  function makeSessionId(groupId, date) {
    return `${groupId}__${date}`;
  }

  function createEmptySession(groupId, date) {
    return {
      id: makeSessionId(groupId, date),
      groupId: String(groupId),
      date: String(date),
      records: {},
      updatedAt: null
    };
  }

  async function getSession(groupId, date) {
    const id = makeSessionId(groupId, date);
    const db = await openDB();
    if (db) {
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const store = tx.objectStore(STORE_SESSIONS);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result || createEmptySession(groupId, date));
        req.onerror = () => resolve(createEmptySession(groupId, date));
      });
    }
    try {
      const raw = global.localStorage.getItem(LS_FALLBACK_PREFIX + id);
      return raw ? JSON.parse(raw) : createEmptySession(groupId, date);
    } catch (_) {
      return createEmptySession(groupId, date);
    }
  }

  async function saveSession(session) {
    const clean = {
      id: makeSessionId(session.groupId, session.date),
      groupId: String(session.groupId),
      date: String(session.date),
      records: session.records || {},
      updatedAt: new Date().toISOString()
    };
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        const store = tx.objectStore(STORE_SESSIONS);
        store.put(clean);
        tx.oncomplete = () => resolve(clean);
        tx.onerror = () => reject(tx.error);
      });
    }
    global.localStorage.setItem(LS_FALLBACK_PREFIX + clean.id, JSON.stringify(clean));
    return clean;
  }

  async function deleteSession(groupId, date) {
    const id = makeSessionId(groupId, date);
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        tx.objectStore(STORE_SESSIONS).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }
    global.localStorage.removeItem(LS_FALLBACK_PREFIX + id);
    return true;
  }

  async function listGroupSessions(groupId) {
    const gid = String(groupId);
    const db = await openDB();
    if (db) {
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const index = tx.objectStore(STORE_SESSIONS).index('by_group');
        const req = index.getAll(gid);
        req.onsuccess = () => {
          const items = (req.result || []).filter((s) => s && s.records && Object.keys(s.records).length > 0);
          items.sort((a, b) => b.date.localeCompare(a.date));
          resolve(items);
        };
        req.onerror = () => resolve([]);
      });
    }
    const items = [];
    for (let i = 0; i < global.localStorage.length; i++) {
      const k = global.localStorage.key(i);
      if (k && k.startsWith(LS_FALLBACK_PREFIX + gid + '__')) {
        try {
          const s = JSON.parse(global.localStorage.getItem(k));
          if (s && s.records && Object.keys(s.records).length > 0) items.push(s);
        } catch (_) {}
      }
    }
    items.sort((a, b) => b.date.localeCompare(a.date));
    return items;
  }

  async function getAllSessions() {
    const db = await openDB();
    if (db) {
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_SESSIONS, 'readonly');
        const req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
    }
    const items = [];
    for (let i = 0; i < global.localStorage.length; i++) {
      const k = global.localStorage.key(i);
      if (k && k.startsWith(LS_FALLBACK_PREFIX)) {
        try {
          items.push(JSON.parse(global.localStorage.getItem(k)));
        } catch (_) {}
      }
    }
    return items;
  }

  async function importSessions(sessionsArray, replaceExisting) {
    if (!Array.isArray(sessionsArray)) {
      throw new Error('Formato de respaldo inválido.');
    }
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, 'readwrite');
        const store = tx.objectStore(STORE_SESSIONS);
        if (replaceExisting) {
          store.clear();
        }
        let importedCount = 0;
        for (const s of sessionsArray) {
          if (s && s.groupId && s.date && typeof s.records === 'object') {
            store.put({
              id: makeSessionId(s.groupId, s.date),
              groupId: String(s.groupId),
              date: String(s.date),
              records: s.records,
              updatedAt: s.updatedAt || new Date().toISOString()
            });
            importedCount++;
          }
        }
        tx.oncomplete = () => resolve(importedCount);
        tx.onerror = () => reject(tx.error);
      });
    }
    let importedCount = 0;
    for (const s of sessionsArray) {
      if (s && s.groupId && s.date && typeof s.records === 'object') {
        const id = makeSessionId(s.groupId, s.date);
        global.localStorage.setItem(LS_FALLBACK_PREFIX + id, JSON.stringify({ ...s, id }));
        importedCount++;
      }
    }
    return importedCount;
  }

  async function loadGroupsIndex() {
    if (globalIndexCache) return globalIndexCache;
    if (global.ENP4_GROUPS_INDEX && Array.isArray(global.ENP4_GROUPS_INDEX.groups)) {
      globalIndexCache = global.ENP4_GROUPS_INDEX;
      return globalIndexCache;
    }
    const res = await fetch('data/students/index.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('No se pudo cargar el índice de grupos.');
    globalIndexCache = await res.json();
    return globalIndexCache;
  }

  function validateGroupRoster(data) {
    const seen = new Set();
    const duplicates = [];
    const invalid = [];
    const byAccount = new Map();

    for (const st of data.students || []) {
      const acct = String(st.account || '').trim();
      if (!/^\d{9}$/.test(acct)) {
        invalid.push(st);
        continue;
      }
      if (seen.has(acct)) {
        duplicates.push(acct);
        continue;
      }
      seen.add(acct);
      byAccount.set(acct, st);
    }
    return { byAccount, duplicates, invalid };
  }

  async function loadGroupRoster(groupId) {
    const gid = String(groupId);
    if (rosterCache[gid]) return rosterCache[gid];
    let data = null;
    if (global.ENP4_STUDENTS && global.ENP4_STUDENTS[gid]) {
      data = global.ENP4_STUDENTS[gid];
    } else {
      const res = await fetch(`data/students/${gid}.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`No se pudo cargar la lista del grupo ${gid}.`);
      data = await res.json();
    }
    const validation = validateGroupRoster(data);
    rosterCache[gid] = {
      ...data,
      byAccount: validation.byAccount,
      validation
    };
    return rosterCache[gid];
  }

  async function loadGlobalAccountMap() {
    if (globalAccountMapCache) return globalAccountMapCache;
    const index = await loadGroupsIndex();
    const map = new Map();
    const crossGroupDuplicates = [];

    const loaded = await Promise.all(index.groups.map((g) => loadGroupRoster(g.group)));
    for (const roster of loaded) {
      for (const [acct, student] of roster.byAccount.entries()) {
        if (map.has(acct)) {
          crossGroupDuplicates.push({ account: acct, groups: [map.get(acct).group, student.group] });
        } else {
          map.set(acct, student);
        }
      }
    }
    globalAccountMapCache = { map, crossGroupDuplicates };
    return globalAccountMapCache;
  }

  ENP4.DB = {
    DB_NAME,
    openDB,
    makeSessionId,
    createEmptySession,
    getSession,
    saveSession,
    deleteSession,
    listGroupSessions,
    getAllSessions,
    importSessions,
    loadGroupsIndex,
    loadGroupRoster,
    loadGlobalAccountMap
  };
})(window);
