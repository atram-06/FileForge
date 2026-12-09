import sys
import os
import json
import html
import zipfile
import re
import fitz  # PyMuPDF
from docx import Document
import markdown as md_lib
import pandas as pd
from defusedxml import ElementTree as DefusedET


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def render_html_to_pdf(html_content, output_path, page_width=595, page_height=842, margin=42):
    """Render HTML+CSS to a multi-page PDF using PyMuPDF Story (100% offline)."""
    mediabox = fitz.Rect(0, 0, page_width, page_height)
    content_rect = fitz.Rect(margin, margin, page_width - margin, page_height - margin)
    story = fitz.Story(html=html_content)
    writer = fitz.DocumentWriter(output_path)
    more = True
    while more:
        device = writer.begin_page(mediabox)
        more, _ = story.place(content_rect)
        story.draw(device, None)
        writer.end_page()
    writer.close()


def pdf_to_docx(input_path, output_path):
    send_progress(10, "Opening PDF document...")
    doc = fitz.open(input_path)
    total_pages = max(1, len(doc))

    docx_doc = Document()
    send_progress(20, f"Extracting text and structure from {total_pages} page(s)...")

    for i, page in enumerate(doc):
        blocks = page.get_text("dict").get("blocks", [])
        wrote_content = False
        for block in blocks:
            if block.get("type") == 0:
                lines_text = []
                max_size = 0.0
                for line in block.get("lines", []):
                    spans = line.get("spans", [])
                    line_str = "".join(s.get("text", "") for s in spans).strip()
                    for s in spans:
                        if s.get("size", 0) > max_size:
                            max_size = float(s.get("size", 0))
                    if line_str:
                        lines_text.append(line_str)
                paragraph_text = " ".join(lines_text).strip()
                if paragraph_text:
                    if max_size >= 16:
                        docx_doc.add_heading(paragraph_text, level=1)
                    elif max_size >= 13:
                        docx_doc.add_heading(paragraph_text, level=2)
                    else:
                        docx_doc.add_paragraph(paragraph_text)
                    wrote_content = True
        if not wrote_content:
            plain = page.get_text("text").strip()
            if plain:
                for line in plain.splitlines():
                    if line.strip():
                        docx_doc.add_paragraph(line.strip())
        if i < total_pages - 1:
            docx_doc.add_page_break()
        pct = 20 + int((i + 1) / total_pages * 65)
        send_progress(pct, f"Converted page {i + 1} of {total_pages}")

    send_progress(92, "Saving DOCX file...")
    docx_doc.save(output_path)
    doc.close()
    send_progress(100, "PDF to DOCX complete (text & heading fidelity preserved; complex vector layouts simplified)")


def pdf_to_txt(input_path, output_path):
    send_progress(10, "Opening PDF document...")
    doc = fitz.open(input_path)
    total_pages = max(1, len(doc))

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
        content = f.read()

    send_progress(40, "Rendering paginated wrapped PDF...")
    escaped = html.escape(content).replace("\n", "<br/>")
    html_doc = f"""
    <html><head><style>
      body {{ font-family: Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1e293b; }}
      p {{ margin: 0 0 6pt 0; white-space: pre-wrap; }}
    </style></head><body><p>{escaped}</p></body></html>
    """
    render_html_to_pdf(html_doc, output_path)
    send_progress(100, "TXT to PDF complete")


def txt_to_docx(input_path, output_path):
    send_progress(20, "Reading plain text file...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        text = f.read()

    send_progress(55, "Building DOCX document...")
    docx_doc = Document()
    for line in text.splitlines():
        docx_doc.add_paragraph(line)

    docx_doc.save(output_path)
    send_progress(100, "TXT to DOCX complete")


def docx_to_txt(input_path, output_path):
    send_progress(20, "Reading DOCX content...")
    docx_doc = Document(input_path)
    parts = []
    for p in docx_doc.paragraphs:
        parts.append(p.text)
    for table in docx_doc.tables:
        for row in table.rows:
            parts.append(" | ".join(cell.text.strip() for cell in row.cells))

    send_progress(75, "Writing UTF-8 text file...")
    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(parts))
    send_progress(100, "DOCX to TXT complete")


def docx_to_pdf(input_path, output_path):
    send_progress(15, "Reading DOCX structure...")
    docx_doc = Document(input_path)

    body_parts = []
    for p in docx_doc.paragraphs:
        style_name = (p.style.name or "").lower() if p.style else ""
        text = html.escape(p.text)
        if not text.strip():
            body_parts.append("<p>&nbsp;</p>")
        elif "heading 1" in style_name or "title" in style_name:
            body_parts.append(f"<h1>{text}</h1>")
        elif "heading 2" in style_name:
            body_parts.append(f"<h2>{text}</h2>")
        elif "heading 3" in style_name:
            body_parts.append(f"<h3>{text}</h3>")
        else:
            run_html = []
            for r in p.runs:
                rt = html.escape(r.text)
                if r.bold:
                    rt = f"<b>{rt}</b>"
                if r.italic:
                    rt = f"<i>{rt}</i>"
                if r.underline:
                    rt = f"<u>{rt}</u>"
                run_html.append(rt)
            body_parts.append(f"<p>{''.join(run_html) if run_html else text}</p>")

    for table in docx_doc.tables:
        rows_html = []
        for r_idx, row in enumerate(table.rows):
            tag = "th" if r_idx == 0 else "td"
            cells = "".join(f"<{tag}>{html.escape(c.text.strip())}</{tag}>" for c in row.cells)
            rows_html.append(f"<tr>{cells}</tr>")
        body_parts.append(f"<table>{''.join(rows_html)}</table>")

    send_progress(55, "Rendering DOCX layout to PDF...")
    html_doc = f"""
    <html><head><style>
      body {{ font-family: Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #0f172a; }}
      h1 {{ font-size: 18pt; color: #1e293b; margin: 12pt 0 6pt 0; }}
      h2 {{ font-size: 14pt; color: #334155; margin: 10pt 0 4pt 0; }}
      h3 {{ font-size: 12pt; color: #475569; margin: 8pt 0 4pt 0; }}
      p {{ margin: 0 0 6pt 0; }}
      table {{ width: 100%; border-collapse: collapse; margin: 8pt 0; }}
      th, td {{ border: 1px solid #cbd5e1; padding: 4pt 6pt; font-size: 9.5pt; text-align: left; }}
      th {{ background-color: #f1f5f9; font-weight: bold; }}
    </style></head><body>{''.join(body_parts) or '<p></p>'}</body></html>
    """
    render_html_to_pdf(html_doc, output_path)
    send_progress(100, "DOCX to PDF complete")


def markdown_to_pdf(input_path, output_path):
    send_progress(15, "Reading Markdown content...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        md_text = f.read()

    send_progress(45, "Rendering Markdown to formatted PDF...")
    rendered = md_lib.markdown(md_text, extensions=["tables", "fenced_code"])
    html_doc = f"""
    <html><head><style>
      body {{ font-family: Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.5; color: #0f172a; }}
      h1 {{ font-size: 20pt; color: #1e1b4b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4pt; }}
      h2 {{ font-size: 15pt; color: #312e81; margin-top: 12pt; }}
      h3 {{ font-size: 12pt; color: #4338ca; margin-top: 10pt; }}
      code, pre {{ font-family: Courier, monospace; background-color: #f8fafc; font-size: 9pt; }}
      pre {{ padding: 8pt; border: 1px solid #e2e8f0; }}
      table {{ width: 100%; border-collapse: collapse; margin: 8pt 0; }}
      th, td {{ border: 1px solid #cbd5e1; padding: 4pt 6pt; font-size: 9.5pt; }}
      th {{ background-color: #eef2ff; }}
      blockquote {{ border-left: 3px solid #6366f1; padding-left: 8pt; color: #475569; }}
    </style></head><body>{rendered}</body></html>
    """
    render_html_to_pdf(html_doc, output_path)
    send_progress(100, "Markdown to PDF complete")


def markdown_to_docx(input_path, output_path):
    send_progress(15, "Reading Markdown content...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        lines = f.read().splitlines()

    send_progress(50, "Constructing DOCX headings and paragraphs...")
    docx_doc = Document()
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("### "):
            docx_doc.add_heading(stripped[4:], level=3)
        elif stripped.startswith("## "):
            docx_doc.add_heading(stripped[3:], level=2)
        elif stripped.startswith("# "):
            docx_doc.add_heading(stripped[2:], level=1)
        elif stripped.startswith("- ") or stripped.startswith("* "):
            docx_doc.add_paragraph(stripped[2:], style="List Bullet")
        else:
            docx_doc.add_paragraph(line)

    docx_doc.save(output_path)
    send_progress(100, "Markdown to DOCX complete")


def html_to_pdf(input_path, output_path):
    send_progress(20, "Reading HTML document...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        raw_html = f.read()

    send_progress(55, "Rendering HTML layout to PDF...")
    render_html_to_pdf(raw_html, output_path)
    send_progress(100, "HTML to PDF complete")


def excel_to_pdf(input_path, output_path):
    send_progress(15, "Loading spreadsheet data...")
    if input_path.lower().endswith(".csv"):
        df = pd.read_csv(input_path)
    else:
        df = pd.read_excel(input_path)

    send_progress(50, "Rendering paginated tabular PDF...")
    headers_html = "".join(f"<th>{html.escape(str(h))}</th>" for h in df.columns)
    rows_html = []
    for _, row in df.iterrows():
        cells = "".join(f"<td>{html.escape(str('' if pd.isna(v) else v))}</td>" for v in row)
        rows_html.append(f"<tr>{cells}</tr>")

    html_doc = f"""
    <html><head><style>
      body {{ font-family: Helvetica, Arial, sans-serif; font-size: 8.5pt; color: #0f172a; }}
      table {{ width: 100%; border-collapse: collapse; }}
      th, td {{ border: 1px solid #cbd5e1; padding: 3pt 5pt; text-align: left; word-wrap: break-word; }}
      th {{ background-color: #eef2ff; color: #1e1b4b; font-weight: bold; }}
    </style></head><body><table><thead><tr>{headers_html}</tr></thead><tbody>{''.join(rows_html)}</tbody></table></body></html>
    """
    render_html_to_pdf(html_doc, output_path, page_width=842, page_height=595, margin=32)
    send_progress(100, "Excel/CSV to PDF complete")


def csv_to_xlsx(input_path, output_path):
    send_progress(25, "Reading CSV spreadsheet...")
    df = pd.read_csv(input_path)
    send_progress(70, "Writing Excel XLSX workbook...")
    df.to_excel(output_path, index=False, engine="openpyxl")
    send_progress(100, "CSV to XLSX complete")


def xlsx_to_csv(input_path, output_path):
    send_progress(25, "Reading Excel XLSX workbook...")
    df = pd.read_excel(input_path, engine="openpyxl")
    send_progress(70, "Writing CSV file...")
    df.to_csv(output_path, index=False)
    send_progress(100, "XLSX to CSV complete")


def pptx_to_pdf(input_path, output_path):
    send_progress(15, "Extracting PowerPoint slides...")
    if not zipfile.is_zipfile(input_path):
        raise ValueError("Invalid PPTX file (expected OpenXML ZIP container)")

    slides_html = []
    with zipfile.ZipFile(input_path, "r") as zf:
        slide_names = [
            n for n in zf.namelist()
            if re.match(r"^ppt/slides/slide\d+\.xml$", n)
        ]
        slide_names.sort(key=lambda s: int(re.search(r"slide(\d+)\.xml$", s).group(1)))

        if not slide_names:
            raise ValueError("No slides found in PPTX presentation")

        total = len(slide_names)
        for idx, sname in enumerate(slide_names):
            xml_bytes = zf.read(sname)
            root = DefusedET.fromstring(xml_bytes)
            texts = []
            for elem in root.iter():
                if elem.tag.endswith("}p"):
                    para_chunks = [t.text for t in elem.iter() if t.tag.endswith("}t") and t.text]
                    line = "".join(para_chunks).strip()
                    if line:
                        texts.append(line)
            title = html.escape(texts[0]) if texts else f"Slide {idx + 1}"
            bullets = "".join(f"<li>{html.escape(t)}</li>" for t in texts[1:])
            slides_html.append(
                f"<div class='slide'><div class='snum'>Slide {idx + 1} of {total}</div>"
                f"<h2>{title}</h2><ul>{bullets}</ul></div>"
            )
            send_progress(15 + int((idx + 1) / total * 60), f"Parsed slide {idx + 1} of {total}")

    send_progress(85, "Rendering presentation slides to PDF...")
    html_doc = f"""
    <html><head><style>
      body {{ font-family: Helvetica, Arial, sans-serif; color: #0f172a; }}
      .slide {{ border: 1px solid #cbd5e1; padding: 18pt; margin-bottom: 14pt; background: #ffffff; page-break-after: always; }}
      .snum {{ font-size: 8.5pt; color: #6366f1; font-weight: bold; margin-bottom: 6pt; }}
      h2 {{ font-size: 18pt; margin: 0 0 10pt 0; color: #1e293b; }}
      ul {{ margin: 0; padding-left: 16pt; }}
      li {{ font-size: 11.5pt; margin-bottom: 5pt; line-height: 1.4; }}
    </style></head><body>{''.join(slides_html)}</body></html>
    """
    render_html_to_pdf(html_doc, output_path, page_width=842, page_height=595, margin=36)
    send_progress(100, "PPTX to PDF complete (slide text & hierarchy preserved; animations/complex shapes omitted)")


def main():
    if len(sys.argv) < 4:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    conversion_type = sys.argv[1].lower()
    input_file = sys.argv[2]
    output_file = sys.argv[3]

    if not os.path.exists(input_file):
        print(f"RESULT:{json.dumps({'success': False, 'error': f'Input file not found: {input_file}'})}")
        sys.exit(1)

    out_dir = os.path.dirname(os.path.abspath(output_file))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)

    try:
        dispatch = {
            "pdf_to_docx": pdf_to_docx,
            "pdf_to_txt": pdf_to_txt,
            "txt_to_pdf": txt_to_pdf,
            "txt_to_docx": txt_to_docx,
            "docx_to_txt": docx_to_txt,
            "docx_to_pdf": docx_to_pdf,
            "markdown_to_pdf": markdown_to_pdf,
            "markdown_to_docx": markdown_to_docx,
            "html_to_pdf": html_to_pdf,
            "excel_to_pdf": excel_to_pdf,
            "csv_to_xlsx": csv_to_xlsx,
            "xlsx_to_csv": xlsx_to_csv,
            "pptx_to_pdf": pptx_to_pdf,
        }
        fn = dispatch.get(conversion_type)
        if not fn:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown conversion type: {conversion_type}'})}")
            sys.exit(1)

        fn(input_file, output_file)
        size = os.path.getsize(output_file)
        print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
