import sys
import os
import json
import gzip
import shutil
import zipfile
import tarfile


MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024  # 1 GB default limit
MAX_ENTRY_COUNT = 50000
MAX_BOMB_RATIO = 100


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def is_safe_member_path(output_dir, member_name):
    """Strict path traversal protection using commonpath and segment validation."""
    if not member_name:
        return False, ""
    normalized = member_name.replace("\\", "/")
    if normalized.startswith("/") or (len(normalized) >= 2 and normalized[1] == ":"):
        return False, ""
    parts = [p for p in normalized.split("/") if p]
    if any(p == ".." for p in parts):
        return False, ""

    real_out_dir = os.path.realpath(output_dir)
    target_path = os.path.realpath(os.path.join(real_out_dir, *parts))
    try:
        common = os.path.commonpath([real_out_dir, target_path])
    except ValueError:
        return False, ""

    if common != real_out_dir:
        return False, ""
    return True, target_path


def create_archive(input_paths, output_path, archive_type="zip", compression_level=6):
    if not input_paths:
        raise ValueError("No input files provided for archiving")
    level = max(0, min(9, int(compression_level)))
    send_progress(10, f"Creating {archive_type.upper()} archive from {len(input_paths)} item(s)...")
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    lower_out = output_path.lower()
    atype = archive_type.lower()

    if atype == "zip" or lower_out.endswith(".zip"):
        comp_mode = zipfile.ZIP_STORED if level == 0 else zipfile.ZIP_DEFLATED
        with zipfile.ZipFile(output_path, "w", comp_mode, compresslevel=level if level > 0 else None) as zipf:
            for idx, p in enumerate(input_paths):
                if not os.path.exists(p):
                    raise FileNotFoundError(f"Input path not found: {p}")
                if os.path.isfile(p):
                    zipf.write(p, os.path.basename(p))
                elif os.path.isdir(p):
                    for root, _, files in os.walk(p):
                        for file in files:
                            full_path = os.path.join(root, file)
                            rel_path = os.path.relpath(full_path, os.path.dirname(p))
                            zipf.write(full_path, rel_path)
                send_progress(10 + int((idx + 1) / len(input_paths) * 80), f"Archived {os.path.basename(p)}")

    elif atype == "gz" and len(input_paths) == 1 and os.path.isfile(input_paths[0]) and not lower_out.endswith(".tar.gz"):
        with open(input_paths[0], "rb") as f_in:
            with gzip.open(output_path, "wb", compresslevel=max(1, level)) as f_out:
                shutil.copyfileobj(f_in, f_out)
        send_progress(90, f"Compressed {os.path.basename(input_paths[0])}")

    elif atype in ("tar", "tar.gz", "tgz", "gz") or lower_out.endswith(".tar.gz") or lower_out.endswith(".tgz") or lower_out.endswith(".tar"):
        is_gz = lower_out.endswith(".gz") or lower_out.endswith(".tgz") or atype in ("tar.gz", "tgz", "gz")
        mode = "w:gz" if is_gz else "w"
        kwargs = {"compresslevel": max(1, level)} if is_gz else {}
        with tarfile.open(output_path, mode, **kwargs) as tarf:
            for idx, p in enumerate(input_paths):
                if not os.path.exists(p):
                    raise FileNotFoundError(f"Input path not found: {p}")
                tarf.add(p, arcname=os.path.basename(p))
                send_progress(10 + int((idx + 1) / len(input_paths) * 80), f"Archived {os.path.basename(p)}")
    else:
        raise ValueError(f"Unsupported archive format: {archive_type}")

    send_progress(100, f"Archive created successfully: {os.path.basename(output_path)}")
    return output_path


def list_archive(archive_path):
    if not os.path.exists(archive_path):
        raise FileNotFoundError(f"Archive not found: {archive_path}")

    entries = []
    if zipfile.is_zipfile(archive_path):
        with zipfile.ZipFile(archive_path, "r") as zipf:
            for info in zipf.infolist():
                entries.append({
                    "name": info.filename,
                    "size": info.file_size,
                    "compressedSize": info.compress_size,
                    "isDir": info.is_dir()
                })
    elif tarfile.is_tarfile(archive_path):
        with tarfile.open(archive_path, "r:*") as tarf:
            for member in tarf.getmembers():
                entries.append({
                    "name": member.name,
                    "size": member.size,
                    "compressedSize": member.size,
                    "isDir": member.isdir()
                })
    elif archive_path.lower().endswith(".gz"):
        base = os.path.splitext(os.path.basename(archive_path))[0] or "extracted_file"
        entries.append({
            "name": base,
            "size": os.path.getsize(archive_path),
            "compressedSize": os.path.getsize(archive_path),
            "isDir": False
        })
    else:
        raise ValueError("Unsupported or corrupted archive format")

    return entries


def safe_extract_archive(archive_path, output_dir, selected_entries=None, max_uncompressed_bytes=MAX_UNCOMPRESSED_BYTES):
    if not os.path.exists(archive_path):
        raise FileNotFoundError(f"Archive not found: {archive_path}")

    send_progress(10, f"Validating archive {os.path.basename(archive_path)}...")
    os.makedirs(output_dir, exist_ok=True)
    selected_set = set(selected_entries) if selected_entries else None
    extracted_bytes = 0
    out_files = []

    try:
        if zipfile.is_zipfile(archive_path):
            with zipfile.ZipFile(archive_path, "r") as zipf:
                infolist = zipf.infolist()
                if len(infolist) > MAX_ENTRY_COUNT:
                    raise ValueError(f"Archive exceeds maximum entry count ({MAX_ENTRY_COUNT})")

                targets = [i for i in infolist if selected_set is None or i.filename in selected_set]
                total = max(1, len(targets))

                for idx, info in enumerate(targets):
                    if info.compress_size > 0 and info.file_size > 50 * 1024 * 1024:
                        if (info.file_size / info.compress_size) > MAX_BOMB_RATIO:
                            raise ValueError(f"Suspicious compression ratio detected in '{info.filename}' (zip bomb defense)")

                    extracted_bytes += info.file_size
                    if extracted_bytes > max_uncompressed_bytes:
                        raise ValueError("Archive exceeds maximum permitted decompression limit (zip bomb defense)")

                    safe, target_path = is_safe_member_path(output_dir, info.filename)
                    if not safe:
                        raise ValueError(f"Path traversal detected in archive member: {info.filename}")

                    if info.is_dir():
                        os.makedirs(target_path, exist_ok=True)
                    else:
                        os.makedirs(os.path.dirname(target_path), exist_ok=True)
                        with zipf.open(info, "r") as src, open(target_path, "wb") as dst:
                            written = 0
                            while True:
                                chunk = src.read(65536)
                                if not chunk:
                                    break
                                written += len(chunk)
                                if written > max_uncompressed_bytes:
                                    raise ValueError("Decompressed stream exceeded maximum size limit (zip bomb defense)")
                                dst.write(chunk)
                        out_files.append(target_path)

                    send_progress(10 + int((idx + 1) / total * 85), f"Extracted {info.filename}")

        elif tarfile.is_tarfile(archive_path):
            with tarfile.open(archive_path, "r:*") as tarf:
                members = tarf.getmembers()
                if len(members) > MAX_ENTRY_COUNT:
                    raise ValueError(f"Archive exceeds maximum entry count ({MAX_ENTRY_COUNT})")

                targets = [m for m in members if selected_set is None or m.name in selected_set]
                total = max(1, len(targets))

                for idx, member in enumerate(targets):
                    if member.issym() or member.islnk():
                        raise ValueError(f"Symlink/hardlink blocked for security in archive member: {member.name}")

                    extracted_bytes += member.size
                    if extracted_bytes > max_uncompressed_bytes:
                        raise ValueError("Archive exceeds maximum permitted decompression limit (archive bomb defense)")

                    safe, target_path = is_safe_member_path(output_dir, member.name)
                    if not safe:
                        raise ValueError(f"Path traversal detected in archive member: {member.name}")

                    if member.isdir():
                        os.makedirs(target_path, exist_ok=True)
                    elif member.isfile():
                        os.makedirs(os.path.dirname(target_path), exist_ok=True)
                        src = tarf.extractfile(member)
                        if src is not None:
                            with src, open(target_path, "wb") as dst:
                                shutil.copyfileobj(src, dst)
                            out_files.append(target_path)

                    send_progress(10 + int((idx + 1) / total * 85), f"Extracted {member.name}")

        elif archive_path.lower().endswith(".gz"):
            out_name = os.path.splitext(os.path.basename(archive_path))[0] or "decompressed.bin"
            safe, target_path = is_safe_member_path(output_dir, out_name)
            if not safe:
                raise ValueError("Invalid output filename for GZ extraction")
            with gzip.open(archive_path, "rb") as f_in, open(target_path, "wb") as f_out:
                written = 0
                while True:
                    chunk = f_in.read(65536)
                    if not chunk:
                        break
                    written += len(chunk)
                    if written > max_uncompressed_bytes:
                        raise ValueError("GZ stream exceeded maximum permitted decompression limit")
                    f_out.write(chunk)
            out_files.append(target_path)
            send_progress(95, f"Extracted {out_name}")

        else:
            raise ValueError(f"Unrecognized, corrupted, or unsupported archive format: {os.path.basename(archive_path)}")

    except (zipfile.BadZipFile, tarfile.TarError, EOFError, OSError) as err:
        if isinstance(err, ValueError):
            raise
        raise ValueError(f"Corrupted or unreadable archive: {err}")

    send_progress(100, "Archive safe extraction complete")
    return out_files


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "list":
            entries = list_archive(sys.argv[2])
            print(f"RESULT:{json.dumps({'success': True, 'entries': entries})}")

        elif action == "create":
            raw_paths = sys.argv[2]
            try:
                paths = json.loads(raw_paths)
            except Exception:
                paths = [p.strip().strip('"').strip("'") for p in raw_paths.replace("[", "").replace("]", "").split(",") if p.strip()]
            output_file = sys.argv[3]
            archive_type = sys.argv[4] if len(sys.argv) > 4 else "zip"
            level = int(sys.argv[5]) if len(sys.argv) > 5 else 6
            create_archive(paths, output_file, archive_type, level)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "extract":
            archive_path = sys.argv[2]
            output_dir = sys.argv[3]
            selected = json.loads(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] else None
            out_files = safe_extract_archive(archive_path, output_dir, selected)
            total_size = sum(os.path.getsize(f) for f in out_files if os.path.exists(f))
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_dir, 'outputFiles': out_files, 'outputSize': total_size})}")

        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown action: {action}'})}")
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
