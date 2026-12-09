import sys
import os
import json
import glob
import shutil
import tempfile
import subprocess
import fitz  # PyMuPDF
from PIL import Image
from docx import Document

# Map short language codes cleanly across Tesseract / EasyOCR / Windows OCR
LANG_MAP_WIN = {
    "en": "en-US",
    "eng": "en-US",
    "en-us": "en-US",
    "hi": "hi-IN",
    "fr": "fr-FR",
    "de": "de-DE",
    "es": "es-ES",
    "ja": "ja-JP",
    "zh": "zh-CN"
}

LANG_MAP_TESS = {
    "en": "eng",
    "en-us": "eng",
    "hi": "hin",
    "fr": "fra",
    "de": "deu",
    "es": "spa",
    "ja": "jpn"
}


def send_progress(pct, stage):
    print(f"PROGRESS:{json.dumps({'progress': pct, 'stage': stage})}", flush=True)


def get_win_ocr_languages():
    if os.name != "nt":
        return []
    try:
        cmd = (
            "[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null; "
            "[Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Select-Object -ExpandProperty LanguageTag"
        )
        res = subprocess.run(["powershell", "-NoProfile", "-Command", cmd], capture_output=True, text=True, timeout=8)
        return [line.strip() for line in res.stdout.splitlines() if line.strip()]
    except Exception:
        return []


def probe_backends():
    tess = shutil.which("tesseract") or (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe"
        if os.path.exists(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        else None
    )
    easy_models = glob.glob(os.path.expanduser("~/.EasyOCR/model/*.pth"))
    win_langs = get_win_ocr_languages()
    return {
        "tesseract": bool(tess),
        "easyocrLocal": len(easy_models) > 0,
        "windowsOcr": len(win_langs) > 0,
        "windowsLanguages": win_langs,
        "preferredBackend": "tesseract" if tess else ("easyocr" if len(easy_models) > 0 else ("windows_ocr" if win_langs else "none"))
    }


def ocr_image_tesseract(image_path, lang="en"):
    tess = shutil.which("tesseract") or r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    tess_lang = LANG_MAP_TESS.get(lang.lower(), "eng")
    with Image.open(image_path) as im:
        w, h = im.size
    res = subprocess.run([tess, image_path, "stdout", "-l", tess_lang, "tsv"], capture_output=True, text=True, timeout=60)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip() or "Tesseract OCR failed")

    words = []
    confs = []
    lines_map = {}
    for row in res.stdout.splitlines()[1:]:
        cols = row.split("\t")
        if len(cols) >= 12 and cols[11].strip():
            conf = float(cols[10]) if cols[10] != "-1" else 85.0
            if conf >= 0:
                confs.append(conf)
            key = (cols[2], cols[3], cols[4])
            lines_map.setdefault(key, []).append(cols[11].strip())
            words.append({
                "text": cols[11].strip(),
                "x": float(cols[6]),
                "y": float(cols[7]),
                "w": float(cols[8]),
                "h": float(cols[9]),
                "conf": conf
            })

    text = "\n".join(" ".join(v) for v in lines_map.values())
    avg_conf = round(sum(confs) / len(confs), 1) if confs else (90.0 if text else 0.0)
    return {"text": text, "words": words, "width": w, "height": h, "confidence": avg_conf, "backend": f"Tesseract ({tess_lang})"}


def ocr_image_easyocr(image_path, lang="en"):
    import easyocr
    with Image.open(image_path) as im:
        w, h = im.size
    reader = easyocr.Reader([lang.split("-")[0].lower()], gpu=False, download_enabled=False, verbose=False)
    results = reader.readtext(image_path)
    lines = []
    words = []
    confs = []
    for bbox, txt, prob in results:
        lines.append(txt)
        confs.append(float(prob) * 100.0)
        xs = [pt[0] for pt in bbox]
        ys = [pt[1] for pt in bbox]
        words.append({
            "text": txt,
            "x": float(min(xs)),
            "y": float(min(ys)),
            "w": float(max(xs) - min(xs)),
            "h": float(max(ys) - min(ys)),
            "conf": round(float(prob) * 100.0, 1)
        })
    avg_conf = round(sum(confs) / len(confs), 1) if confs else 0.0
    return {"text": "\n".join(lines), "words": words, "width": w, "height": h, "confidence": avg_conf, "backend": "EasyOCR (Local Offline)"}


def ocr_image_windows(image_path, lang="en"):
    script_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "win_ocr.ps1")
    tag = LANG_MAP_WIN.get(lang.lower(), "en-US")
    res = subprocess.run(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script_path, image_path, tag],
        capture_output=True,
        text=True,
        timeout=60
    )
    raw = res.stdout.strip()
    if res.returncode != 0 or not raw:
        raise RuntimeError(res.stderr.strip() or "Windows OCR engine failed")
    parsed = json.loads(raw)
    if "error" in parsed:
        raise RuntimeError(parsed["error"])
    txt = str(parsed.get("text", ""))
    words = parsed.get("words", [])
    # Windows WinRT OCR does not return token probabilities; report heuristic confidence based on recognized word yield
    conf = 92.0 if len(words) >= 3 else (85.0 if len(words) > 0 else 0.0)
    return {
        "text": txt,
        "words": words,
        "width": int(parsed.get("width", 1)),
        "height": int(parsed.get("height", 1)),
        "confidence": conf,
        "backend": f"Windows Native OCR ({parsed.get('language', tag)})"
    }


def recognize_single_image(image_path, lang="en"):
    # Upscale tiny images cleanly so OCR accuracy remains high
    tmp_scaled = None
    target_path = image_path
    with Image.open(image_path) as im:
        if im.width < 600:
            scale = max(2, int(900 / max(1, im.width)))
            scaled = im.convert("RGB").resize((im.width * scale, im.height * scale), Image.Resampling.LANCZOS)
            fd, tmp_scaled = tempfile.mkstemp(suffix=".png")
            os.close(fd)
            scaled.save(tmp_scaled)
            target_path = tmp_scaled
        elif os.path.splitext(image_path)[1].lower() in (".webp", ".ico"):
            fd, tmp_scaled = tempfile.mkstemp(suffix=".png")
            os.close(fd)
            im.convert("RGB").save(tmp_scaled)
            target_path = tmp_scaled

    try:
        info = probe_backends()
        result = None
        if info["tesseract"]:
            try:
                result = ocr_image_tesseract(target_path, lang)
            except Exception:
                result = None
        if result is None and info["easyocrLocal"]:
            try:
                result = ocr_image_easyocr(target_path, lang)
            except Exception:
                result = None
        if result is None and info["windowsOcr"]:
            result = ocr_image_windows(target_path, lang)
        if result is None:
            raise RuntimeError("No local OCR backend ready. Install a Windows OCR language pack or Tesseract-OCR.")

        if tmp_scaled and target_path != image_path:
            # Map coordinates back to original image dimensions
            with Image.open(image_path) as orig_im, Image.open(tmp_scaled) as sc_im:
                rx = orig_im.width / max(1, sc_im.width)
                ry = orig_im.height / max(1, sc_im.height)
                for w in result.get("words", []):
                    w["x"] *= rx
                    w["y"] *= ry
                    w["w"] *= rx
                    w["h"] *= ry
                result["width"] = orig_im.width
                result["height"] = orig_im.height
        return result
    finally:
        if tmp_scaled and os.path.exists(tmp_scaled):
            try:
                os.remove(tmp_scaled)
            except OSError:
                pass


def write_docx_output(pages_data, output_path):
    doc = Document()
    doc.add_heading("FileForge Offline OCR Export", level=1)
    for pg in pages_data:
        doc.add_heading(f"Page {pg['page']} (Confidence: {pg['confidence']}%)", level=2)
        for para in str(pg["text"]).splitlines():
            if para.strip():
                doc.add_paragraph(para)
    doc.save(output_path)


def run_extract(input_path, lang="en", output_path=None):
    ext = os.path.splitext(input_path)[1].lower()
    pages_data = []
    backend_used = ""

    if ext == ".pdf":
        pdf = fitz.open(input_path)
        total = len(pdf)
        for i in range(total):
            send_progress(10 + int((i / max(1, total)) * 80), f"Running offline OCR on PDF page {i + 1}/{total}...")
            pix = pdf[i].get_pixmap(dpi=200)
            fd, tmp_png = tempfile.mkstemp(suffix=".png")
            os.close(fd)
            try:
                pix.save(tmp_png)
                ocr_res = recognize_single_image(tmp_png, lang)
                backend_used = ocr_res["backend"]
                pages_data.append({
                    "page": i + 1,
                    "text": ocr_res["text"],
                    "confidence": ocr_res["confidence"],
                    "wordCount": len(ocr_res["words"])
                })
            finally:
                if os.path.exists(tmp_png):
                    os.remove(tmp_png)
        pdf.close()
    else:
        send_progress(25, "Running offline OCR on image...")
        ocr_res = recognize_single_image(input_path, lang)
        backend_used = ocr_res["backend"]
        pages_data.append({
            "page": 1,
            "text": ocr_res["text"],
            "confidence": ocr_res["confidence"],
            "wordCount": len(ocr_res["words"])
        })

    combined_text = "\n\n".join(p["text"] for p in pages_data if p["text"]).strip()
    confs = [p["confidence"] for p in pages_data if p["confidence"] > 0]
    avg_conf = round(sum(confs) / len(confs), 1) if confs else 0.0

    if output_path:
        if output_path.lower().endswith(".docx"):
            write_docx_output(pages_data, output_path)
        else:
            with open(output_path, "w", encoding="utf-8") as f:
                f.write(combined_text)

    send_progress(100, "OCR text extraction complete")
    return {
        "success": True,
        "text": combined_text,
        "pages": pages_data,
        "avgConfidence": avg_conf,
        "backend": backend_used,
        "language": lang,
        "outputPath": output_path,
        "outputSize": os.path.getsize(output_path) if output_path and os.path.exists(output_path) else 0
    }


def run_searchable_pdf(input_path, output_path, lang="en"):
    ext = os.path.splitext(input_path)[1].lower()
    src_pdf = None
    tmp_pdf = None

    if ext != ".pdf":
        src_pdf = fitz.open()
        with Image.open(input_path) as im:
            w, h = im.size
        pg = src_pdf.new_page(width=w, height=h)
        pg.insert_image(pg.rect, filename=input_path)
        fd, tmp_pdf = tempfile.mkstemp(suffix=".pdf")
        os.close(fd)
        src_pdf.save(tmp_pdf)
        src_pdf.close()
        target_pdf_path = tmp_pdf
    else:
        target_pdf_path = input_path

    try:
        doc = fitz.open(target_pdf_path)
        total = len(doc)
        backend_used = ""
        confs = []
        total_words = 0

        for i in range(total):
            send_progress(10 + int((i / max(1, total)) * 80), f"Embedding searchable OCR layer on page {i + 1}/{total}...")
            page = doc[i]
            pix = page.get_pixmap(dpi=200)
            fd, tmp_png = tempfile.mkstemp(suffix=".png")
            os.close(fd)
            try:
                pix.save(tmp_png)
                ocr_res = recognize_single_image(tmp_png, lang)
                backend_used = ocr_res["backend"]
                if ocr_res["confidence"] > 0:
                    confs.append(ocr_res["confidence"])

                scale_x = page.rect.width / max(1, ocr_res["width"])
                scale_y = page.rect.height / max(1, ocr_res["height"])
                for word in ocr_res.get("words", []):
                    txt = str(word.get("text", "")).strip()
                    if not txt:
                        continue
                    total_words += 1
                    wx = word["x"] * scale_x
                    wy = (word["y"] + word["h"] * 0.85) * scale_y
                    fontsize = max(6, min(48, word["h"] * scale_y))
                    page.insert_text(
                        (wx, wy),
                        txt,
                        fontsize=fontsize,
                        render_mode=3
                    )
            finally:
                if os.path.exists(tmp_png):
                    os.remove(tmp_png)

        doc.save(output_path, garbage=4, deflate=True)
        doc.close()
        avg_conf = round(sum(confs) / len(confs), 1) if confs else 0.0
        send_progress(100, "Searchable PDF created")
        return {
            "success": True,
            "outputPath": output_path,
            "outputSize": os.path.getsize(output_path),
            "pageCount": total,
            "wordCount": total_words,
            "avgConfidence": avg_conf,
            "backend": backend_used,
            "language": lang
        }
    finally:
        if tmp_pdf and os.path.exists(tmp_pdf):
            try:
                os.remove(tmp_pdf)
            except OSError:
                pass


def main():
    if len(sys.argv) < 2:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    try:
        if action == "probe":
            print(f"RESULT:{json.dumps({'success': True, **probe_backends()})}")
            return

        if action == "extract":
            input_path = sys.argv[2]
            lang = sys.argv[3] if len(sys.argv) > 3 else "en"
            output_path = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else None
            res = run_extract(input_path, lang, output_path)
            print(f"RESULT:{json.dumps(res)}")
            return

        if action == "searchable_pdf":
            input_path = sys.argv[2]
            output_path = sys.argv[3]
            lang = sys.argv[4] if len(sys.argv) > 4 else "en"
            res = run_searchable_pdf(input_path, output_path, lang)
            print(f"RESULT:{json.dumps(res)}")
            return

        raise ValueError(f"Unsupported OCR action: {action}")
    except Exception as exc:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(exc)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
