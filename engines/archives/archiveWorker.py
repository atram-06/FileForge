import sys
import os
import json
import zipfile
import tarfile

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def create_archive(input_paths, output_path, archive_type="zip"):
    send_progress(10, f"Creating {archive_type.upper()} archive from {len(input_paths)} item(s)...")

    if archive_type == "zip" or output_path.endswith('.zip'):
        with zipfile.ZipFile(output_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zipf:
            for idx, p in enumerate(input_paths):
                if os.path.isfile(p):
                    zipf.write(p, os.path.basename(p))
                elif os.path.isdir(p):
                    for root, _, files in os.walk(p):
                        for file in files:
                            full_path = os.path.join(root, file)
                            rel_path = os.path.relpath(full_path, os.path.dirname(p))
                            zipf.write(full_path, rel_path)
                pct = 10 + int((idx + 1) / len(input_paths) * 80)
                send_progress(pct, f"Archived {os.path.basename(p)}")

    elif archive_type in ["tar", "tar.gz", "gz"] or output_path.endswith('.tar.gz') or output_path.endswith('.tar'):
        mode = "w:gz" if (output_path.endswith('.gz') or archive_type in ["tar.gz", "gz"]) else "w"
        with tarfile.open(output_path, mode) as tarf:
            for idx, p in enumerate(input_paths):
                tarf.add(p, arcname=os.path.basename(p))
                pct = 10 + int((idx + 1) / len(input_paths) * 80)
                send_progress(pct, f"Archived {os.path.basename(p)}")
    else:
        raise ValueError(f"Unsupported archive format: {archive_type}")

    send_progress(100, f"Archive created successfully: {os.path.basename(output_path)}")
    return output_path

def safe_extract_archive(archive_path, output_dir, max_uncompressed_bytes=1024 * 1024 * 1024):
    send_progress(10, f"Validating archive {os.path.basename(archive_path)}...")
    os.makedirs(output_dir, exist_ok=True)
    real_out_dir = os.path.realpath(output_dir)
    extracted_bytes = 0

    if zipfile.is_zipfile(archive_path):
        with zipfile.ZipFile(archive_path, 'r') as zipf:
            infolist = zipf.infolist()
            total = len(infolist)
            
            # Defense against Zip Bomb and Path Traversal
            for idx, info in enumerate(infolist):
                extracted_bytes += info.file_size
                if extracted_bytes > max_uncompressed_bytes:
                    raise ValueError("Archive exceeds maximum permitted decompression limit (zip bomb defense)")
                
                target_path = os.path.realpath(os.path.join(output_dir, info.filename))
                if not target_path.startswith(real_out_dir):
                    raise ValueError(f"Path traversal detected in archive member: {info.filename}")
                
                zipf.extract(info, output_dir)
                pct = 10 + int((idx + 1) / total * 85)
                send_progress(pct, f"Extracted {info.filename}")

    elif tarfile.is_tarfile(archive_path):
        with tarfile.open(archive_path, 'r:*') as tarf:
            members = tarf.getmembers()
            total = len(members)

            for idx, member in enumerate(members):
                extracted_bytes += member.size
                if extracted_bytes > max_uncompressed_bytes:
                    raise ValueError("Archive exceeds maximum permitted decompression limit")
                
                target_path = os.path.realpath(os.path.join(output_dir, member.name))
                if not target_path.startswith(real_out_dir):
                    raise ValueError(f"Path traversal detected in archive member: {member.name}")
                
                tarf.extract(member, output_dir)
                pct = 10 + int((idx + 1) / total * 85)
                send_progress(pct, f"Extracted {member.name}")
    else:
        raise ValueError(f"Unrecognized or unsupported archive file: {archive_path}")

    send_progress(100, "Archive safe extraction complete")
    return output_dir

def main():
    if len(sys.argv) < 3:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "create":
            raw_paths = sys.argv[2]
            try:
                paths = json.loads(raw_paths)
            except:
                paths = [p.strip().strip('"').strip("'") for p in raw_paths.replace('[', '').replace(']', '').split(',') if p.strip()]
            output_file = sys.argv[3]
            archive_type = sys.argv[4] if len(sys.argv) > 4 else "zip"
            create_archive(paths, output_file, archive_type)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "extract":
            archive_path = sys.argv[2]
            output_dir = sys.argv[3]
            safe_extract_archive(archive_path, output_dir)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_dir})}")

        else:
            print(json.dumps({"success": False, "error": f"Unknown action: {action}"}))
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)

if __name__ == "__main__":
    main()
