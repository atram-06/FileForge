import sys
import os
import json
import csv
import base64
import hashlib
import yaml
import xml.etree.ElementTree as ET
import pandas as pd
import fitz

def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)

def json_to_yaml(input_path, output_path):
    send_progress(20, "Parsing JSON data...")
    with open(input_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    send_progress(60, "Serializing YAML structure...")
    with open(output_path, 'w', encoding='utf-8') as f:
        yaml.dump(data, f, sort_keys=False, indent=2)
    send_progress(100, "JSON to YAML complete")

def yaml_to_json(input_path, output_path):
    send_progress(20, "Parsing YAML data...")
    with open(input_path, 'r', encoding='utf-8') as f:
        data = yaml.safe_load(f)
    send_progress(60, "Serializing formatted JSON...")
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
    send_progress(100, "YAML to JSON complete")

def json_to_xml(input_path, output_path):
    send_progress(20, "Reading JSON data...")
    with open(input_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    send_progress(50, "Constructing XML elements...")
    root = ET.Element("root")
    
    def dict_to_elem(d, parent):
        if isinstance(d, dict):
            for k, v in d.items():
                child = ET.SubElement(parent, str(k))
                dict_to_elem(v, child)
        elif isinstance(d, list):
            for item in d:
                child = ET.SubElement(parent, "item")
                dict_to_elem(item, child)
        else:
            parent.text = str(d)

    dict_to_elem(data, root)
    tree = ET.ElementTree(root)
    tree.write(output_path, encoding='utf-8', xml_declaration=True)
    send_progress(100, "JSON to XML complete")

def xml_to_json(input_path, output_path):
    send_progress(20, "Parsing XML tree...")
    tree = ET.parse(input_path)
    root = tree.getroot()

    def elem_to_dict(elem):
        children = list(elem)
        if not children:
            return elem.text or ""
        d = {}
        for c in children:
            res = elem_to_dict(c)
            if c.tag in d:
                if isinstance(d[c.tag], list):
                    d[c.tag].append(res)
                else:
                    d[c.tag] = [d[c.tag], res]
            else:
                d[c.tag] = res
        return d

    data = {root.tag: elem_to_dict(root)}
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
    send_progress(100, "XML to JSON complete")

def json_to_csv(input_path, output_path):
    send_progress(20, "Parsing tabular JSON records...")
    with open(input_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = [data]
    df = pd.DataFrame(data)
    df.to_csv(output_path, index=False)
    send_progress(100, "JSON to CSV complete")

def csv_to_json(input_path, output_path):
    send_progress(20, "Loading CSV file...")
    df = pd.read_csv(input_path)
    df.to_json(output_path, orient='records', indent=2)
    send_progress(100, "CSV to JSON complete")

def code_to_pdf(input_path, output_path):
    send_progress(15, "Reading source code...")
    with open(input_path, 'r', encoding='utf-8', errors='replace') as f:
        lines = f.readlines()

    send_progress(35, "Generating syntax-annotated PDF...")
    doc = fitz.open()
    page_width, page_height = 595, 842 # A4
    margin = 40
    line_height = 13
    max_lines = int((page_height - 2 * margin - 30) / line_height)

    chunks = [lines[i:i + max_lines] for i in range(0, len(lines), max_lines)]
    if not chunks: chunks = [[""]]

    file_title = os.path.basename(input_path)
    for p_idx, chunk in enumerate(chunks):
        page = doc.new_page(width=page_width, height=page_height)
        # Header banner
        page.draw_rect(fitz.Rect(margin, margin, page_width - margin, margin + 20), color=(0.2, 0.4, 0.7), fill=(0.95, 0.97, 1.0))
        page.insert_text(fitz.Point(margin + 8, margin + 14), f"Source: {file_title} (Page {p_idx + 1} of {len(chunks)})", fontsize=9, color=(0.1, 0.3, 0.6))

        y = margin + 35
        for l_num, line in enumerate(chunk):
            global_line_num = p_idx * max_lines + l_num + 1
            # Line number in gray
            page.insert_text(fitz.Point(margin, y), f"{global_line_num:4d} |", fontsize=8, color=(0.5, 0.5, 0.5))
            # Code line in mono font
            page.insert_text(fitz.Point(margin + 45, y), line.rstrip("\r\n"), fontsize=8, fontname="courier")
            y += line_height

    doc.save(output_path)
    doc.close()
    send_progress(100, "Code to PDF compilation complete")

def calculate_checksums(input_path, output_path):
    send_progress(20, f"Computing cryptographic hashes for {os.path.basename(input_path)}...")
    h_sha256 = hashlib.sha256()
    h_md5 = hashlib.md5()
    h_sha512 = hashlib.sha512()

    with open(input_path, 'rb') as f:
        while chunk := f.read(65536):
            h_sha256.update(chunk)
            h_md5.update(chunk)
            h_sha512.update(chunk)

    report = {
        "file": os.path.basename(input_path),
        "size_bytes": os.path.getsize(input_path),
        "sha256": h_sha256.hexdigest(),
        "md5": h_md5.hexdigest(),
        "sha512": h_sha512.hexdigest()
    }

    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2)

    send_progress(100, "Cryptographic hash generation complete")

def main():
    if len(sys.argv) < 4:
        print(json.dumps({"success": False, "error": "Insufficient arguments"}))
        sys.exit(1)

    action = sys.argv[1].lower()
    input_file = sys.argv[2]
    output_file = sys.argv[3]

    try:
        if action == "json_to_yaml": json_to_yaml(input_file, output_file)
        elif action == "yaml_to_json": yaml_to_json(input_file, output_file)
        elif action == "json_to_xml": json_to_xml(input_file, output_file)
        elif action == "xml_to_json": xml_to_json(input_file, output_file)
        elif action == "json_to_csv": json_to_csv(input_file, output_file)
        elif action == "csv_to_json": csv_to_json(input_file, output_file)
        elif action == "code_to_pdf": code_to_pdf(input_file, output_file)
        elif action == "checksum": calculate_checksums(input_file, output_file)
        else:
            print(json.dumps({"success": False, "error": f"Unknown developer action: {action}"}))
            sys.exit(1)

        size = os.path.getsize(output_file)
        print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)

if __name__ == "__main__":
    main()
