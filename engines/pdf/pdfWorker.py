import sys
import os
import json
import fitz  # PyMuPDF
import pandas as pd

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def merge_pdfs(input_paths, output_path):
    send_progress(10, f"Merging {len(input_paths)} PDF files...")
    result_doc = fitz.open()

    for i, path in enumerate(input_paths):
        send_progress(10 + int((i + 1) / len(input_paths) * 75), f"Appending {os.path.basename(path)}...")
        sub_doc = fitz.open(path)
        result_doc.insert_pdf(sub_doc)
        sub_doc.close()

    send_progress(90, "Writing merged PDF...")
    result_doc.save(output_path, garbage=4, deflate=True)
    result_doc.close()
    send_progress(100, f"Successfully merged {len(input_paths)} files")

def split_pdf(input_path, output_dir, split_mode="every_page", page_range=None):
    send_progress(10, "Opening PDF for splitting...")
    doc = fitz.open(input_path)
    total_pages = len(doc)
    os.makedirs(output_dir, exist_ok=True)
    base_name = os.path.splitext(os.path.basename(input_path))[0]
    out_files = []

    if split_mode == "every_page":
        for i in range(total_pages):
            sub_doc = fitz.open()
            sub_doc.insert_pdf(doc, from_page=i, to_page=i)
            out_file = os.path.join(output_dir, f"{base_name}_page_{i + 1}.pdf")
            sub_doc.save(out_file, garbage=4, deflate=True)
            sub_doc.close()
            out_files.append(out_file)
            pct = 10 + int((i + 1) / total_pages * 85)
            send_progress(pct, f"Split page {i + 1} of {total_pages}")
    else:
        # Range split e.g. "1-3"
        start, end = 0, total_pages - 1
        if page_range:
            parts = str(page_range).split('-')
            start = max(0, int(parts[0]) - 1)
            end = min(total_pages - 1, int(parts[1]) - 1 if len(parts) > 1 else start)
        sub_doc = fitz.open()
        sub_doc.insert_pdf(doc, from_page=start, to_page=end)
        out_file = os.path.join(output_dir, f"{base_name}_pages_{start + 1}-{end + 1}.pdf")
        sub_doc.save(out_file, garbage=4, deflate=True)
        sub_doc.close()
        out_files.append(out_file)

    doc.close()
    send_progress(100, f"PDF split complete ({len(out_files)} files created)")
    return out_files

def compress_pdf(input_path, output_path, target_dpi=150):
    send_progress(15, "Analyzing PDF structure for compression...")
    doc = fitz.open(input_path)
    total_pages = len(doc)

    # Save with full deflation, cleaning, and garbage collection
    send_progress(50, "Optimizing stream objects, fonts, and compressed cross-references...")
    doc.save(
        output_path,
        garbage=4,
        clean=True,
        deflate=True,
        deflate_images=True,
        deflate_fonts=True,
        linear=True
    )
    doc.close()
    
    orig_size = os.path.getsize(input_path)
    new_size = os.path.getsize(output_path)
    ratio = (1 - (new_size / orig_size)) * 100 if orig_size > 0 else 0
    send_progress(100, f"Compressed by {ratio:.1f}% ({orig_size} -> {new_size} bytes)")

def rotate_pdf(input_path, output_path, degrees=90):
    send_progress(15, f"Rotating pages by {degrees} degrees...")
    doc = fitz.open(input_path)
    for i, page in enumerate(doc):
        page.set_rotation((page.rotation + degrees) % 360)
        pct = 15 + int((i + 1) / len(doc) * 75)
        send_progress(pct, f"Rotated page {i + 1}")
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Rotation complete")

def add_watermark(input_path, output_path, text="CONFIDENTIAL", opacity=0.35, font_size=42, angle=45):
    send_progress(15, f"Applying watermark '{text}'...")
    doc = fitz.open(input_path)
    for i, page in enumerate(doc):
        rect = page.rect
        center = fitz.Point(rect.width / 2, rect.height / 2)
        # Use text stamp with morph angle
        page.insert_text(
            center,
            text,
            fontsize=font_size,
            color=(0.6, 0.6, 0.6),
            morph=(center, fitz.Matrix(angle)),
            overlay=True
        )
        pct = 15 + int((i + 1) / len(doc) * 75)
        send_progress(pct, f"Watermarked page {i + 1}")
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Watermark complete")

def add_page_numbers(input_path, output_path, format_str="Page {page} of {total}", position="bottom-right"):
    send_progress(15, "Injecting page numbers...")
    doc = fitz.open(input_path)
    total_pages = len(doc)

    for i, page in enumerate(doc):
        label = format_str.format(page=i + 1, total=total_pages)
        rect = page.rect
        if position == "bottom-right":
            pos = fitz.Point(rect.width - 120, rect.height - 25)
        elif position == "bottom-center":
            pos = fitz.Point(rect.width / 2 - 40, rect.height - 25)
        else:
            pos = fitz.Point(40, rect.height - 25)

        page.insert_text(pos, label, fontsize=9, color=(0.3, 0.3, 0.3))
        pct = 15 + int((i + 1) / total_pages * 75)
        send_progress(pct, f"Numbered page {i + 1} of {total_pages}")

    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Page numbering complete")

def extract_pdf_images(input_path, output_dir):
    send_progress(10, "Scanning PDF for embedded images...")
    doc = fitz.open(input_path)
    os.makedirs(output_dir, exist_ok=True)
    image_count = 0
    out_files = []

    for i, page in enumerate(doc):
        image_list = page.get_images(full=True)
        for img_info in image_list:
            xref = img_info[0]
            base_image = doc.extract_image(xref)
            image_bytes = base_image["image"]
            image_ext = base_image["ext"]
            image_count += 1
            out_name = f"extracted_img_{image_count}.{image_ext}"
            out_file = os.path.join(output_dir, out_name)
            with open(out_file, "wb") as f:
                f.write(image_bytes)
            out_files.append(out_file)

    doc.close()
    send_progress(100, f"Extracted {image_count} embedded images")
    return out_files

def extract_pdf_tables(input_path, output_path):
    send_progress(15, "Locating tables in PDF document...")
    doc = fitz.open(input_path)
    all_dfs = []

    for i, page in enumerate(doc):
        tabs = page.find_tables()
        for tab in tabs:
            df = tab.to_pandas()
            if not df.empty:
                all_dfs.append(df)

    doc.close()
    if not all_dfs:
        raise ValueError("No tabular data detected in PDF document")

    combined_df = pd.concat(all_dfs, ignore_index=True)
    send_progress(80, f"Writing {len(combined_df)} rows to output...")
    if output_path.endswith('.xlsx'):
        combined_df.to_excel(output_path, index=False)
    else:
        combined_df.to_csv(output_path, index=False)

    send_progress(100, f"Table extraction complete ({len(combined_df)} rows)")

def optimize_print_pdf(input_path, output_path, nup=2, grayscale=True):
    send_progress(15, f"Optimizing PDF for print ({nup}-up, grayscale={grayscale})...")
    src_doc = fitz.open(input_path)
    out_doc = fitz.open()

    total_pages = len(src_doc)
    # Target A4 landscape for 2-up: 842 x 595
    sheet_width, sheet_height = 842, 595

    for i in range(0, total_pages, nup):
        page = out_doc.new_page(width=sheet_width, height=sheet_height)
        
        # Place 1st page on left
        p1 = src_doc[i]
        rect1 = fitz.Rect(20, 20, sheet_width / 2 - 10, sheet_height - 20)
        page.show_pdf_page(rect1, src_doc, i)

        # Place 2nd page on right if exists
        if i + 1 < total_pages:
            rect2 = fitz.Rect(sheet_width / 2 + 10, 20, sheet_width - 20, sheet_height - 20)
            page.show_pdf_page(rect2, src_doc, i + 1)

        pct = 15 + int((i + 1) / total_pages * 75)
        send_progress(pct, f"Arranged sheet {out_doc.page_count}")

    out_doc.save(output_path, garbage=4, deflate=True)
    out_doc.close()
    src_doc.close()
    send_progress(100, "Print layout optimization complete")

def main():
    if len(sys.argv) < 3:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "merge":
            raw_paths = sys.argv[2]
            try:
                paths = json.loads(raw_paths)
            except:
                paths = [p.strip().strip('"').strip("'") for p in raw_paths.replace('[', '').replace(']', '').split(',') if p.strip()]
            output_file = sys.argv[3]
            merge_pdfs(paths, output_file)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "split":
            input_file = sys.argv[2]
            output_dir = sys.argv[3]
            split_mode = sys.argv[4] if len(sys.argv) > 4 else "every_page"
            page_range = sys.argv[5] if len(sys.argv) > 5 else None
            files = split_pdf(input_file, output_dir, split_mode, page_range)
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': files, 'outputPath': output_dir})}")

        elif action == "compress":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            compress_pdf(input_file, output_file)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "rotate":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            degrees = int(sys.argv[4]) if len(sys.argv) > 4 else 90
            rotate_pdf(input_file, output_file, degrees)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "watermark":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            text = sys.argv[4] if len(sys.argv) > 4 else "CONFIDENTIAL"
            add_watermark(input_file, output_file, text)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "page_numbers":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            add_page_numbers(input_file, output_file)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "extract_images":
            input_file = sys.argv[2]
            output_dir = sys.argv[3]
            files = extract_pdf_images(input_file, output_dir)
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': files, 'outputPath': output_dir})}")

        elif action == "extract_tables":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            extract_pdf_tables(input_file, output_file)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        elif action == "print_optimize":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            optimize_print_pdf(input_file, output_file)
            size = os.path.getsize(output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")

        else:
            print(json.dumps({"success": False, "error": f"Unknown action: {action}"}))
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)

if __name__ == "__main__":
    main()
