"""Vídeos cortos de Pokéhuevo a partir de un guion.  python3 kit/hacer.py prueba|final kit/guiones/<nombre>.json
prueba: deja kit/hoja.jpg con dos fotogramas por escena.  final: deja videos/<nombre>.mp4 (1080x1920, 30 fps)."""
import difflib, functools, http.server, io, json, os, re, subprocess, sys, tempfile, threading, unicodedata
import numpy as np, soundfile as sf, sherpa_onnx
from PIL import Image
from piper import PiperVoice, SynthesisConfig
from playwright.sync_api import sync_playwright
K = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(K); MODE, G = sys.argv[1], sys.argv[2]; name = os.path.splitext(os.path.basename(G))[0]; full = MODE == "final"
segs = json.load(open(G)); SR = 44100; T = tempfile.mkdtemp(); clip = lambda s: f"{K}/clips/{s['clip']}.mp4"
for s in segs: assert ("clip" in s) != ("tipo" in s) and s["voz"] and s["texto"], s; assert "clip" not in s or os.path.exists(clip(s)), s
W = K + "/voz/sherpa-onnx-whisper-base/base-"; voice = PiperVoice.load(K + "/voz/vits-piper-es_ES-davefx-medium/es_ES-davefx-medium.onnx")
ear = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=W + "encoder.int8.onnx", decoder=W + "decoder.int8.onnx", tokens=W + "tokens.txt", language="es")
flat = lambda t: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode())
def heard(x, sr):
    y = np.interp(np.arange(0, len(x), sr / 16000), np.arange(len(x)), x).astype("float32"); q = ear.create_stream(); z = np.zeros(8000, "float32"); q.accept_waveform(16000, np.concatenate([z, y, z])); ear.decode_stream(q); return q.result.text
def say(text):
    """Best of five takes: the one a speech recogniser understands best."""
    top = (-1,)
    for _ in range(5):
        ch = list(voice.synthesize(text, syn_config=SynthesisConfig(length_scale=1.0))); x = np.concatenate([c.audio_float_array for c in ch]).astype(float); h = heard(x, ch[0].sample_rate); r = difflib.SequenceMatcher(None, flat(h), flat(text)).ratio()
        if r > top[0]: top = (r, x, ch[0].sample_rate, h)
    print(f"{top[0]:.2f}  {text}  ->  {top[3].strip()}" + ("   <-- POCO CLARO, reescribe la frase" if top[0] < .85 else "")); x, sr = top[1], top[2]
    e = np.abs(x) > .01; x = x[max(0, e.argmax() - 400): len(x) - e[::-1].argmax() + 1500]; return np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=R)); threading.Thread(target=srv.serve_forever, daemon=True).start()
ENC = "-c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -r 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709".split(); ff = ["ffmpeg", "-y", "-loglevel", "error"]
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=3 if full else 1); errs = []; p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto(f"http://127.0.0.1:{srv.server_port}/kit/escenas.html"); p.wait_for_function("window.ready"); vo, cuts, parts, sheet, t = [], [], [], [], 0.0
    for j, s in enumerate(segs):
        a = say(s["voz"]); N = round((.08 + len(a) / SR + s.get("pausa", .5)) * 30); buf = np.zeros(N * SR // 30); k = int(.08 * SR); buf[k:k + len(a)] = a[:len(buf) - k]; vo.append(buf); cuts.append(t); t += N / 30
        note = "Recreación. Función en pruebas" if s.get("clip") in ("fuera", "pide", "isla", "pelota") else "Juego de fans. Sprites: PMD SpriteCollab. Voz sintética" if j == len(segs) - 1 else ""
        f = f"{T}/{j}"; p.evaluate("([t,y,n])=>text(t,y,n)", [s["texto"], s.get("y", 92), note]); p.evaluate("only('texto')"); p.screenshot(path=f + ".png", omit_background=True); p.evaluate("only('escena')")
        if "tipo" in s: p.evaluate("s=>load(s)", s)
        if not full:
            for q in (.3, .9):
                if "tipo" in s: p.evaluate("([s,i])=>draw(s,i)", [s, int(N * q)]); im = p.screenshot()
                else: im = subprocess.run(ff + ["-ss", str(min(s.get("desde", 0) + q * N / 30, 1.9)), "-i", clip(s), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True).stdout
                im = Image.open(io.BytesIO(im)).convert("RGB").resize((360, 640)); o = Image.open(f + ".png"); im.paste(o, (0, 0), o); sheet.append(im)
        elif "clip" in s: subprocess.run(ff + ["-ss", str(s.get("desde", 0)), "-i", clip(s), "-i", f + ".png", "-filter_complex", "[0:v]tpad=stop_mode=clone:stop_duration=9[a];[a][1:v]overlay=format=auto,format=yuv420p", "-frames:v", str(N), *ENC, f + ".mp4"], check=True)
        else:
            z = subprocess.Popen(ff + ["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "30", "-i", "-", "-i", f + ".png", "-filter_complex", "[0:v]scale=out_color_matrix=bt709:out_range=tv[a];[a][1:v]overlay=format=auto,format=yuv420p", "-frames:v", str(N), *ENC, f + ".mp4"], stdin=subprocess.PIPE)
            for i in range(N): p.evaluate("([s,i])=>draw(s,i)", [s, i]); z.stdin.write(p.screenshot(type="jpeg", quality=92))
            z.stdin.close(); assert z.wait() == 0
        parts.append(f + ".mp4")
    b.close(); assert not errs, errs
if not full:
    o = Image.new("RGB", (240 * 6, 427 * -(-len(sheet) // 6)))
    for i, im in enumerate(sheet): o.paste(im.resize((240, 427)), (i % 6 * 240, i // 6 * 427))
    o.save(K + "/hoja.jpg"); print(f"{t:.1f} s. Mira kit/hoja.jpg"); sys.exit()
v = np.concatenate(vo); v *= .85 / np.abs(v).max(); sf.write(T + "/v.wav", v, SR); fx = np.zeros(len(v))
for c in cuts:
    for i, hz in enumerate((784, 1047)):
        a0 = int((c + i * .06) * SR); q = np.arange(int(.3 * SR)) / SR; w = (.1 * np.sin(2 * np.pi * hz * q) * np.exp(-q * 12))[:len(fx) - a0]; fx[a0:a0 + len(w)] += w
sf.write(T + "/e.wav", fx, SR); open(T + "/l.txt", "w").writelines(f"file '{x}'\n" for x in parts); os.makedirs(R + "/videos", exist_ok=True); d = len(v) / SR
subprocess.run(ff + ["-f", "concat", "-safe", "0", "-i", T + "/l.txt", "-i", T + "/v.wav", "-ss", str(sum(map(ord, name)) % 12 * 3.81), "-t", str(d), "-i", K + "/musica.m4a", "-i", T + "/e.wav", "-filter_complex",
  f"[1:a]aformat=channel_layouts=stereo,asplit[v][k];[2:a]aformat=channel_layouts=stereo,volume=.55,afade=t=out:st={d - .8}:d=0.8[m];[m][k]sidechaincompress=threshold=.03:ratio=6:attack=15:release=350[d];[3:a]aformat=channel_layouts=stereo[e];[v][d][e]amix=inputs=3:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=9,aresample=44100[a]",
  "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", f"{R}/videos/{name}.mp4"], check=True); print(f"videos/{name}.mp4  {d:.1f} s")
