import sys
import os
import json
import base64
import fitz  # PyMuPDF
import pandas as pd


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def parse_page_spec(spec_str, total_pages):
    """Parse 1-based page specification like '1-3, 5, 7-9' into validated 0-based indices."""
    if not spec_str or not str(spec_str).strip():
        raise ValueError("Page specification cannot be empty")
    indices = []
    for part in str(spec_str).split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            bounds = token.split("-", 1)
            if len(bounds) != 2 or not bounds[0].strip().isdigit() or not bounds[1].strip().isdigit():
                raise ValueError(f"Invalid page range: '{token}'")
            start = int(bounds[0].strip())
            end = int(bounds[1].strip())
            if start < 1 or end < 1 or start > total_pages or end > total_pages or start > end:
                raise ValueError(f"Page range {start}-{end} is out of bounds (document has {total_pages} pages)")
            indices.extend(range(start - 1, end))
        else:
            if not token.isdigit():
                raise ValueError(f"Invalid page number: '{token}'")
            p = int(token)
            if p < 1 or p > total_pages:
                raise ValueError(f"Page {p} is out of bounds (document has {total_pages} pages)")
            indices.append(p - 1)
    if not indices:
        raise ValueError("No valid pages specified")
    return indices


def parse_multi_ranges(spec_str, total_pages):
    """Parse comma-separated ranges into separate lists of 0-based indices."""
    groups = []
    for part in str(spec_str).split(","):
        token = part.strip()
        if token:
            groups.append((token, parse_page_spec(token, total_pages)))
    if not groups:
        raise ValueError("No valid page ranges specified")
    return groups


def merge_pdfs(input_paths, output_path):
    if not input_paths:
        raise ValueError("At least one PDF file is required to merge")
    send_progress(10, f"Merging {len(input_paths)} PDF file(s)...")
    result_doc = fitz.open()

    for i, p in enumerate(input_paths):
        if not os.path.exists(p):
            raise FileNotFoundError(f"PDF file not found: {p}")
        send_progress(10 + int((i + 1) / len(input_paths) * 75), f"Appending {os.path.basename(p)}...")
        sub_doc = fitz.open(p)
        result_doc.insert_pdf(sub_doc)
        sub_doc.close()

    send_progress(90, "Writing merged PDF...")
    result_doc.save(output_path, garbage=4, deflate=True)
    result_doc.close()
    send_progress(100, f"Successfully merged {len(input_paths)} file(s)")


def split_pdf(input_path, output_dir, split_mode="every_page", page_range=None, split_every_n=2):
    send_progress(10, "Opening PDF for splitting...")
    doc = fitz.open(input_path)
    total_pages = len(doc)
    if total_pages == 0:
        raise ValueError("Cannot split an empty PDF")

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
            send_progress(10 + int((i + 1) / total_pages * 85), f"Split page {i + 1} of {total_pages}")

    elif split_mode == "every_n":
        n = max(1, int(split_every_n or 2))
        chunk_idx = 0
        for start in range(0, total_pages, n):
            end = min(total_pages - 1, start + n - 1)
            chunk_idx += 1
            sub_doc = fitz.open()
            sub_doc.insert_pdf(doc, from_page=start, to_page=end)
            out_file = os.path.join(output_dir, f"{base_name}_part_{chunk_idx}_p{start + 1}-{end + 1}.pdf")
            sub_doc.save(out_file, garbage=4, deflate=True)
            sub_doc.close()
            out_files.append(out_file)
            send_progress(10 + int((end + 1) / total_pages * 85), f"Created part {chunk_idx} (pages {start + 1}-{end + 1})")

    elif split_mode == "extract_pages":
        indices = parse_page_spec(page_range, total_pages)
        sub_doc = fitz.open()
        for idx in indices:
            sub_doc.insert_pdf(doc, from_page=idx, to_page=idx)
        out_file = os.path.join(output_dir, f"{base_name}_extracted.pdf")
        sub_doc.save(out_file, garbage=4, deflate=True)
        sub_doc.close()
        out_files.append(out_file)

    elif split_mode == "custom_ranges":
        groups = parse_multi_ranges(page_range, total_pages)
        for g_idx, (label, indices) in enumerate(groups):
            sub_doc = fitz.open()
            for idx in indices:
                sub_doc.insert_pdf(doc, from_page=idx, to_page=idx)
            safe_label = label.replace(" ", "")
            out_file = os.path.join(output_dir, f"{base_name}_pages_{safe_label}.pdf")
            sub_doc.save(out_file, garbage=4, deflate=True)
            sub_doc.close()
            out_files.append(out_file)
            send_progress(10 + int((g_idx + 1) / len(groups) * 85), f"Extracted range {label}")

    else:
        # Single range default
        indices = parse_page_spec(page_range or f"1-{total_pages}", total_pages)
        sub_doc = fitz.open()
        for idx in indices:
            sub_doc.insert_pdf(doc, from_page=idx, to_page=idx)
        out_file = os.path.join(output_dir, f"{base_name}_range.pdf")
        sub_doc.save(out_file, garbage=4, deflate=True)
        sub_doc.close()
        out_files.append(out_file)

    doc.close()
    send_progress(100, f"PDF split complete ({len(out_files)} file(s) created)")
    return out_files


def compress_pdf(input_path, output_path, profile="balanced"):
    send_progress(15, "Analyzing PDF structure for compression...")
    doc = fitz.open(input_path)
    if str(profile).lower() in ("fast", "high_compression", "aggressive"):
        send_progress(45, "Rewriting and downsampling embedded images...")
        doc.rewrite_images(dpi_threshold=150, dpi_target=96, quality=65)
    send_progress(70, "Optimizing stream objects, fonts, and compressed cross-references...")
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


def rotate_pdf(input_path, output_path, degrees=90, page_range=None):
    send_progress(15, f"Rotating pages by {degrees} degrees...")
    doc = fitz.open(input_path)
    total = len(doc)
    targets = set(parse_page_spec(page_range, total)) if page_range else set(range(total))
    for i, page in enumerate(doc):
        if i in targets:
            page.set_rotation((page.rotation + degrees) % 360)
        send_progress(15 + int((i + 1) / max(1, total) * 75), f"Processed page {i + 1}")
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Rotation complete")


def delete_pages(input_path, output_path, page_range):
    doc = fitz.open(input_path)
    total = len(doc)
    to_delete = sorted(set(parse_page_spec(page_range, total)), reverse=True)
    if len(to_delete) >= total:
        doc.close()
        raise ValueError("Cannot delete all pages from a PDF document")
    send_progress(30, f"Deleting {len(to_delete)} page(s)...")
    for idx in to_delete:
        doc.delete_page(idx)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, f"Deleted {len(to_delete)} page(s)")


def rearrange_pages(input_path, output_path, page_order):
    doc = fitz.open(input_path)
    total = len(doc)
    indices = parse_page_spec(page_order, total)
    send_progress(40, f"Rearranging {len(indices)} page(s)...")
    doc.select(indices)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Page rearrangement complete")


def duplicate_pages(input_path, output_path, page_range):
    doc = fitz.open(input_path)
    total = len(doc)
    dup_set = set(parse_page_spec(page_range, total))
    new_order = []
    for i in range(total):
        new_order.append(i)
        if i in dup_set:
            new_order.append(i)
    send_progress(45, f"Duplicating {len(dup_set)} page(s)...")
    doc.select(new_order)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Page duplication complete")


def add_watermark(input_path, output_path, text="CONFIDENTIAL", opacity=0.3, font_size=42, angle=45):
    send_progress(15, f"Applying watermark '{text}'...")
    doc = fitz.open(input_path)
    total = max(1, len(doc))
    for i, page in enumerate(doc):
        rect = page.rect
        center = fitz.Point(rect.width / 2, rect.height / 2)
        page.insert_text(
            fitz.Point(rect.width * 0.2, rect.height * 0.55),
            text,
            fontsize=float(font_size),
            color=(0.55, 0.55, 0.55),
            fill_opacity=max(0.05, min(1.0, float(opacity))),
            morph=(center, fitz.Matrix(float(angle))),
            overlay=True
        )
        send_progress(15 + int((i + 1) / total * 75), f"Watermarked page {i + 1}")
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
        elif position == "top-right":
            pos = fitz.Point(rect.width - 120, 28)
        else:
            pos = fitz.Point(40, rect.height - 25)

        page.insert_text(pos, label, fontsize=9, color=(0.3, 0.3, 0.3))
        send_progress(15 + int((i + 1) / max(1, total_pages) * 75), f"Numbered page {i + 1} of {total_pages}")

    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "Page numbering complete")


def extract_pdf_images(input_path, output_dir):
    send_progress(10, "Scanning PDF for embedded images...")
    doc = fitz.open(input_path)
    os.makedirs(output_dir, exist_ok=True)
    image_count = 0
    out_files = []
    seen_xrefs = set()

    for page in doc:
        for img_info in page.get_images(full=True):
            xref = img_info[0]
            if xref in seen_xrefs:
                continue
            seen_xrefs.add(xref)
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
    send_progress(100, f"Extracted {image_count} embedded image(s)")
    return out_files


def extract_pdf_text(input_path, output_path):
    send_progress(15, "Extracting text from PDF...")
    doc = fitz.open(input_path)
    total = max(1, len(doc))
    chunks = []
    for i, page in enumerate(doc):
        chunks.append(f"--- Page {i + 1} ---\n{page.get_text('text')}\n")
        send_progress(15 + int((i + 1) / total * 75), f"Extracted page {i + 1}")
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(chunks))
    doc.close()
    send_progress(100, "Text extraction complete")


def extract_pdf_tables(input_path, output_path):
    send_progress(15, "Locating tables in PDF document...")
    doc = fitz.open(input_path)
    all_dfs = []

    for page in doc:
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
    if output_path.lower().endswith(".xlsx"):
        combined_df.to_excel(output_path, index=False)
    else:
        combined_df.to_csv(output_path, index=False)

    send_progress(100, f"Table extraction complete ({len(combined_df)} rows)")


def edit_metadata(input_path, output_path, metadata_dict):
    send_progress(25, "Updating PDF document metadata...")
    doc = fitz.open(input_path)
    current = doc.metadata or {}
    for k in ("title", "author", "subject", "keywords", "creator"):
        if k in metadata_dict and metadata_dict[k] is not None:
            current[k] = str(metadata_dict[k])
    doc.set_metadata(current)
    doc.save(output_path, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "PDF metadata updated")


def protect_pdf(input_path, output_path, password):
    if not password:
        raise ValueError("A non-empty password is required to protect the PDF")
    send_progress(30, "Encrypting PDF with AES-256...")
    doc = fitz.open(input_path)
    perm = int(
        fitz.PDF_PERM_ACCESSIBILITY
        | fitz.PDF_PERM_PRINT
        | fitz.PDF_PERM_COPY
    )
    doc.save(
        output_path,
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw=str(password),
        owner_pw=str(password),
        permissions=perm,
        garbage=4,
        deflate=True
    )
    doc.close()
    send_progress(100, "PDF password protection applied")


def unlock_pdf(input_path, output_path, password):
    if not password:
        raise ValueError("Please provide the current PDF password to unlock")
    send_progress(30, "Verifying password and decrypting PDF...")
    doc = fitz.open(input_path)
    if doc.needs_pass:
        auth = doc.authenticate(str(password))
        if auth == 0:
            doc.close()
            raise ValueError("Incorrect PDF password")
    doc.save(output_path, encryption=fitz.PDF_ENCRYPT_NONE, garbage=4, deflate=True)
    doc.close()
    send_progress(100, "PDF password removed")


def optimize_print_pdf(input_path, output_path, nup=2, grayscale=True):
    nup = 4 if int(nup or 2) >= 4 else 2
    send_progress(15, f"Optimizing PDF for print ({nup}-up, grayscale={grayscale})...")
    src_doc = fitz.open(input_path)
    out_doc = fitz.open()
    total_pages = len(src_doc)
    sheet_width, sheet_height = 842, 595

    for i in range(0, total_pages, nup):
        page = out_doc.new_page(width=sheet_width, height=sheet_height)
        if nup == 2:
            slots = [
                fitz.Rect(20, 20, sheet_width / 2 - 10, sheet_height - 20),
                fitz.Rect(sheet_width / 2 + 10, 20, sheet_width - 20, sheet_height - 20),
            ]
        else:
            hw, hh = sheet_width / 2, sheet_height / 2
            slots = [
                fitz.Rect(16, 16, hw - 8, hh - 8),
                fitz.Rect(hw + 8, 16, sheet_width - 16, hh - 8),
                fitz.Rect(16, hh + 8, hw - 8, sheet_height - 16),
                fitz.Rect(hw + 8, hh + 8, sheet_width - 16, sheet_height - 16),
            ]

        for offset, rect in enumerate(slots):
            idx = i + offset
            if idx >= total_pages:
                break
            if grayscale:
                pix = src_doc[idx].get_pixmap(dpi=150, colorspace=fitz.csGRAY)
                page.insert_image(rect, pixmap=pix, keep_proportion=True)
            else:
                page.show_pdf_page(rect, src_doc, idx)

        send_progress(15 + int((min(i + nup, total_pages)) / max(1, total_pages) * 75), f"Arranged sheet {out_doc.page_count}")

    out_doc.save(output_path, garbage=4, deflate=True)
    out_doc.close()
    src_doc.close()
    send_progress(100, "Print layout optimization complete")


def get_info_and_previews(input_path, max_pages=12):
    doc = fitz.open(input_path)
    total_pages = len(doc)
    is_encrypted = bool(doc.is_encrypted or doc.needs_pass)
    metadata = doc.metadata or {}
    previews = []
    if not doc.needs_pass:
        for i in range(min(total_pages, int(max_pages))):
            pix = doc[i].get_pixmap(matrix=fitz.Matrix(0.35, 0.35))
            b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
            previews.append({"page": i + 1, "dataUrl": f"data:image/png;base64,{b64}", "width": pix.width, "height": pix.height})
    doc.close()
    return {
        "pageCount": total_pages,
        "isEncrypted": is_encrypted,
        "metadata": metadata,
        "previews": previews
    }


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "info":
            input_file = sys.argv[2]
            max_p = int(sys.argv[3]) if len(sys.argv) > 3 else 12
            info = get_info_and_previews(input_file, max_p)
            print(f"RESULT:{json.dumps({'success': True, **info})}")
            return

        if action == "merge":
            raw_paths = sys.argv[2]
            try:
                paths = json.loads(raw_paths)
            except Exception:
                paths = [p.strip().strip('"').strip("'") for p in raw_paths.replace("[", "").replace("]", "").split(",") if p.strip()]
            output_file = sys.argv[3]
            merge_pdfs(paths, output_file)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': os.path.getsize(output_file)})}")

        elif action == "split":
            input_file = sys.argv[2]
            output_dir = sys.argv[3]
            split_mode = sys.argv[4] if len(sys.argv) > 4 else "every_page"
            page_range = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != "" else None
            split_every_n = int(sys.argv[6]) if len(sys.argv) > 6 else 2
            files = split_pdf(input_file, output_dir, split_mode, page_range, split_every_n)
            total_size = sum(os.path.getsize(f) for f in files if os.path.exists(f))
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': files, 'outputPath': output_dir, 'outputSize': total_size})}")

        elif action == "compress":
            profile = sys.argv[4] if len(sys.argv) > 4 else "balanced"
            compress_pdf(sys.argv[2], sys.argv[3], profile)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "rotate":
            degrees = int(sys.argv[4]) if len(sys.argv) > 4 else 90
            page_range = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != "" else None
            rotate_pdf(sys.argv[2], sys.argv[3], degrees, page_range)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "delete_pages":
            delete_pages(sys.argv[2], sys.argv[3], sys.argv[4])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "rearrange":
            rearrange_pages(sys.argv[2], sys.argv[3], sys.argv[4])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "duplicate_pages":
            duplicate_pages(sys.argv[2], sys.argv[3], sys.argv[4])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "watermark":
            text = sys.argv[4] if len(sys.argv) > 4 else "CONFIDENTIAL"
            opacity = float(sys.argv[5]) if len(sys.argv) > 5 else 0.3
            add_watermark(sys.argv[2], sys.argv[3], text, opacity)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "page_numbers":
            position = sys.argv[4] if len(sys.argv) > 4 else "bottom-right"
            add_page_numbers(sys.argv[2], sys.argv[3], position=position)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "extract_images":
            files = extract_pdf_images(sys.argv[2], sys.argv[3])
            total_size = sum(os.path.getsize(f) for f in files if os.path.exists(f))
            print(f"RESULT:{json.dumps({'success': True, 'outputFiles': files, 'outputPath': sys.argv[3], 'outputSize': total_size})}")

        elif action == "extract_text":
            extract_pdf_text(sys.argv[2], sys.argv[3])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "extract_tables":
            extract_pdf_tables(sys.argv[2], sys.argv[3])
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "edit_metadata":
            meta = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
            edit_metadata(sys.argv[2], sys.argv[3], meta)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "protect":
            pw = sys.argv[4] if len(sys.argv) > 4 else ""
            protect_pdf(sys.argv[2], sys.argv[3], pw)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "unlock":
            pw = sys.argv[4] if len(sys.argv) > 4 else ""
            unlock_pdf(sys.argv[2], sys.argv[3], pw)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        elif action == "print_optimize":
            nup = int(sys.argv[4]) if len(sys.argv) > 4 else 2
            grayscale = sys.argv[5].lower() != "false" if len(sys.argv) > 5 else True
            optimize_print_pdf(sys.argv[2], sys.argv[3], nup, grayscale)
            print(f"RESULT:{json.dumps({'success': True, 'outputPath': sys.argv[3], 'outputSize': os.path.getsize(sys.argv[3])})}")

        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown action: {action}'})}")
            sys.exit(1)

    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
