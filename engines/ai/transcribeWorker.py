import sys
import os
import json
import glob
import tempfile
import subprocess
import imageio_ffmpeg


def send_progress(pct, stage):
    print(f"PROGRESS:{json.dumps({'progress': pct, 'stage': stage})}", flush=True)


def find_local_whisper_models(custom_models_dir=""):
    candidates = [os.path.expanduser("~/.cache/whisper")]
    if custom_models_dir:
        candidates.append(os.path.join(custom_models_dir, "whisper"))
        candidates.append(custom_models_dir)
    found = {}
    for d in candidates:
        if not os.path.isdir(d):
            continue
        for pt in glob.glob(os.path.join(d, "*.pt")):
            name = os.path.splitext(os.path.basename(pt))[0]
            found[name] = {
                "name": name,
                "path": pt,
                "sizeBytes": os.path.getsize(pt)
            }
    return found


def format_timestamp(seconds, srt=True):
    ms = int(round(max(0.0, float(seconds)) * 1000))
    hours = ms // 3600000
    ms %= 3600000
    minutes = ms // 60000
    ms %= 60000
    secs = ms // 1000
    rem_ms = ms % 1000
    sep = "," if srt else "."
    return f"{hours:02d}:{minutes:02d}:{secs:02d}{sep}{rem_ms:03d}"


def build_srt(segments):
    lines = []
    for i, seg in enumerate(segments, start=1):
        lines.append(str(i))
        lines.append(f"{format_timestamp(seg['start'], True)} --> {format_timestamp(seg['end'], True)}")
        lines.append(seg["text"].strip())
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def build_vtt(segments):
    lines = ["WEBVTT", ""]
    for seg in segments:
        lines.append(f"{format_timestamp(seg['start'], False)} --> {format_timestamp(seg['end'], False)}")
        lines.append(seg["text"].strip())
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def transcribe_media(input_path, output_path, fmt="srt", model_name="base", language=None, custom_models_dir=""):
    models = find_local_whisper_models(custom_models_dir)
    if not models:
        raise RuntimeError(
            "No local Whisper model weights found (~/.cache/whisper/*.pt or FileForge models folder). "
            "Download/import a local Whisper .pt model before offline transcription."
        )

    chosen_model = model_name if model_name in models else next(iter(models.keys()))
    model_path = models[chosen_model]["path"]

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.dirname(ffmpeg_exe)
    os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")

    # Pre-convert media (video or compressed audio) to 16kHz mono PCM WAV via static FFmpeg
    fd, tmp_wav = tempfile.mkstemp(suffix=".wav")
    os.close(fd)

    try:
        send_progress(15, f"Extracting 16kHz mono audio track via local FFmpeg...")
        conv = subprocess.run(
            [ffmpeg_exe, "-y", "-i", input_path, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", tmp_wav],
            capture_output=True,
            text=True,
            timeout=300
        )
        if conv.returncode != 0 or not os.path.exists(tmp_wav) or os.path.getsize(tmp_wav) < 100:
            raise RuntimeError(f"Failed to decode audio from media: {conv.stderr.strip()}")

        send_progress(35, f"Loading offline Whisper ({chosen_model}) model...")
        import wave
        import numpy as np
        import torch
        import whisper

        with wave.open(tmp_wav, "rb") as wf:
            raw_frames = wf.readframes(wf.getnframes())
        audio_np = np.frombuffer(raw_frames, dtype=np.int16).astype(np.float32) / 32768.0

        device = "cuda" if torch.cuda.is_available() else "cpu"
        model = whisper.load_model(model_path, device=device)

        send_progress(55, "Running local speech-to-text transcription...")
        decode_opts = {"fp16": False}
        if language and language != "auto":
            decode_opts["language"] = language

        result = model.transcribe(audio_np, **decode_opts)
        raw_segments = result.get("segments", []) or []
        segments = [
            {
                "start": round(float(s["start"]), 2),
                "end": round(float(s["end"]), 2),
                "text": str(s["text"]).strip()
            }
            for s in raw_segments
            if str(s.get("text", "")).strip()
        ]
        full_text = str(result.get("text", "")).strip()

        fmt_lower = fmt.lower()
        if fmt_lower == "srt":
            out_content = build_srt(segments) if segments else (f"1\n00:00:00,000 --> 00:00:02,000\n{full_text or '[No speech detected]'}\n")
        elif fmt_lower == "vtt":
            out_content = build_vtt(segments) if segments else (f"WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n{full_text or '[No speech detected]'}\n")
        else:
            lines = [f"[{format_timestamp(s['start'], False)}] {s['text']}" for s in segments]
            out_content = ("\n".join(lines) if lines else full_text) + "\n"

        os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(out_content)

        send_progress(100, f"Offline transcription complete ({fmt_lower.upper()})")
        return {
            "success": True,
            "outputPath": output_path,
            "outputSize": os.path.getsize(output_path),
            "modelUsed": chosen_model,
            "languageDetected": result.get("language", language or "unknown"),
            "text": full_text,
            "segments": segments,
            "formattedOutput": out_content
        }
    finally:
        if os.path.exists(tmp_wav):
            try:
                os.remove(tmp_wav)
            except OSError:
                pass


def main():
    if len(sys.argv) < 2:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    try:
        if action == "probe":
            custom_dir = sys.argv[2] if len(sys.argv) > 2 else ""
            models = find_local_whisper_models(custom_dir)
            print(f"RESULT:{json.dumps({'success': True, 'models': list(models.values()), 'ffmpegAvailable': bool(imageio_ffmpeg.get_ffmpeg_exe())})}")
            return

        if action == "transcribe":
            input_path = sys.argv[2]
            output_path = sys.argv[3]
            fmt = sys.argv[4] if len(sys.argv) > 4 else "srt"
            model_name = sys.argv[5] if len(sys.argv) > 5 else "base"
            lang = sys.argv[6] if len(sys.argv) > 6 else "auto"
            custom_dir = sys.argv[7] if len(sys.argv) > 7 else ""
            res = transcribe_media(input_path, output_path, fmt, model_name, lang, custom_dir)
            print(f"RESULT:{json.dumps(res)}")
            return

        raise ValueError(f"Unsupported Transcribe action: {action}")
    except Exception as exc:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(exc)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
