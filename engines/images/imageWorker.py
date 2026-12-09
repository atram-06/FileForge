import sys
import os
import json
import fitz  # PyMuPDF
from PIL import Image, ImageOps


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def open_image_any(input_path):
    ext = os.path.splitext(input_path)[1].lower()
    if ext == ".svg":
        doc = fitz.open(input_path)
        if len(doc) == 0:
            raise ValueError("Empty SVG document")
        pix = doc[0].get_pixmap(dpi=150, alpha=True)
        mode = "RGBA" if pix.alpha else "RGB"
        img = Image.frombytes(mode, [pix.width, pix.height], pix.samples)
        doc.close()
        return img
    if ext in (".heic", ".heif"):
        try:
            import pillow_heif
            pillow_heif.register_heif_opener()
        except ImportError:
            raise ValueError("HEIC/HEIF support requires the optional pillow-heif decoder on this system.")
    return Image.open(input_path)


def convert_image(input_path, output_path, target_format, options=None):
    options = options or {}
    quality = int(options.get("quality", 90))
    send_progress(15, "Opening image...")
    img = open_image_any(input_path)

    # Normalize EXIF orientation before stripping or transforming
    try:
        img = ImageOps.exif_transpose(img)
    except Exception:
        pass

    # Optional Crop { x, y, width, height }
    crop = options.get("crop")
    if isinstance(crop, dict):
        x = max(0, int(crop.get("x", 0)))
        y = max(0, int(crop.get("y", 0)))
        cw = int(crop.get("width", img.width - x))
        ch = int(crop.get("height", img.height - y))
        if cw > 0 and ch > 0:
            img = img.crop((x, y, min(img.width, x + cw), min(img.height, y + ch)))

    # Optional Resize
    req_w = options.get("width")
    req_h = options.get("height")
    maintain_aspect = options.get("maintainAspectRatio", True)
    if req_w or req_h:
        orig_w, orig_h = img.size
        if req_w and req_h:
            if maintain_aspect:
                img.thumbnail((int(req_w), int(req_h)), Image.Resampling.LANCZOS)
            else:
                img = img.resize((int(req_w), int(req_h)), Image.Resampling.LANCZOS)
        elif req_w:
            nw = int(req_w)
            nh = max(1, int(orig_h * (nw / orig_w)))
            img = img.resize((nw, nh), Image.Resampling.LANCZOS)
        elif req_h:
            nh = int(req_h)
            nw = max(1, int(orig_w * (nh / orig_h)))
            img = img.resize((nw, nh), Image.Resampling.LANCZOS)

    # Optional Rotate & Flip
    rotate_deg = options.get("rotateDegrees")
    if rotate_deg:
        img = img.rotate(-float(rotate_deg), expand=True)
    if options.get("flipHorizontal"):
        img = ImageOps.mirror(img)
    if options.get("flipVertical"):
        img = ImageOps.flip(img)

    # Optional Metadata removal (strip EXIF/ICC/info by cloning pixel buffer)
    if options.get("stripMetadata"):
        clean_img = Image.new(img.mode, img.size)
        clean_img.putdata(list(img.getdata()))
        img = clean_img

    fmt_upper = target_format.upper()
    pil_format = fmt_upper
    if fmt_upper in ("JPG", "JPEG"):
        pil_format = "JPEG"
        if img.mode in ("RGBA", "LA", "P"):
            bg = Image.new("RGB", img.size, (255, 255, 255))
            if img.mode == "P":
                img = img.convert("RGBA")
            if "A" in img.mode:
                bg.paste(img, mask=img.split()[-1])
                img = bg
            else:
                img = img.convert("RGB")
        elif img.mode != "RGB":
            img = img.convert("RGB")
    elif fmt_upper in ("TIF", "TIFF"):
        pil_format = "TIFF"
    elif fmt_upper == "PNG":
        if img.mode not in ("RGBA", "RGB", "L"):
            img = img.convert("RGBA")
    elif fmt_upper == "ICO":
        if img.width > 256 or img.height > 256:
            img.thumbnail((256, 256), Image.Resampling.LANCZOS)
    elif fmt_upper == "BMP":
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

    send_progress(65, f"Encoding to {pil_format}...")
    save_kwargs = {}
    if pil_format in ("JPEG", "WEBP"):
        save_kwargs["quality"] = max(1, min(100, quality))
        save_kwargs["optimize"] = True
    elif pil_format == "PNG":
        save_kwargs["optimize"] = True

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    img.save(output_path, format=pil_format, **save_kwargs)
    send_progress(100, "Image conversion complete")


def images_to_pdf(image_paths, output_pdf_path):
    send_progress(15, f"Processing {len(image_paths)} image(s) for PDF compilation...")
    doc = fitz.open()

    for idx, img_path in enumerate(image_paths):
        send_progress(15 + int((idx + 1) / max(1, len(image_paths)) * 70), f"Embedding image {idx + 1}...")
        if img_path.lower().endswith(".svg"):
            svg_doc = fitz.open(img_path)
            rect = svg_doc[0].rect
            pdfbytes = svg_doc.convert_to_pdf()
            svg_doc.close()
        else:
            img = fitz.open(img_path)
            rect = img[0].rect
            pdfbytes = img.convert_to_pdf()
            img.close()
        imgPDF = fitz.open("pdf", pdfbytes)
        page = doc.new_page(width=rect.width, height=rect.height)
        page.show_pdf_page(rect, imgPDF, 0)
        imgPDF.close()

    send_progress(90, "Writing combined PDF...")
    doc.save(output_pdf_path)
    doc.close()
    send_progress(100, "Images to PDF compilation complete")


def pdf_to_images(pdf_path, output_dir, img_format="png", dpi=150):
    send_progress(10, "Opening PDF for page rendering...")
    doc = fitz.open(pdf_path)
    total_pages = max(1, len(doc))
    os.makedirs(output_dir, exist_ok=True)

    base_name = os.path.splitext(os.path.basename(pdf_path))[0]
    out_files = []
    matrix = fitz.Matrix(dpi / 72, dpi / 72)
    ext = "jpg" if img_format.lower() in ("jpg", "jpeg") else img_format.lower()

    for i in range(len(doc)):
        page = doc[i]
        pix = page.get_pixmap(matrix=matrix)
        out_filename = f"{base_name}_page_{i + 1}.{ext}"
        out_path = os.path.join(output_dir, out_filename)
        if ext == "webp":
            mode = "RGBA" if pix.alpha else "RGB"
            Image.frombytes(mode, [pix.width, pix.height], pix.samples).save(out_path, format="WEBP", quality=90)
        else:
            pix.save(out_path)
        out_files.append(out_path)
        pct = 10 + int((i + 1) / total_pages * 85)
        send_progress(pct, f"Rendered page {i + 1} of {total_pages}")

    doc.close()
    send_progress(100, f"Rendered {len(out_files)} page(s) to {ext.upper()}")
    return out_files


def main():
    if len(sys.argv) < 4:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "convert_image":
            input_path = sys.argv[2]
            output_path = sys.argv[3]
            target_fmt = sys.argv[4] if len(sys.argv) > 4 else os.path.splitext(output_path)[1].replace(".", "")
            options = {}
            if len(sys.argv) > 5:
                arg5 = sys.argv[5]
                if arg5.strip().startswith("{"):
                    options = json.loads(arg5)
                else:
                    options = {"quality": int(arg5)}
            convert_image(input_path, output_path, target_fmt, options)
            size = os.path.getsize(output_path)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_path, 'outputSize': size})}")

        elif action == "images_to_pdf":
            raw = sys.argv[2]
            try:
                image_paths = json.loads(raw)
            except Exception:
                image_paths = [p.strip().strip('"').strip("'") for p in raw.replace("[", "").replace("]", "").split(",") if p.strip()]
            output_pdf_path = sys.argv[3]
            images_to_pdf(image_paths, output_pdf_path)
            size = os.path.getsize(output_pdf_path)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_pdf_path, 'outputSize': size})}")

        elif action == "pdf_to_images":
            pdf_path = sys.argv[2]
            output_dir = sys.argv[3]
            img_format = sys.argv[4] if len(sys.argv) > 4 else "png"
            dpi = int(sys.argv[5]) if len(sys.argv) > 5 else 150
            out_files = pdf_to_images(pdf_path, output_dir, img_format, dpi)
            total_size = sum(os.path.getsize(f) for f in out_files if os.path.exists(f))
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': out_files, 'outputPath': output_dir, 'outputSize': total_size})}")

        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown action: {action}'})}")
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
