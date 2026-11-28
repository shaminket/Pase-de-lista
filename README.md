# Sistema Digital de Asistencia — ENP Plantel 4 UNAM

Plataforma local y minimalista para tomar asistencia de los grupos de Historia en la **Escuela Nacional Preparatoria Plantel 4 "Vidal Castañeda y Nájera"** (UNAM, ciclo 2026-2027), con interfaces independientes para **Mac** y **celular**, lectura de códigos de barras, lista dinámica aleatoria, historial diario en IndexedDB y generación de reportes PDF institucionales 100% offline.

## Grupos configurados (326 estudiantes)

| Año | Color | Grupo | Asignatura | Inscritos |
| --- | --- | --- | --- | --- |
| Cuarto Año | Azul | **408** | 1403 - Historia Universal III | 56 |
| Cuarto Año | Azul | **409** | 1403 - Historia Universal III | 57 |
| Cuarto Año | Azul | **410** | 1403 - Historia Universal III | 56 |
| Cuarto Año | Azul | **415** | 1403 - Historia Universal III | 55 |
| Quinto Año | Morado | **516** | 1504 - Historia de México II | 52 |
| Sexto Año | Neutro | **614** | 1617 - Historia de la Cultura | 50 |

## Cómo iniciar el sistema en tu Mac

### Opción 1 (doble clic)
1. Abre la carpeta `ASISTENCIA_ENP4`.
2. Haz doble clic en **`iniciar_servidor.command`**.
3. Se abrirá automáticamente `http://localhost:8040` en tu navegador y la terminal mostrará también la dirección local (`http://TU_IP:8040`) para abrir el sistema desde tu celular conectado a la misma red Wi-Fi.

### Opción 2 (desde Terminal)
```bash
cd "/Users/shaminket/Desktop/Pase de lista ENP4 _ Historia Prof Karina/ASISTENCIA_ENP4"
python3 -m http.server 8040 --bind 0.0.0.0
```
Luego abre `http://localhost:8040` en Safari o Chrome.

> Usa siempre el servidor local (`http://localhost:8040`) y no abras `index.html` con doble clic (`file://`), ya que los navegadores bloquean la lectura de archivos JSON locales e IndexedDB fuera de `http://`.

## Uso rápido

- **Escáner de códigos de barras**: Al abrir un grupo en Mac, el campo de escaneo queda activo automáticamente. Al leer una credencial (ej. `3270305220008`), el sistema toma los primeros **9 dígitos exactos** (`327030522`), identifica al estudiante y registra su asistencia sin duplicarla. Si el foco cambia a otro elemento, presiona **F2** o haz clic en el botón **Activar lector**.
- **Registro manual**: Selecciona `Presente`, `Retardo` o `Ausente` en la fila o tarjeta del estudiante. Si haces clic nuevamente en el estado activo, vuelve a `Sin registrar`.
- **Lista dinámica**: Presiona **Lista dinámica** en la parte superior para pasar lista en orden aleatorio únicamente entre los estudiantes pendientes, sin alterar los registros ya hechos con el escáner. En Mac puedes usar los atajos `1`/`P` (Presente), `2`/`R` (Retardo) y `3`/`A` (Ausente).
- **Descargar PDF**: Presiona **Descargar PDF** para generar y descargar el reporte institucional (`Asistencia_GRUPO_FECHA.pdf`) con escudos oficiales de la ENP 4 y la UNAM, tabla completa y resumen con totales.
- **Historial**: Cambia la fecha en el selector superior o haz clic en cualquier fecha guardada en el panel **Historial del grupo** para consultar, corregir o volver a descargar su PDF.

## Dónde se guardan los datos y cómo hacer respaldos

- **Almacenamiento**: Todos los registros se guardan localmente en tu dispositivo dentro de la base de datos **IndexedDB** (`ENP4_Asistencia_DB`) del navegador. Ningún dato de estudiantes o asistencia sale a servidores externos.
- **Respaldos**:
  1. Presiona **Respaldos** (en Mac) o entra a la pestaña **Historial → Exportar / Importar respaldo** (en celular).
  2. Haz clic en **Descargar archivo JSON** para guardar una copia completa (`Respaldo_Asistencia_ENP4_YYYY-MM-DD.json`) en tu Mac.
  3. Para restaurar en otro navegador o después de limpiar datos, selecciona el archivo JSON desde **Importar respaldo** y confirma la operación.

## Estructura del proyecto

```
ASISTENCIA_ENP4/
├── index.html                  # Pantalla de inicio con logotipos oficiales y selector de grupos
├── mac.html                    # Interfaz independiente para Mac
├── movil.html                  # Interfaz independiente mobile-first para celular
├── iniciar_servidor.command    # Lanzador del servidor local para Mac
├── grupos/                     # Archivos individuales de entrada (408, 409, 410, 415, 516, 614)
├── css/                        # shared.css, mac.css, movil.css
├── js/                         # app.js, database.js, barcode.js, attendance.js, dynamic-list.js, pdf.js, backup.js, device-detection.js
├── data/students/              # Base de datos validada por grupo en JSON
├── assets/                     # Logotipos oficiales locales (enp4-logo y unam-logo)
└── reports/                    # Reporte de validación de listas (reporte_validacion_listas.json)
```
