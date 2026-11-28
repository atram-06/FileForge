import sys
import os
import json
import fitz  # PyMuPDF
from docx import Document
from docx.shared import Inches, Pt, RGBColor

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def pdf_to_docx(input_path, output_path):
    send_progress(10, "Opening PDF document...")
    doc = fitz.open(input_path)
    total_pages = len(doc)
    
    docx_doc = Document()
    send_progress(25, f"Processing {total_pages} pages...")

    for i, page in enumerate(doc):
        text = page.get_text("text")
        if text.strip():
            for line in text.splitlines():
                if line.strip():
                    docx_doc.add_paragraph(line)
        if i < total_pages - 1:
            docx_doc.add_page_break()
        pct = 25 + int((i + 1) / total_pages * 60)
        send_progress(pct, f"Converted page {i + 1} of {total_pages}")

    send_progress(90, "Saving DOCX file...")
    docx_doc.save(output_path)
    doc.close()
    send_progress(100, "PDF to DOCX complete")

def pdf_to_txt(input_path, output_path):
    send_progress(10, "Opening PDF document...")
    doc = fitz.open(input_path)
    total_pages = len(doc)
    
    all_text = []
    for i, page in enumerate(doc):
        all_text.append(f"--- Page {i + 1} ---\n")
        all_text.append(page.get_text("text"))
        all_text.append("\n\n")
        pct = 10 + int((i + 1) / total_pages * 75)
        send_progress(pct, f"Extracting page {i + 1} of {total_pages}")

    send_progress(90, "Writing TXT file...")
    with open(output_path, "w", encoding="utf-8") as f:
        f.writelines(all_text)
    doc.close()
    send_progress(100, "PDF to TXT complete")

def txt_to_pdf(input_path, output_path):
    send_progress(15, "Reading text file...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        lines = f.readlines()

    send_progress(30, "Generating paginated PDF...")
    doc = fitz.open()
    
    # Page settings: standard A4 (595 x 842 points)
    page_width, page_height = 595, 842
    margin = 50
    line_height = 14
    max_lines_per_page = int((page_height - 2 * margin) / line_height)

    chunks = [lines[i:i + max_lines_per_page] for i in range(0, len(lines), max_lines_per_page)]
    if not chunks:
        chunks = [[""]]

    for page_idx, chunk in enumerate(chunks):
        page = doc.new_page(width=page_width, height=page_height)
        y = margin + line_height
        for line in chunk:
            page.insert_text(fitz.Point(margin, y), line.rstrip("\n\r"), fontsize=10)
            y += line_height
        # Footer
        footer_text = f"Page {page_idx + 1} of {len(chunks)}"
        page.insert_text(fitz.Point(page_width - margin - 80, page_height - 25), footer_text, fontsize=8)
        pct = 30 + int((page_idx + 1) / len(chunks) * 60)
        send_progress(pct, f"Rendered page {page_idx + 1} of {len(chunks)}")

    send_progress(95, "Saving PDF...")
    doc.save(output_path)
    doc.close()
    send_progress(100, "TXT to PDF complete")

def docx_to_pdf(input_path, output_path):
    send_progress(15, "Reading DOCX paragraphs...")
    docx_doc = Document(input_path)
    
    lines = []
    for p in docx_doc.paragraphs:
        lines.append(p.text)
    for table in docx_doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells)
            lines.append(row_text)

    # Use PDF generator
    doc = fitz.open()
    page_width, page_height = 595, 842
    margin = 50
    line_height = 15
    max_lines_per_page = int((page_height - 2 * margin) / line_height)
    
    chunks = [lines[i:i + max_lines_per_page] for i in range(0, len(lines), max_lines_per_page)]
    if not chunks:
        chunks = [[""]]

    for page_idx, chunk in enumerate(chunks):
        page = doc.new_page(width=page_width, height=page_height)
        y = margin + line_height
        for line in chunk:
            page.insert_text(fitz.Point(margin, y), line.rstrip("\n\r"), fontsize=10)
            y += line_height
        footer_text = f"Page {page_idx + 1} of {len(chunks)}"
        page.insert_text(fitz.Point(page_width - margin - 80, page_height - 25), footer_text, fontsize=8)

    doc.save(output_path)
    doc.close()
    send_progress(100, "DOCX to PDF complete")

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    conversion_type = sys.argv[1].lower()
    input_file = sys.argv[2]
    output_file = sys.argv[3]

    if not os.path.exists(input_file):
        print(json.dumps({"success": False, "error": f"Input file not found: {input_file}"}))
        sys.exit(1)

    try:
        if conversion_type == "pdf_to_docx":
            pdf_to_docx(input_file, output_file)
        elif conversion_type == "pdf_to_txt":
            pdf_to_txt(input_file, output_file)
        elif conversion_type == "txt_to_pdf":
            txt_to_pdf(input_file, output_file)
        elif conversion_type == "docx_to_pdf":
            docx_to_pdf(input_file, output_file)
        else:
            print(json.dumps({"success": False, "error": f"Unknown conversion type: {conversion_type}"}))
            sys.exit(1)

        size = os.path.getsize(output_file)
        print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)

if __name__ == "__main__":
    main()
