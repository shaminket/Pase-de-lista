/* ==========================================================================
   Detección automática de dispositivo (pantalla y capacidades del navegador)
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  const OVERRIDE_KEY = 'enp4_view_override';
  const VALID_GROUPS = ['408', '409', '410', '415', '516', '614'];

  function detectCapabilities() {
    const coarsePointer = typeof global.matchMedia === 'function'
      ? global.matchMedia('(pointer: coarse)').matches
      : false;
    const noHover = typeof global.matchMedia === 'function'
      ? global.matchMedia('(hover: none)').matches
      : false;
    const maxTouchPoints = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints || 0) : 0;
    const viewportWidth = global.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 1280;
    const screenShortSide = global.screen ? Math.min(global.screen.width, global.screen.height) : viewportWidth;

    const isMobileScreen = viewportWidth <= 768 || (coarsePointer && screenShortSide <= 820);
    const isTouchOnly = coarsePointer && noHover && maxTouchPoints > 0;
    const isMobile = isMobileScreen || (isTouchOnly && viewportWidth <= 1024);

    return {
      coarsePointer,
      noHover,
      maxTouchPoints,
      viewportWidth,
      screenShortSide,
      detected: isMobile ? 'movil' : 'mac'
    };
  }

  function getOverride() {
    try {
      const val = global.sessionStorage.getItem(OVERRIDE_KEY);
      return val === 'mac' || val === 'movil' ? val : 'auto';
    } catch (_) {
      return 'auto';
    }
  }

  function setOverride(mode) {
    try {
      if (mode === 'mac' || mode === 'movil') {
        global.sessionStorage.setItem(OVERRIDE_KEY, mode);
      } else {
        global.sessionStorage.removeItem(OVERRIDE_KEY);
      }
    } catch (_) {
      // Ignorar si sessionStorage no está disponible
    }
  }

  function getTargetExperience(explicitOverride) {
    const mode = explicitOverride || getOverride();
    if (mode === 'mac' || mode === 'movil') {
      return mode;
    }
    return detectCapabilities().detected;
  }

  function sanitizeGroupId(raw) {
    const clean = String(raw || '').replace(/\D/g, '').replace(/^0+/, '');
    return VALID_GROUPS.includes(clean) ? clean : null;
  }

  function buildTargetUrl(groupId, options) {
    const opts = options || {};
    const prefix = opts.basePath || '';
    const target = getTargetExperience(opts.mode);
    const page = target === 'movil' ? 'movil.html' : 'mac.html';
    const params = new URLSearchParams();
    const validGroup = sanitizeGroupId(groupId);
    if (validGroup) params.set('grupo', validGroup);
    if (opts.fecha) params.set('fecha', opts.fecha);
    const qs = params.toString();
    return prefix + page + (qs ? '?' + qs : '');
  }

  function redirectGroupEntry(groupId) {
    const params = new URLSearchParams(global.location.search);
    const fecha = params.get('fecha') || '';
    const modeParam = params.get('vista');
    if (modeParam === 'mac' || modeParam === 'movil') {
      setOverride(modeParam);
    }
    const dest = buildTargetUrl(groupId, { basePath: '../', fecha });
    global.location.replace(dest);
  }

  ENP4.Device = {
    VALID_GROUPS,
    detectCapabilities,
    getOverride,
    setOverride,
    getTargetExperience,
    sanitizeGroupId,
    buildTargetUrl,
    redirectGroupEntry
  };
})(window);
