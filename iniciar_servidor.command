#!/bin/bash
# Lanzador del Sistema Digital de Asistencia — ENP 4 UNAM
cd "$(dirname "$0")"
PORT=8040

# Detener instancia previa en el mismo puerto si existiera
EXISTING_PID=$(lsof -ti tcp:$PORT 2>/dev/null)
if [ -n "$EXISTING_PID" ]; then
  kill "$EXISTING_PID" 2>/dev/null
  sleep 0.5
fi

LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "localhost")

echo "============================================================"
echo "  Sistema Digital de Asistencia — ENP Plantel 4 UNAM"
echo "============================================================"
echo ""
echo "  En esta Mac:       http://localhost:$PORT"
echo "  Desde tu celular:  http://$LOCAL_IP:$PORT"
echo "  (conectado a la misma red Wi-Fi)"
echo ""
echo "  Mantén esta ventana abierta mientras pasas lista."
echo "  Para detener el servidor presiona Control + C."
echo "============================================================"

(sleep 1 && open "http://localhost:$PORT") &
python3 -m http.server $PORT --bind 0.0.0.0
