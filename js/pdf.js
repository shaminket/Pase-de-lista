/* ==========================================================================
   Generador Institucional de PDF 100% Local (Sin dependencias externas)
   - Incluye logotipos oficiales ENP 4 (izquierda) y UNAM (derecha)
   - Encabezados repetidos en múltiples páginas
   - Colores por grupo, tipografía limpia y totales exactos
   ========================================================================== */
(function (global) {
  'use strict';

  const ENP4 = (global.ENP4 = global.ENP4 || {});
  const logoCache = {};

  // Conversión UTF-8 -> WinAnsi (CP1252) para acentos y eñes en PDF Type1 Helvetica
  function toPdfWinAnsiHex(str) {
    const text = String(str || '');
    let out = '<';
    for (let i = 0; i < text.length; i++) {
      let code = text.charCodeAt(i);
      if (code === 0x2013 || code === 0x2014) code = 0x2D; // guion largo -> '-'
      else if (code === 0x2018 || code === 0x2019) code = 0x27;
      else if (code === 0x201C || code === 0x201D) code = 0x22;
      else if (code === 0x00B7) code = 0xB7; // punto medio
      else if (code > 255) code = 0x3F; // '?'
      out += code.toString(16).padStart(2, '0');
    }
    return out + '>';
  }

  function hexToRgbNorm(hex) {
    const clean = String(hex || '#0071E3').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return [r.toFixed(3), g.toFixed(3), b.toFixed(3)].join(' ');
  }

  // Lee dimensiones reales (SOF0/SOF2) de un JPEG en Uint8Array
  function parseJpegSize(bytes) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xFF) {
        i++;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) {
        const height = (bytes[i + 5] << 8) | bytes[i + 6];
        const width = (bytes[i + 7] << 8) | bytes[i + 8];
        return { width, height };
      }
      const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
      i += 2 + segLen;
    }
    return { width: 300, height: 350 };
  }

  function base64ToUint8Array(b64) {
    if (typeof global.atob === 'function') {
      const bin = global.atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const lookup = new Uint8Array(256);
    for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
    const pad = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
    const out = new Uint8Array((b64.length * 3) / 4 - pad);
    let p = 0;
    for (let i = 0; i < b64.length; i += 4) {
      const a = lookup[b64.charCodeAt(i)];
      const b = lookup[b64.charCodeAt(i + 1)];
      const c = lookup[b64.charCodeAt(i + 2)];
      const d = lookup[b64.charCodeAt(i + 3)];
      out[p++] = (a << 2) | (b >> 4);
      if (p < out.length) out[p++] = ((b & 15) << 4) | (c >> 2);
      if (p < out.length) out[p++] = ((c & 3) << 6) | d;
    }
    return out;
  }

  async function loadJpegAsset(path) {
    if (logoCache[path]) return logoCache[path];
    if (global.ENP4_LOGOS && global.ENP4_LOGOS[path]) {
      const item = global.ENP4_LOGOS[path];
      logoCache[path] = {
        bytes: base64ToUint8Array(item.base64),
        width: item.width,
        height: item.height
      };
      return logoCache[path];
    }
    try {
      const res = await fetch(path);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const dims = parseJpegSize(bytes);
      logoCache[path] = { bytes, width: dims.width, height: dims.height };
      return logoCache[path];
    } catch (_) {
      return null;
    }
  }

  function concatUint8Arrays(chunks) {
    let total = 0;
    for (const c of chunks) total += c.length;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  }

  function asciiBytes(str) {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      arr[i] = str.charCodeAt(i) & 0xFF;
    }
    return arr;
  }

  /**
   * Construye el PDF completo como Uint8Array.
   */
  async function buildPdfBytes(options) {
    const { roster, date, records, stats } = options;
    const enpLogo = await loadJpegAsset('assets/enp4-logo.jpg');
    const unamLogo = await loadJpegAsset('assets/unam-logo.jpg');

    const PAGE_W = 612;
    const PAGE_H = 792;
    const MARGIN_X = 40;
    const CONTENT_W = PAGE_W - MARGIN_X * 2; // 532
    const FOOTER_Y = 30;
    const MIN_Y = 54;

    const accentRgb = hexToRgbNorm(roster.color || '#0071E3');
    const dateFormatted = ENP4.Attendance.formatDateSpanish(date);
    const now = new Date();
    const timeFormatted = now.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    // Columnas: N.L. (36) | Nombre completo (276) | Número de cuenta (110) | Estado (110) = 532
    const colX = [MARGIN_X, MARGIN_X + 36, MARGIN_X + 312, MARGIN_X + 422];
    const colW = [36, 276, 110, 110];
    const ROW_H = 18;
    const HEADER_ROW_H = 20;

    const pages = [];
    let cmds = [];
    let y = PAGE_H - 36;

    function pushText(font, size, x, baselineY, text, rgb) {
      cmds.push('BT');
      if (rgb) cmds.push(`${rgb} rg`);
      cmds.push(`/${font} ${size} Tf`);
      cmds.push(`1 0 0 1 ${x.toFixed(2)} ${baselineY.toFixed(2)} Tm`);
      cmds.push(`${toPdfWinAnsiHex(text)} Tj`);
      cmds.push('ET');
    }

    function approxTextWidth(text, size, isBold) {
      const factor = isBold ? 0.56 : 0.52;
      return String(text || '').length * size * factor;
    }

    function pushCenteredText(font, size, centerX, baselineY, text, rgb) {
      const w = approxTextWidth(text, size, font === 'F2');
      pushText(font, size, centerX - w / 2, baselineY, text, rgb);
    }

    function drawTableHeader(topY) {
      // Fondo negro/gris oscuro institucional en blanco y negro con línea de color del grupo
      cmds.push('0.12 0.12 0.14 rg');
      cmds.push(`${MARGIN_X} ${(topY - HEADER_ROW_H).toFixed(2)} ${CONTENT_W} ${HEADER_ROW_H} re f`);
      cmds.push(`${accentRgb} rg`);
      cmds.push(`${MARGIN_X} ${(topY - HEADER_ROW_H).toFixed(2)} ${CONTENT_W} 2 re f`);

      const textY = topY - 13.5;
      pushText('F2', 8.5, colX[0] + 6, textY, 'No.', '1 1 1');
      pushText('F2', 8.5, colX[1] + 6, textY, 'Nombre completo', '1 1 1');
      pushText('F2', 8.5, colX[2] + 6, textY, 'Número de cuenta', '1 1 1');
      pushText('F2', 8.5, colX[3] + 6, textY, 'Estado de asistencia', '1 1 1');
      return topY - HEADER_ROW_H;
    }

    function startPage(isFirstPage) {
      if (cmds.length > 0) {
        pages.push(cmds);
      }
      cmds = [];

      if (isFirstPage) {
        const topY = PAGE_H - 34;
        const logoH = 52;

        // Logo ENP 4 a la izquierda
        if (enpLogo) {
          const w = logoH * (enpLogo.width / enpLogo.height);
          cmds.push(`q ${w.toFixed(2)} 0 0 ${logoH.toFixed(2)} ${MARGIN_X} ${(topY - logoH).toFixed(2)} cm /ImENP Do Q`);
        }

        // Logo UNAM a la derecha
        if (unamLogo) {
          const w = logoH * (unamLogo.width / unamLogo.height);
          cmds.push(`q ${w.toFixed(2)} 0 0 ${logoH.toFixed(2)} ${(PAGE_W - MARGIN_X - w).toFixed(2)} ${(topY - logoH).toFixed(2)} cm /ImUNAM Do Q`);
        }

        const cx = PAGE_W / 2;
        pushCenteredText('F2', 11, cx, topY - 13, 'UNIVERSIDAD NACIONAL AUTÓNOMA DE MÉXICO', '0.11 0.11 0.12');
        pushCenteredText('F1', 9.5, cx, topY - 26, 'Escuela Nacional Preparatoria · Plantel 4 "Vidal Castañeda y Nájera"', '0.32 0.32 0.35');
        pushCenteredText('F2', 12.5, cx, topY - 44, 'REPORTE DIARIO DE ASISTENCIA', '0.08 0.08 0.09');

        // Línea de color identificador del grupo
        const lineY = topY - 60;
        cmds.push(`${accentRgb} rg`);
        cmds.push(`${MARGIN_X} ${lineY.toFixed(2)} ${CONTENT_W} 2.5 re f`);

        // Barra de metadatos del reporte
        const metaBoxY = lineY - 34;
        cmds.push('0.96 0.96 0.97 rg');
        cmds.push(`${MARGIN_X} ${metaBoxY.toFixed(2)} ${CONTENT_W} 28 re f`);
        cmds.push('0.85 0.85 0.87 RG 0.6 w');
        cmds.push(`${MARGIN_X} ${metaBoxY.toFixed(2)} ${CONTENT_W} 28 re S`);

        pushText('F2', 10, MARGIN_X + 10, metaBoxY + 15.5, `Grupo: ${roster.group}`, accentRgb);
        pushText('F1', 8.5, MARGIN_X + 10, metaBoxY + 5, roster.subject || 'Historia', '0.30 0.30 0.33');

        pushText('F2', 8.5, MARGIN_X + 275, metaBoxY + 16, `Fecha: ${dateFormatted}`, '0.11 0.11 0.12');
        pushText('F1', 8.5, MARGIN_X + 275, metaBoxY + 5, `Hora de generación: ${timeFormatted}`, '0.30 0.30 0.33');

        y = metaBoxY - 12;
      } else {
        // Encabezado compacto en páginas siguientes
        const topY = PAGE_H - 36;
        pushText('F2', 9.5, MARGIN_X, topY, `REPORTE DIARIO DE ASISTENCIA — Grupo ${roster.group}`, '0.11 0.11 0.12');
        pushText('F1', 8.5, PAGE_W - MARGIN_X - 140, topY, `Fecha: ${dateFormatted}`, '0.35 0.35 0.38');
        cmds.push(`${accentRgb} rg`);
        cmds.push(`${MARGIN_X} ${(topY - 7).toFixed(2)} ${CONTENT_W} 1.5 re f`);
        y = topY - 16;
      }

      y = drawTableHeader(y);
    }

    // Iniciar primera página
    startPage(true);

    // Filas de estudiantes
    const students = roster.students || [];
    for (let i = 0; i < students.length; i++) {
      if (y - ROW_H < MIN_Y) {
        startPage(false);
      }
      const st = students[i];
      const rec = records[st.account];
      const status = rec ? rec.status : null;
      const statusLabel = ENP4.Attendance.formatStatusLabel(status);

      const rowBottom = y - ROW_H;

      // Fondo alternado sutil
      if (i % 2 === 1) {
        cmds.push('0.975 0.975 0.98 rg');
        cmds.push(`${MARGIN_X} ${rowBottom.toFixed(2)} ${CONTENT_W} ${ROW_H} re f`);
      }

      // Línea divisoria horizontal
      cmds.push('0.88 0.88 0.90 RG 0.45 w');
      cmds.push(`${MARGIN_X} ${rowBottom.toFixed(2)} m ${(MARGIN_X + CONTENT_W)} ${rowBottom.toFixed(2)} l S`);

      const textY = rowBottom + 5.5;
      pushText('F1', 8.5, colX[0] + 6, textY, String(st.nl), '0.35 0.35 0.38');
      pushText('F1', 8.5, colX[1] + 6, textY, st.name, '0.10 0.10 0.12');
      pushText('F1', 8.5, colX[2] + 6, textY, st.account, '0.20 0.20 0.22');

      let statusRgb = '0.45 0.45 0.48';
      let statusFont = 'F1';
      if (status === 'PRESENTE') {
        statusRgb = '0.08 0.45 0.22';
        statusFont = 'F2';
      } else if (status === 'RETARDO') {
        statusRgb = '0.68 0.33 0.04';
        statusFont = 'F2';
      } else if (status === 'AUSENTE') {
        statusRgb = '0.70 0.11 0.11';
        statusFont = 'F2';
      }
      pushText(statusFont, 8.5, colX[3] + 6, textY, statusLabel, statusRgb);

      y = rowBottom;
    }

    // Bloque de Resumen Final (88 pt de altura)
    const SUMMARY_H = 92;
    if (y - SUMMARY_H - 14 < MIN_Y) {
      startPage(false);
    }

    const boxTop = y - 16;
    const boxBottom = boxTop - SUMMARY_H;

    cmds.push('0.97 0.97 0.98 rg');
    cmds.push(`${MARGIN_X} ${boxBottom.toFixed(2)} ${CONTENT_W} ${SUMMARY_H} re f`);
    cmds.push('0.80 0.80 0.83 RG 0.7 w');
    cmds.push(`${MARGIN_X} ${boxBottom.toFixed(2)} ${CONTENT_W} ${SUMMARY_H} re S`);
    // Franja lateral de color del grupo
    cmds.push(`${accentRgb} rg`);
    cmds.push(`${MARGIN_X} ${boxBottom.toFixed(2)} 4 ${SUMMARY_H} re f`);

    pushText('F2', 9.5, MARGIN_X + 14, boxTop - 16, 'RESUMEN DE ASISTENCIA', '0.10 0.10 0.12');

    const col1X = MARGIN_X + 14;
    const col2X = MARGIN_X + 205;
    const col3X = MARGIN_X + 375;

    pushText('F1', 9, col1X, boxTop - 36, `Total de estudiantes inscritos: ${stats.total}`, '0.15 0.15 0.17');
    pushText('F1', 9, col1X, boxTop - 54, `Total de presentes: ${stats.presente}`, '0.08 0.45 0.22');
    pushText('F1', 9, col1X, boxTop - 72, `Total de ausentes: ${stats.ausente}`, '0.70 0.11 0.11');

    pushText('F1', 9, col2X, boxTop - 36, `Total de retardos: ${stats.retardo}`, '0.68 0.33 0.04');
    pushText('F1', 9, col2X, boxTop - 54, `Total sin registrar: ${stats.sinRegistrar}`, '0.40 0.40 0.44');

    pushText('F2', 11, col3X, boxTop - 44, `Asistencia: ${stats.percentage.toFixed(1)}%`, accentRgb);
    pushText('F1', 7.5, col3X, boxTop - 60, '(Presentes + Retardos / Inscritos)', '0.42 0.42 0.46');

    // Cerrar última página
    pages.push(cmds);

    // Agregar pie de página con numeración "Página X de Y" a cada página
    const totalPages = pages.length;
    for (let p = 0; p < totalPages; p++) {
      const pCmds = pages[p];
      pCmds.push('0.85 0.85 0.88 RG 0.5 w');
      pCmds.push(`${MARGIN_X} ${(FOOTER_Y + 12).toFixed(2)} m ${(PAGE_W - MARGIN_X)} ${(FOOTER_Y + 12).toFixed(2)} l S`);
      pCmds.push('BT 0.45 0.45 0.48 rg /F1 7.5 Tf');
      pCmds.push(`1 0 0 1 ${MARGIN_X} ${FOOTER_Y} Tm ${toPdfWinAnsiHex('Sistema Digital de Asistencia · ENP Plantel 4 UNAM · Documento generado localmente')} Tj ET`);
      pCmds.push('BT 0.45 0.45 0.48 rg /F1 7.5 Tf');
      pCmds.push(`1 0 0 1 ${(PAGE_W - MARGIN_X - 65)} ${FOOTER_Y} Tm ${toPdfWinAnsiHex(`Página ${p + 1} de ${totalPages}`)} Tj ET`);
    }

    // Ensamblado de objetos PDF 1.4
    const objects = [];
    function addObj(bodyBytes) {
      objects.push(bodyBytes);
      return objects.length; // 1-based obj number
    }

    // 1: Catalog (placeholder)
    const catalogId = addObj(asciiBytes(''));
    // 2: Pages (placeholder)
    const pagesId = addObj(asciiBytes(''));
    // 3: Font F1 Helvetica (WinAnsiEncoding)
    const f1Id = addObj(asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
    // 4: Font F2 Helvetica-Bold (WinAnsiEncoding)
    const f2Id = addObj(asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));

    // XObjects de imágenes JPEG
    let enpImgId = null;
    if (enpLogo) {
      const head = asciiBytes(`<< /Type /XObject /Subtype /Image /Width ${enpLogo.width} /Height ${enpLogo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${enpLogo.bytes.length} >>\nstream\n`);
      const tail = asciiBytes('\nendstream');
      enpImgId = addObj(concatUint8Arrays([head, enpLogo.bytes, tail]));
    }

    let unamImgId = null;
    if (unamLogo) {
      const head = asciiBytes(`<< /Type /XObject /Subtype /Image /Width ${unamLogo.width} /Height ${unamLogo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${unamLogo.bytes.length} >>\nstream\n`);
      const tail = asciiBytes('\nendstream');
      unamImgId = addObj(concatUint8Arrays([head, unamLogo.bytes, tail]));
    }

    const xobjEntries = [];
    if (enpImgId) xobjEntries.push(`/ImENP ${enpImgId} 0 R`);
    if (unamImgId) xobjEntries.push(`/ImUNAM ${unamImgId} 0 R`);
    const xobjDict = xobjEntries.length ? `/XObject << ${xobjEntries.join(' ')} >>` : '';

    const pageIds = [];
    for (const pCmds of pages) {
      const streamText = pCmds.join('\n');
      const streamBytes = asciiBytes(streamText);
      const contentHead = asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`);
      const contentTail = asciiBytes('\nendstream');
      const contentId = addObj(concatUint8Arrays([contentHead, streamBytes, contentTail]));

      const pageDict = `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R >> ${xobjDict} >> /Contents ${contentId} 0 R >>`;
      const pageId = addObj(asciiBytes(pageDict));
      pageIds.push(pageId);
    }

    objects[catalogId - 1] = asciiBytes(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
    objects[pagesId - 1] = asciiBytes(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);

    // Escribir archivo PDF + tabla xref
    const chunks = [];
    const header = asciiBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    chunks.push(header);
    let offset = header.length;
    const offsets = [0];

    for (let i = 0; i < objects.length; i++) {
      offsets.push(offset);
      const prefix = asciiBytes(`${i + 1} 0 obj\n`);
      const suffix = asciiBytes('\nendobj\n');
      chunks.push(prefix, objects[i], suffix);
      offset += prefix.length + objects[i].length + suffix.length;
    }

    const xrefOffset = offset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    chunks.push(asciiBytes(xref));

    return concatUint8Arrays(chunks);
  }

  async function downloadReport(options) {
    const bytes = await buildPdfBytes(options);
    const filename = `Asistencia_${options.roster.group}_${options.date}.pdf`;
    const blob = new Blob([bytes], { type: 'application/pdf' });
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
    return { filename, size: bytes.length };
  }

  ENP4.PDF = {
    buildPdfBytes,
    downloadReport
  };
})(window);
