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

def markdown_to_pdf(input_path, output_path):
    send_progress(15, "Reading Markdown content...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        md_text = f.read()

    send_progress(30, "Rendering Markdown layout to PDF...")
    doc = fitz.open()
    page_width, page_height = 595, 842
    margin = 50
    
    lines = md_text.splitlines()
    page = doc.new_page(width=page_width, height=page_height)
    y = margin

    for line in lines:
        if y > page_height - margin:
            page = doc.new_page(width=page_width, height=page_height)
            y = margin

        if line.startswith("# "):
            page.insert_text(fitz.Point(margin, y), line[2:], fontsize=18, color=(0.1, 0.2, 0.4))
            y += 24
        elif line.startswith("## "):
            page.insert_text(fitz.Point(margin, y), line[3:], fontsize=14, color=(0.2, 0.3, 0.5))
            y += 20
        elif line.startswith("### "):
            page.insert_text(fitz.Point(margin, y), line[4:], fontsize=12, color=(0.3, 0.3, 0.3))
            y += 18
        elif line.startswith("- ") or line.startswith("* "):
            page.insert_text(fitz.Point(margin + 10, y), f"• {line[2:]}", fontsize=10)
            y += 14
        else:
            page.insert_text(fitz.Point(margin, y), line, fontsize=10)
            y += 14

    doc.save(output_path)
    doc.close()
    send_progress(100, "Markdown to PDF complete")

def excel_to_pdf(input_path, output_path):
    send_progress(15, "Loading spreadsheet data...")
    if input_path.endswith('.csv'):
        df = pd.read_csv(input_path)
    else:
        df = pd.read_excel(input_path)

    send_progress(40, "Rendering paginated tabular PDF...")
    doc = fitz.open()
    page_width, page_height = 842, 595 # Landscape A4
    margin = 40
    
    # Simple table renderer
    headers = list(df.columns)
    col_width = (page_width - 2 * margin) / max(1, len(headers))
    row_height = 18
    max_rows_per_page = int((page_height - 2 * margin - 30) / row_height)

    total_rows = len(df)
    for chunk_start in range(0, max(1, total_rows), max_rows_per_page):
        page = doc.new_page(width=page_width, height=page_height)
        y = margin + 15
        
        # Header row
        for c_idx, h in enumerate(headers):
            rect = fitz.Rect(margin + c_idx * col_width, y - 12, margin + (c_idx + 1) * col_width, y + 4)
            page.draw_rect(rect, color=(0.8, 0.8, 0.8), fill=(0.92, 0.94, 0.98))
            page.insert_text(fitz.Point(margin + c_idx * col_width + 4, y), str(h)[:18], fontsize=9)
        y += row_height

        # Data rows
        chunk = df.iloc[chunk_start : chunk_start + max_rows_per_page]
        for _, row in chunk.iterrows():
            for c_idx, val in enumerate(row):
                page.insert_text(fitz.Point(margin + c_idx * col_width + 4, y), str(val)[:18], fontsize=8)
            y += row_height

    doc.save(output_path)
    doc.close()
    send_progress(100, "Excel/CSV to PDF complete")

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
        elif conversion_type == "markdown_to_pdf":
            markdown_to_pdf(input_file, output_file)
        elif conversion_type == "excel_to_pdf":
            excel_to_pdf(input_file, output_file)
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
