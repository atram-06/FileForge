import sys
import os
import json
import subprocess
import imageio_ffmpeg

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def get_ffmpeg():
    return imageio_ffmpeg.get_ffmpeg_exe()

def convert_media(input_path, output_path, action, options=None):
    ffmpeg_exe = get_ffmpeg()
    send_progress(10, f"Initializing FFmpeg engine for {action}...")
    
    cmd = [ffmpeg_exe, "-y", "-i", input_path]

    if action == "video_to_gif":
        send_progress(30, "Generating animated GIF with Lanczos scaling...")
        cmd.extend(["-vf", "fps=10,scale=480:-1:flags=lanczos", output_path])
    
    elif action == "gif_to_video":
        send_progress(30, "Encoding GIF to MP4 (yuv420p)...")
        cmd.extend(["-movflags", "faststart", "-pix_fmt", "yuv420p", "-c:v", "libx264", output_path])

    elif action == "extract_audio":
        send_progress(30, "Extracting audio track from video container...")
        cmd.extend(["-vn", "-c:a", "libmp3lame", "-q:a", "2", output_path])

    elif action == "video_compress":
        send_progress(30, "Applying H.264 compression...")
        crf = str(options.get("crf", 28)) if options else "28"
        cmd.extend(["-c:v", "libx264", "-crf", crf, "-preset", "medium", "-c:a", "aac", "-b:a", "128k", output_path])

    elif action == "audio_convert":
        send_progress(30, "Transcoding audio stream...")
        ext = os.path.splitext(output_path)[1].lower()
        if ext == ".mp3":
            cmd.extend(["-c:a", "libmp3lame", "-b:a", "192k", output_path])
        elif ext == ".wav":
            cmd.extend(["-c:a", "pcm_s16le", output_path])
        elif ext == ".flac":
            cmd.extend(["-c:a", "flac", output_path])
        elif ext == ".aac":
            cmd.extend(["-c:a", "aac", "-b:a", "192k", output_path])
        elif ext == ".ogg":
            cmd.extend(["-c:a", "libvorbis", "-q:a", "5", output_path])
        else:
            cmd.extend([output_path])

    elif action == "audio_volume":
        vol = str(options.get("volume", 1.5)) if options else "1.5"
        send_progress(30, f"Adjusting audio volume by {vol}x...")
        cmd.extend(["-filter:a", f"volume={vol}", output_path])

    else:
        # Default video transcode
        send_progress(30, f"Transcoding container to {output_path}...")
        cmd.extend([output_path])

    send_progress(60, "Running media stream encoding...")
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg failed with code {proc.returncode}: {proc.stderr[-300:]}")

    send_progress(100, "Media processing complete")
    return output_path

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    action = sys.argv[1].lower()
    input_file = sys.argv[2]
    output_file = sys.argv[3]
    options_json = sys.argv[4] if len(sys.argv) > 4 else "{}"

    try:
        options = json.loads(options_json)
    except:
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
