import sys
import os
import re
import json
import struct
import hashlib
import fitz  # PyMuPDF
import cv2
import numpy as np
from PIL import Image
from docx import Document
import openpyxl
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes


MAGIC = b"FFENC1"
SALT_LEN = 16
NONCE_LEN = 12
PBKDF2_ITERATIONS = 310000


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def derive_key(password: str, salt: bytes) -> bytes:
    if not password:
        raise ValueError("Password cannot be empty")
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=PBKDF2_ITERATIONS,
    )
    return kdf.derive(password.encode("utf-8"))


def encrypt_file(input_path: str, output_path: str, password: str):
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input file not found: {input_path}")
    send_progress(15, "Deriving AES-256-GCM key...")
    salt = os.urandom(SALT_LEN)
    nonce = os.urandom(NONCE_LEN)
    key = derive_key(password, salt)

    orig_name = os.path.basename(input_path).encode("utf-8")
    header_meta = struct.pack(">H", len(orig_name)) + orig_name

    send_progress(45, "Encrypting and authenticating payload...")
    with open(input_path, "rb") as f:
        plaintext = f.read()

    aad = MAGIC + salt + nonce + header_meta
    aesgcm = AESGCM(key)
    ciphertext = aesgcm.encrypt(nonce, plaintext, aad)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(MAGIC)
        f.write(salt)
        f.write(nonce)
        f.write(header_meta)
        f.write(ciphertext)

    send_progress(100, "AES-256-GCM encryption complete")


def decrypt_file(input_path: str, output_path: str, password: str):
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Encrypted file not found: {input_path}")
    send_progress(15, "Reading encrypted vault header...")
    with open(input_path, "rb") as f:
        data = f.read()

    min_len = len(MAGIC) + SALT_LEN + NONCE_LEN + 2 + 16
    if len(data) < min_len or not data.startswith(MAGIC):
        raise ValueError("Not a valid FileForge AES-256 encrypted file")

    pos = len(MAGIC)
    salt = data[pos : pos + SALT_LEN]
    pos += SALT_LEN
    nonce = data[pos : pos + NONCE_LEN]
    pos += NONCE_LEN
    name_len = struct.unpack(">H", data[pos : pos + 2])[0]
    pos += 2
    orig_name_bytes = data[pos : pos + name_len]
    pos += name_len

    header_meta = struct.pack(">H", name_len) + orig_name_bytes
    aad = MAGIC + salt + nonce + header_meta
    ciphertext = data[pos:]

    send_progress(50, "Deriving key and verifying GCM authentication tag...")
    key = derive_key(password, salt)
    aesgcm = AESGCM(key)
    try:
        plaintext = aesgcm.decrypt(nonce, ciphertext, aad)
    except Exception:
        raise ValueError("Decryption failed: incorrect password or file integrity compromised")

    # Restore original filename in output directory if output_path has generic name
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(plaintext)

    send_progress(100, "Authenticated decryption complete")
    return orig_name_bytes.decode("utf-8", errors="replace")


def scrub_metadata(input_path: str, output_path: str):
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Input file not found: {input_path}")
    ext = os.path.splitext(input_path)[1].lower()
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    send_progress(25, f"Scrubbing metadata from {ext.upper()} file...")

    if ext in (".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif"):
        img = Image.open(input_path)
        clean = Image.new(img.mode, img.size)
        clean.putdata(list(img.getdata()))
        fmt = "JPEG" if ext in (".jpg", ".jpeg") else ext.replace(".", "").upper()
        if fmt == "TIF":
            fmt = "TIFF"
        clean.save(output_path, format=fmt)

    elif ext == ".pdf":
        doc = fitz.open(input_path)
        doc.set_metadata({})
        try:
            doc.del_xml_metadata()
        except Exception:
            pass
        doc.save(output_path, garbage=4, deflate=True, clean=True)
        doc.close()

    elif ext == ".docx":
        doc = Document(input_path)
        cp = doc.core_properties
        cp.author = ""
        cp.category = ""
        cp.comments = ""
        cp.content_status = ""
        cp.identifier = ""
        cp.keywords = ""
        cp.last_modified_by = ""
        cp.subject = ""
        cp.title = ""
        doc.save(output_path)

    elif ext == ".xlsx":
        wb = openpyxl.load_workbook(input_path)
        props = wb.properties
        props.creator = ""
        props.lastModifiedBy = ""
        props.title = ""
        props.subject = ""
        props.keywords = ""
        props.description = ""
        props.category = ""
        wb.save(output_path)

    else:
        raise ValueError(f"Metadata scrubbing is not supported for '{ext}' files")

    send_progress(100, "Metadata permanently scrubbed")


def redact_pdf(input_path: str, output_path: str, options: dict):
    """Permanently remove targeted keywords, patterns, or rectangles from PDF streams."""
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"PDF file not found: {input_path}")

    keywords = [str(k).strip() for k in options.get("keywords", []) if str(k).strip()]
    mask_emails = bool(options.get("maskEmails"))
    mask_phones = bool(options.get("maskPhones"))
    mask_ssn = bool(options.get("maskSsn"))
    rects = options.get("rects", [])  # [{page: 1, x0, y0, x1, y1} normalized 0..1]

    if not keywords and not mask_emails and not mask_phones and not mask_ssn and not rects:
        raise ValueError("Provide keywords, PII masking options, or redaction regions")

    patterns = []
    if mask_emails:
        patterns.append(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
    if mask_phones:
        patterns.append(r"(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}")
    if mask_ssn:
        patterns.append(r"\b\d{3}-\d{2}-\d{4}\b")

    send_progress(20, "Scanning PDF pages for permanent redaction...")
    doc = fitz.open(input_path)
    total_redactions = 0
    total_pages = max(1, len(doc))

    for p_idx, page in enumerate(doc):
        # 1. Explicit keywords
        for kw in keywords:
            for match_rect in page.search_for(kw):
                page.add_redact_annot(match_rect, fill=(0, 0, 0))
                total_redactions += 1

        # 2. Sensitive regex patterns (emails, phones, SSNs)
        if patterns:
            page_text = page.get_text("text")
            for pat in patterns:
                for m in set(re.findall(pat, page_text)):
                    for match_rect in page.search_for(m):
                        page.add_redact_annot(match_rect, fill=(0, 0, 0))
                        total_redactions += 1

        # 3. Normalized rectangular regions
        pr = page.rect
        for r in rects:
            if int(r.get("page", 1)) == p_idx + 1:
                rect = fitz.Rect(
                    float(r["x0"]) * pr.width,
                    float(r["y0"]) * pr.height,
                    float(r["x1"]) * pr.width,
                    float(r["y1"]) * pr.height,
                )
                page.add_redact_annot(rect, fill=(0, 0, 0))
                total_redactions += 1

        # Apply redactions permanently (strips text & overlapping image pixels)
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_REMOVE)
        send_progress(20 + int((p_idx + 1) / total_pages * 70), f"Redacted page {p_idx + 1}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    doc.save(output_path, garbage=4, deflate=True, clean=True)
    doc.close()
    send_progress(100, f"Permanent PDF redaction complete ({total_redactions} region(s) purged)")
    return total_redactions


def redact_image(input_path: str, output_path: str, options: dict):
    """Permanently overwrite or pixelate image regions and strip EXIF metadata."""
    bgr = cv2.imread(input_path, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError(f"Unable to read image: {input_path}")

    h, w = bgr.shape[:2]
    regions = options.get("regions", [])  # [{x, y, width, height}] normalized 0..1 or pixel coords if normalized=False
    normalized = options.get("normalized", True)
    mode = str(options.get("mode", "solid")).lower()  # 'solid' | 'pixelate'

    if not regions:
        raise ValueError("At least one redaction region is required for image redaction")

    send_progress(35, f"Applying permanent {mode} masking to {len(regions)} region(s)...")
    for r in regions:
        if normalized:
            x0 = max(0, int(float(r["x"]) * w))
            y0 = max(0, int(float(r["y"]) * h))
            x1 = min(w, int((float(r["x"]) + float(r["width"])) * w))
            y1 = min(h, int((float(r["y"]) + float(r["height"])) * h))
        else:
            x0 = max(0, int(r["x"]))
            y0 = max(0, int(r["y"]))
            x1 = min(w, x0 + int(r["width"]))
            y1 = min(h, y0 + int(r["height"]))

        if x1 <= x0 or y1 <= y0:
            continue

        if mode == "pixelate":
            roi = bgr[y0:y1, x0:x1]
            rw, rh = x1 - x0, y1 - y0
            small = cv2.resize(roi, (max(1, rw // 14), max(1, rh // 14)), interpolation=cv2.INTER_LINEAR)
            bgr[y0:y1, x0:x1] = cv2.resize(small, (rw, rh), interpolation=cv2.INTER_NEAREST)
        else:
            bgr[y0:y1, x0:x1] = (0, 0, 0)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    # Encode via Pillow from pixel array so EXIF/GPS metadata is also stripped
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    ext = os.path.splitext(output_path)[1].replace(".", "").upper()
    fmt = "JPEG" if ext in ("JPG", "JPEG") else (ext or "PNG")
    Image.fromarray(rgb).save(output_path, format=fmt)
    send_progress(100, "Permanent image redaction complete")


def hash_compare(file_a: str, file_b: str = "", expected_hash: str = ""):
    def sha256_file(p):
        h = hashlib.sha256()
        with open(p, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        return h.hexdigest()

    if not os.path.exists(file_a):
        raise FileNotFoundError(f"File not found: {file_a}")
    hash_a = sha256_file(file_a)

    if file_b:
        if not os.path.exists(file_b):
            raise FileNotFoundError(f"Second file not found: {file_b}")
        hash_b = sha256_file(file_b)
        return {"match": hash_a == hash_b, "hashA": hash_a, "hashB": hash_b}

    if expected_hash:
        return {"match": hash_a.lower() == expected_hash.strip().lower(), "hashA": hash_a, "expected": expected_hash.strip()}

    return {"match": True, "hashA": hash_a}


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    try:
        if action == "encrypt":
            encrypt_file(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "")
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "decrypt":
            orig_name = decrypt_file(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "")
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3]), 'originalName': orig_name})}")

        elif action == "scrub_metadata":
            scrub_metadata(sys.argv[2], sys.argv[3])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "redact_pdf":
            opts = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
            count = redact_pdf(sys.argv[2], sys.argv[3], opts)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3]), 'redactedCount': count})}")

        elif action == "redact_image":
            opts = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
            redact_image(sys.argv[2], sys.argv[3], opts)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "hash_compare":
            payload = json.loads(sys.argv[2])
            res = hash_compare(payload.get("fileA", ""), payload.get("fileB", ""), payload.get("expectedHash", ""))
            print(f"RESULT:{json.dumps({'success': True, **res})}")

        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown security action: {action}'})}")
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
