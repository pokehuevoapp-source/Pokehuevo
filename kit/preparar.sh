#!/bin/bash
# Prepara el entorno: voz (Piper, CC0), reconocedor para elegir la toma más clara, y navegador.
set -e
cd "$(dirname "$0")"; mkdir -p voz; R=https://github.com/k2-fsa/sherpa-onnx/releases/download
pip install -q --break-system-packages piper-tts sherpa-onnx soundfile numpy pillow playwright
[ -d voz/vits-piper-es_ES-davefx-medium ] || curl -sSL $R/tts-models/vits-piper-es_ES-davefx-medium.tar.bz2 | tar xj -C voz
[ -d voz/sherpa-onnx-whisper-base ] || curl -sSL $R/asr-models/sherpa-onnx-whisper-base.tar.bz2 | tar xj -C voz
python3 -c "from playwright.sync_api import sync_playwright as s
with s() as p: p.chromium.launch().close()" 2>/dev/null || python3 -m playwright install --with-deps chromium
echo listo
