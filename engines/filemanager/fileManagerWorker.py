import sys
import os
import re
import json
import shutil
import hashlib
from datetime import datetime
from PIL import Image


IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif", ".gif"}
CATEGORY_MAP = {
    "Documents": {".pdf", ".docx", ".doc", ".txt", ".md", ".rtf", ".odt", ".xlsx", ".xls", ".csv", ".pptx", ".ppt", ".html"},
    "Images": IMAGE_EXTS | {".svg", ".ico", ".heic"},
    "Audio": {".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a"},
    "Video": {".mp4", ".mkv", ".avi", ".webm", ".mov"},
    "Archives": {".zip", ".tar", ".gz", ".tgz", ".7z", ".rar"},
    "Code": {".json", ".xml", ".yaml", ".yml", ".js", ".ts", ".tsx", ".py", ".java", ".c", ".cpp", ".rs", ".go", ".css", ".sql"},
}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


def dhash_image(path, hash_size=8):
    with Image.open(path) as img:
        gray = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
        pixels = list(gray.getdata())
        bits = []
        for row in range(hash_size):
            offset = row * (hash_size + 1)
            for col in range(hash_size):
                bits.append(1 if pixels[offset + col] > pixels[offset + col + 1] else 0)
        val = 0
        for b in bits:
            val = (val << 1) | b
        return val


def hamming_dist(h1, h2):
    return (h1 ^ h2).bit_count()


def find_duplicate_files(root_dir):
    if not os.path.isdir(root_dir):
        raise ValueError(f"Directory does not exist: {root_dir}")

    size_groups = {}
    total_scanned = 0
    for dirpath, _, filenames in os.walk(root_dir):
        for fname in filenames:
            fpath = os.path.join(dirpath, fname)
            try:
                sz = os.path.getsize(fpath)
                total_scanned += 1
                size_groups.setdefault(sz, []).append(fpath)
            except OSError:
                continue

    hash_groups = {}
    for sz, paths in size_groups.items():
        if len(paths) < 2 or sz == 0:
            continue
        for p in paths:
            try:
                digest = sha256_file(p)
                hash_groups.setdefault((digest, sz), []).append(p)
            except OSError:
                continue

    duplicates = []
    wasted_bytes = 0
    for (digest, sz), paths in hash_groups.items():
        if len(paths) > 1:
            wasted_bytes += sz * (len(paths) - 1)
            duplicates.append({
                "hash": digest,
                "sizeBytes": sz,
                "files": sorted(paths),
            })

    duplicates.sort(key=lambda g: g["sizeBytes"] * (len(g["files"]) - 1), reverse=True)
    return {"totalScanned": total_scanned, "groups": duplicates, "wastedBytes": wasted_bytes}


def find_duplicate_images(root_dir, max_distance=5):
    if not os.path.isdir(root_dir):
        raise ValueError(f"Directory does not exist: {root_dir}")

    items = []
    for dirpath, _, filenames in os.walk(root_dir):
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext not in IMAGE_EXTS:
                continue
            fpath = os.path.join(dirpath, fname)
            try:
                dh = dhash_image(fpath)
                items.append({"path": fpath, "sizeBytes": os.path.getsize(fpath), "dhash": dh})
            except Exception:
                continue

    visited = set()
    groups = []
    for i in range(len(items)):
        if i in visited:
            continue
        cluster = [items[i]]
        visited.add(i)
        for j in range(i + 1, len(items)):
            if j in visited:
                continue
            if hamming_dist(items[i]["dhash"], items[j]["dhash"]) <= max_distance:
                cluster.append(items[j])
                visited.add(j)
        if len(cluster) > 1:
            groups.append({
                "dhash": hex(items[i]["dhash"]),
                "files": [
                    {"path": c["path"], "sizeBytes": c["sizeBytes"]}
                    for c in cluster
                ],
            })

    return {"totalImages": len(items), "groups": groups}


def analyze_storage(root_dir):
    if not os.path.isdir(root_dir):
        raise ValueError(f"Directory does not exist: {root_dir}")

    categories = {k: {"category": k, "count": 0, "sizeBytes": 0} for k in list(CATEGORY_MAP.keys()) + ["Other"]}
    all_files = []
    total_bytes = 0

    for dirpath, _, filenames in os.walk(root_dir):
        for fname in filenames:
            fpath = os.path.join(dirpath, fname)
            try:
                sz = os.path.getsize(fpath)
            except OSError:
                continue
            ext = os.path.splitext(fname)[1].lower()
            matched_cat = "Other"
            for cat, exts in CATEGORY_MAP.items():
                if ext in exts:
                    matched_cat = cat
                    break
            categories[matched_cat]["count"] += 1
            categories[matched_cat]["sizeBytes"] += sz
            total_bytes += sz
            all_files.append({"name": fname, "path": fpath, "sizeBytes": sz, "category": matched_cat})

    all_files.sort(key=lambda x: x["sizeBytes"], reverse=True)
    return {
        "rootDir": root_dir,
        "totalFiles": len(all_files),
        "totalBytes": total_bytes,
        "categories": [v for v in categories.values() if v["count"] > 0],
        "largestFiles": all_files[:20],
    }


def bulk_rename(root_dir, options):
    if not os.path.isdir(root_dir):
        raise ValueError(f"Directory does not exist: {root_dir}")

    prefix = str(options.get("prefix", ""))
    suffix = str(options.get("suffix", ""))
    find_str = str(options.get("find", ""))
    replace_str = str(options.get("replace", ""))
    use_regex = bool(options.get("useRegex", False))
    ext_filter = str(options.get("extensionFilter", "")).strip().lower().lstrip(".")
    dry_run = bool(options.get("dryRun", True))

    entries = sorted(
        [f for f in os.listdir(root_dir) if os.path.isfile(os.path.join(root_dir, f))]
    )
    plan = []
    counter = 1

    for fname in entries:
        stem, ext = os.path.splitext(fname)
        if ext_filter and ext.lstrip(".").lower() != ext_filter:
            continue

        new_stem = stem
        if find_str:
            if use_regex:
                new_stem = re.sub(find_str, replace_str, new_stem)
            else:
                new_stem = new_stem.replace(find_str, replace_str)

        new_stem = f"{prefix}{new_stem}{suffix}".replace("{n}", str(counter).zfill(3))
        counter += 1
        new_name = f"{new_stem}{ext}"
        if new_name != fname:
            old_path = os.path.join(root_dir, fname)
            new_path = os.path.join(root_dir, new_name)
            plan.append({"oldName": fname, "newName": new_name, "oldPath": old_path, "newPath": new_path})

    renamed_count = 0
    if not dry_run:
        for item in plan:
            if not os.path.exists(item["newPath"]):
                os.rename(item["oldPath"], item["newPath"])
                renamed_count += 1

    return {"dryRun": dry_run, "plannedCount": len(plan), "renamedCount": renamed_count, "plan": plan}


def organize_folder(root_dir, mode="by_type", dry_run=True):
    if not os.path.isdir(root_dir):
        raise ValueError(f"Directory does not exist: {root_dir}")

    entries = sorted([f for f in os.listdir(root_dir) if os.path.isfile(os.path.join(root_dir, f))])
    plan = []
    for fname in entries:
        src_path = os.path.join(root_dir, fname)
        if mode == "by_date":
            mtime = os.path.getmtime(src_path)
            sub_dir = datetime.fromtimestamp(mtime).strftime("%Y-%m")
        else:
            ext = os.path.splitext(fname)[1].lower()
            sub_dir = "Other"
            for cat, exts in CATEGORY_MAP.items():
                if ext in exts:
                    sub_dir = cat
                    break
        dst_dir = os.path.join(root_dir, sub_dir)
        dst_path = os.path.join(dst_dir, fname)
        plan.append({"fileName": fname, "targetFolder": sub_dir, "fromPath": src_path, "toPath": dst_path})

    moved_count = 0
    if not dry_run:
        for item in plan:
            os.makedirs(os.path.dirname(item["toPath"]), exist_ok=True)
            if not os.path.exists(item["toPath"]):
                shutil.move(item["fromPath"], item["toPath"])
                moved_count += 1

    return {"dryRun": dry_run, "plannedCount": len(plan), "movedCount": moved_count, "plan": plan}


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    try:
        if action == "find_duplicates":
            res = find_duplicate_files(sys.argv[2])
            print(f"RESULT:{json.dumps({'success': True, **res})}")
        elif action == "find_duplicate_images":
            dist = int(sys.argv[3]) if len(sys.argv) > 3 else 5
            res = find_duplicate_images(sys.argv[2], dist)
            print(f"RESULT:{json.dumps({'success': True, **res})}")
        elif action == "analyze_storage":
            res = analyze_storage(sys.argv[2])
            print(f"RESULT:{json.dumps({'success': True, **res})}")
        elif action == "bulk_rename":
            opts = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
            res = bulk_rename(sys.argv[2], opts)
            print(f"RESULT:{json.dumps({'success': True, **res})}")
        elif action == "organize":
            mode = sys.argv[3] if len(sys.argv) > 3 else "by_type"
            dry = (sys.argv[4].lower() != "false") if len(sys.argv) > 4 else True
            res = organize_folder(sys.argv[2], mode, dry)
            print(f"RESULT:{json.dumps({'success': True, **res})}")
        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown file manager action: {action}'})}")
            sys.exit(1)
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
