import sys
import os
import json
import re
import subprocess
import imageio_ffmpeg


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def get_ffmpeg():
    return imageio_ffmpeg.get_ffmpeg_exe()


def probe_duration_seconds(ffmpeg_exe, input_path):
    """Extract media duration using ffmpeg -i stderr output."""
    proc = subprocess.run([ffmpeg_exe, "-i", input_path], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    return None


def parse_time_to_seconds(t_str):
    parts = str(t_str).strip().split(":")
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    if len(parts) == 2:
        return int(parts[0]) * 60 + float(parts[1])
    return float(parts[0])


def run_ffmpeg_with_progress(cmd, total_duration_sec, stage_label):
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
        universal_newlines=True
    )

    stderr_tail = []
    for line in proc.stderr:
        stderr_tail.append(line)
        if len(stderr_tail) > 30:
            stderr_tail.pop(0)
        if total_duration_sec and total_duration_sec > 0:
            m = re.search(r"time=(\d+):(\d+):(\d+(?:\.\d+)?)", line)
            if m:
                cur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
                pct = min(96, max(15, 15 + int((cur / total_duration_sec) * 80)))
                send_progress(pct, f"{stage_label} ({int((cur / total_duration_sec) * 100)}%)")

    rc = proc.wait()
    if rc != 0:
        err_text = "".join(stderr_tail).strip()
        if "Unknown encoder" in err_text or "Invalid argument" in err_text or "does not contain any stream" in err_text:
            raise RuntimeError(f"Unsupported codec or invalid media stream: {err_text[-350:]}")
        raise RuntimeError(f"FFmpeg failed (exit {rc}): {err_text[-350:]}")


def convert_media(input_path, output_path, action, options=None):
    options = options or {}
    ffmpeg_exe = get_ffmpeg()
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input media file not found: {input_path}")

    send_progress(8, f"Analyzing media file for {action}...")
    duration_sec = probe_duration_seconds(ffmpeg_exe, input_path)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    cmd = [ffmpeg_exe, "-y"]

    start_time = options.get("startTime")
    end_time = options.get("endTime")
    if start_time:
        cmd.extend(["-ss", str(start_time)])

    cmd.extend(["-i", input_path])

    # Optional secondary audio input for merge_av
    audio_path = options.get("audioPath")
    if action == "merge_av":
        if not audio_path or not os.path.exists(str(audio_path)):
            raise ValueError("A valid audioPath is required to merge video and audio")
        cmd.extend(["-i", str(audio_path), "-c:v", "copy", "-c:a", "aac", "-map", "0:v:0", "-map", "1:a:0", "-shortest", output_path])
        send_progress(25, "Merging video and audio tracks...")
        run_ffmpeg_with_progress(cmd, duration_sec, "Merging A/V streams")
        send_progress(100, "Video and audio merge complete")
        return output_path

    if end_time and start_time:
        try:
            dur = parse_time_to_seconds(end_time) - parse_time_to_seconds(start_time)
            if dur <= 0:
                raise ValueError("End time must be greater than start time")
            cmd.extend(["-t", str(dur)])
            duration_sec = dur
        except ValueError:
            raise
    elif end_time:
        cmd.extend(["-to", str(end_time)])

    if action == "extract_thumbnail":
        default_ts = "00:00:00" if (duration_sec is None or duration_sec < 1.5) else "00:00:01"
        ts = str(options.get("timestamp") or default_ts)
        thumb_cmd = [ffmpeg_exe, "-y", "-ss", ts, "-i", input_path, "-vframes", "1", "-q:v", "2", output_path]
        run_ffmpeg_with_progress(thumb_cmd, None, "Extracting video thumbnail")
        if not os.path.exists(output_path):
            raise RuntimeError("No video frame could be extracted at the specified timestamp")
        send_progress(100, "Thumbnail extracted")
        return output_path

    resolution = options.get("resolution")  # e.g. "1280x720" or "1280:-2"
    vf_filters = []
    if resolution and "x" in str(resolution):
        w, h = str(resolution).lower().split("x", 1)
        vf_filters.append(f"scale={w}:{h}")

    if action == "video_to_gif":
        vf_filters.insert(0, "fps=10,scale=480:-1:flags=lanczos")
        cmd.extend(["-vf", vf_filters[0], output_path])
        stage_label = "Generating animated GIF"

    elif action == "gif_to_video":
        cmd.extend(["-movflags", "faststart", "-pix_fmt", "yuv420p", "-c:v", "libx264", output_path])
        stage_label = "Encoding GIF to video"

    elif action == "extract_audio":
        ext = os.path.splitext(output_path)[1].lower()
        bitrate = str(options.get("audioBitrate", "192k"))
        cmd.extend(["-vn"])
        if ext == ".wav":
            cmd.extend(["-c:a", "pcm_s16le", output_path])
        elif ext == ".flac":
            cmd.extend(["-c:a", "flac", output_path])
        elif ext == ".ogg":
            cmd.extend(["-c:a", "libvorbis", "-b:a", bitrate, output_path])
        elif ext == ".aac":
            cmd.extend(["-c:a", "aac", "-b:a", bitrate, output_path])
        else:
            cmd.extend(["-c:a", "libmp3lame", "-b:a", bitrate, output_path])
        stage_label = "Extracting audio track"

    elif action in ("video_compress", "video_transcode"):
        crf = str(options.get("crf", 28 if action == "video_compress" else 23))
        ext = os.path.splitext(output_path)[1].lower()
        if vf_filters:
            cmd.extend(["-vf", ",".join(vf_filters)])
        if ext == ".webm":
            cmd.extend(["-c:v", "libvpx", "-b:v", str(options.get("videoBitrate", "1M")), "-c:a", "libvorbis", output_path])
        else:
            v_bitrate = options.get("videoBitrate")
            cmd.extend(["-c:v", "libx264", "-crf", crf, "-preset", "medium"])
            if v_bitrate:
                cmd.extend(["-b:v", str(v_bitrate)])
            cmd.extend(["-c:a", "aac", "-b:a", str(options.get("audioBitrate", "128k")), output_path])
        stage_label = "Encoding video stream"

    elif action in ("audio_convert", "audio_compress", "audio_normalize"):
        ext = os.path.splitext(output_path)[1].lower()
        bitrate = str(options.get("audioBitrate", "128k" if action == "audio_compress" else "192k"))
        if action == "audio_normalize" or options.get("normalize"):
            cmd.extend(["-af", "loudnorm"])
        elif options.get("volume"):
            cmd.extend(["-af", f"volume={options['volume']}"])

        if ext == ".mp3":
            cmd.extend(["-c:a", "libmp3lame", "-b:a", bitrate, output_path])
        elif ext == ".wav":
            cmd.extend(["-c:a", "pcm_s16le", output_path])
        elif ext == ".flac":
            cmd.extend(["-c:a", "flac", output_path])
        elif ext == ".aac" or ext == ".m4a":
            cmd.extend(["-c:a", "aac", "-b:a", bitrate, output_path])
        elif ext == ".ogg":
            cmd.extend(["-c:a", "libvorbis", "-b:a", bitrate, output_path])
        else:
            cmd.extend([output_path])
        stage_label = "Transcoding audio stream"

    else:
        if vf_filters:
            cmd.extend(["-vf", ",".join(vf_filters)])
        cmd.extend([output_path])
        stage_label = "Processing media stream"

    send_progress(15, f"{stage_label}...")
    run_ffmpeg_with_progress(cmd, duration_sec, stage_label)
    send_progress(100, "Media processing complete")
    return output_path


def main():
    if len(sys.argv) < 4:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    input_file = sys.argv[2]
    output_file = sys.argv[3]
    options_json = sys.argv[4] if len(sys.argv) > 4 else "{}"

    try:
        options = json.loads(options_json)
    except Exception:
        options = {}

    try:
        out_path = convert_media(input_file, output_file, action, options)
        size = os.path.getsize(out_path)
        print(f"RESULT:{json.dumps({'success': True, 'outputPath': out_path, 'outputSize': size})}")
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
