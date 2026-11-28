import sys
import os
import json
import fitz  # PyMuPDF
from PIL import Image

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def convert_image(input_path, output_path, target_format, quality=90):
    send_progress(20, f"Opening image...")
    img = Image.open(input_path)
    
    target_format = target_format.upper()
    if target_format in ["JPG", "JPEG"]:
        target_format = "JPEG"
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
    elif target_format == "PNG":
        if img.mode not in ("RGBA", "RGB", "L"):
            img = img.convert("RGBA")

    send_progress(60, f"Encoding to {target_format}...")
    save_kwargs = {}
    if target_format in ["JPEG", "WEBP"]:
        save_kwargs["quality"] = quality
    
    img.save(output_path, format=target_format, **save_kwargs)
    send_progress(100, f"Image conversion complete")

def images_to_pdf(image_paths, output_pdf_path):
    send_progress(15, f"Processing {len(image_paths)} images for PDF compilation...")
    doc = fitz.open()

    for idx, img_path in enumerate(image_paths):
        send_progress(15 + int((idx + 1) / len(image_paths) * 70), f"Embedding image {idx + 1}...")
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
    total_pages = len(doc)
    os.makedirs(output_dir, exist_ok=True)
    
    base_name = os.path.splitext(os.path.basename(pdf_path))[0]
    out_files = []
    matrix = fitz.Matrix(dpi / 72, dpi / 72)

    for i in range(total_pages):
        page = doc[i]
        pix = page.get_pixmap(matrix=matrix)
        out_filename = f"{base_name}_page_{i + 1}.{img_format.lower()}"
        out_path = os.path.join(output_dir, out_filename)
        pix.save(out_path)
        out_files.append(out_path)
        pct = 10 + int((i + 1) / total_pages * 85)
        send_progress(pct, f"Rendered page {i + 1} of {total_pages}")

    doc.close()
    send_progress(100, f"Rendered {total_pages} page(s) to images")
    return out_files

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    action = sys.argv[1].lower()
    
    try:
        if action == "convert_image":
            input_path = sys.argv[2]
            output_path = sys.argv[3]
            target_fmt = sys.argv[4] if len(sys.argv) > 4 else os.path.splitext(output_path)[1].replace('.', '')
            quality = int(sys.argv[5]) if len(sys.argv) > 5 else 90
            convert_image(input_path, output_path, target_fmt, quality)
            size = os.path.getsize(output_path)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_path, 'outputSize': size})}")
        
        elif action == "images_to_pdf":
            raw = sys.argv[2]
            try:
                image_paths = json.loads(raw)
            except Exception:
                image_paths = [p.strip().strip('"').strip("'") for p in raw.replace('[', '').replace(']', '').split(',') if p.strip()]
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
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': out_files, 'outputPath': output_dir})}")

        else:
            print(json.dumps({"success": False, "error": f"Unknown action: {action}"}))
            sys.exit(1)
            
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)

if __name__ == "__main__":
    main()
