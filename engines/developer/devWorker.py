import sys
import os
import json
import base64
import hashlib
import urllib.parse
import yaml
import xml.etree.ElementTree as ET
from defusedxml import ElementTree as DefusedET
import pandas as pd
import fitz


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def dict_to_xml_string(data, root_tag="root"):
    root = ET.Element(root_tag)

    def build(d, parent):
        if isinstance(d, dict):
            for k, v in d.items():
                tag = str(k).strip().replace(" ", "_") or "item"
                child = ET.SubElement(parent, tag)
                build(v, child)
        elif isinstance(d, list):
            for item in d:
                child = ET.SubElement(parent, "item")
                build(item, child)
        else:
            parent.text = "" if d is None else str(d)

    build(data, root)
    ET.indent(root, space="  ")
    return ET.tostring(root, encoding="unicode", xml_declaration=True)


def xml_elem_to_dict(elem):
    children = list(elem)
    if not children:
        return elem.text or ""
    d = {}
    for c in children:
        res = xml_elem_to_dict(c)
        if c.tag in d:
            if isinstance(d[c.tag], list):
                d[c.tag].append(res)
            else:
                d[c.tag] = [d[c.tag], res]
        else:
            d[c.tag] = res
    return d


def json_to_yaml(input_path, output_path):
    send_progress(20, "Parsing JSON data...")
    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    send_progress(60, "Serializing YAML structure...")
    with open(output_path, "w", encoding="utf-8") as f:
        yaml.safe_dump(data, f, sort_keys=False, indent=2, allow_unicode=True)
    send_progress(100, "JSON to YAML complete")


def yaml_to_json(input_path, output_path):
    send_progress(20, "Parsing YAML data...")
    with open(input_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    send_progress(60, "Serializing formatted JSON...")
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    send_progress(100, "YAML to JSON complete")


def json_to_xml(input_path, output_path):
    send_progress(20, "Reading JSON data...")
    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    send_progress(60, "Constructing formatted XML...")
    xml_str = dict_to_xml_string(data)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(xml_str)
    send_progress(100, "JSON to XML complete")


def xml_to_json(input_path, output_path):
    send_progress(20, "Parsing XML safely...")
    tree = DefusedET.parse(input_path)
    root = tree.getroot()
    data = {root.tag: xml_elem_to_dict(root)}
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    send_progress(100, "XML to JSON complete")


def yaml_to_xml(input_path, output_path):
    send_progress(20, "Parsing YAML...")
    with open(input_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    send_progress(60, "Constructing XML...")
    xml_str = dict_to_xml_string(data)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(xml_str)
    send_progress(100, "YAML to XML complete")


def xml_to_yaml(input_path, output_path):
    send_progress(20, "Parsing XML safely...")
    tree = DefusedET.parse(input_path)
    root = tree.getroot()
    data = {root.tag: xml_elem_to_dict(root)}
    send_progress(60, "Serializing YAML...")
    with open(output_path, "w", encoding="utf-8") as f:
        yaml.safe_dump(data, f, sort_keys=False, indent=2, allow_unicode=True)
    send_progress(100, "XML to YAML complete")


def json_to_csv(input_path, output_path):
    send_progress(20, "Parsing tabular JSON records...")
    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = [data]
    df = pd.DataFrame(data)
    df.to_csv(output_path, index=False)
    send_progress(100, "JSON to CSV complete")


def csv_to_json(input_path, output_path):
    send_progress(20, "Loading CSV file...")
    df = pd.read_csv(input_path)
    df.to_json(output_path, orient="records", indent=2)
    send_progress(100, "CSV to JSON complete")


def format_json_file(input_path, output_path):
    with open(input_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    send_progress(100, "JSON formatted & validated")


def format_xml_file(input_path, output_path):
    tree = DefusedET.parse(input_path)
    root = tree.getroot()
    ET.indent(root, space="  ")
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(ET.tostring(root, encoding="unicode", xml_declaration=True))
    send_progress(100, "XML formatted & validated")


def format_yaml_file(input_path, output_path):
    with open(input_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)
    with open(output_path, "w", encoding="utf-8") as f:
        yaml.safe_dump(data, f, sort_keys=False, indent=2, allow_unicode=True)
    send_progress(100, "YAML formatted & validated")


def code_to_pdf(input_path, output_path):
    send_progress(15, "Reading source code...")
    with open(input_path, "r", encoding="utf-8", errors="replace") as f:
        raw_lines = f.read().splitlines()

    # Wrap long code lines at 95 chars so nothing clips off the right edge
    wrapped_lines = []
    for idx, line in enumerate(raw_lines):
        if len(line) <= 95:
            wrapped_lines.append((str(idx + 1), line))
        else:
            for offset in range(0, len(line), 95):
                lbl = str(idx + 1) if offset == 0 else "  ↳"
                wrapped_lines.append((lbl, line[offset : offset + 95]))

    send_progress(40, "Generating syntax-annotated PDF...")
    doc = fitz.open()
    page_width, page_height = 595, 842
    margin = 36
    line_height = 12.5
    max_lines = int((page_height - 2 * margin - 32) / line_height)

    chunks = [wrapped_lines[i : i + max_lines] for i in range(0, len(wrapped_lines), max_lines)]
    if not chunks:
        chunks = [[("1", "")]]

    file_title = os.path.basename(input_path)
    for p_idx, chunk in enumerate(chunks):
        page = doc.new_page(width=page_width, height=page_height)
        page.draw_rect(
            fitz.Rect(margin, margin, page_width - margin, margin + 20),
            color=(0.2, 0.4, 0.7),
            fill=(0.95, 0.97, 1.0)
        )
        page.insert_text(
            fitz.Point(margin + 8, margin + 13),
            f"Source: {file_title} (Page {p_idx + 1} of {len(chunks)})",
            fontsize=8.5,
            color=(0.1, 0.3, 0.6)
        )

        y = margin + 35
        for l_num, code_text in chunk:
            page.insert_text(fitz.Point(margin, y), f"{l_num:>4} |", fontsize=7.5, color=(0.5, 0.5, 0.5))
            page.insert_text(fitz.Point(margin + 36, y), code_text, fontsize=7.5, fontname="courier")
            y += line_height

    doc.save(output_path)
    doc.close()
    send_progress(100, "Code to PDF compilation complete")


def compute_file_hashes(input_path):
    h_sha256 = hashlib.sha256()
    h_sha512 = hashlib.sha512()
    h_md5 = hashlib.md5()
    with open(input_path, "rb") as f:
        while chunk := f.read(65536):
            h_sha256.update(chunk)
            h_sha512.update(chunk)
            h_md5.update(chunk)
    return {
        "file": os.path.basename(input_path),
        "size_bytes": os.path.getsize(input_path),
        "sha256": h_sha256.hexdigest(),
        "sha512": h_sha512.hexdigest(),
        "md5": h_md5.hexdigest()
    }


def calculate_checksums(input_path, output_path):
    send_progress(20, f"Computing SHA-256, SHA-512 & MD5 for {os.path.basename(input_path)}...")
    report = compute_file_hashes(input_path)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    send_progress(100, "Cryptographic hash generation complete")
    return report


def transform_inline(action, content, extra=""):
    if action == "format_json":
        obj = json.loads(content)
        return {"valid": True, "output": json.dumps(obj, indent=2, ensure_ascii=False)}
    if action == "validate_json":
        json.loads(content)
        return {"valid": True, "output": "Valid JSON"}
    if action == "format_xml":
        root = DefusedET.fromstring(content)
        ET.indent(root, space="  ")
        return {"valid": True, "output": ET.tostring(root, encoding="unicode", xml_declaration=True)}
    if action == "validate_xml":
        DefusedET.fromstring(content)
        return {"valid": True, "output": "Valid XML"}
    if action == "format_yaml":
        obj = yaml.safe_load(content)
        return {"valid": True, "output": yaml.safe_dump(obj, sort_keys=False, indent=2, allow_unicode=True)}
    if action == "validate_yaml":
        yaml.safe_load(content)
        return {"valid": True, "output": "Valid YAML"}
    if action == "base64_encode":
        return {"valid": True, "output": base64.b64encode(content.encode("utf-8")).decode("ascii")}
    if action == "base64_decode":
        return {"valid": True, "output": base64.b64decode(content.encode("ascii"), validate=True).decode("utf-8")}
    if action == "url_encode":
        return {"valid": True, "output": urllib.parse.quote(content, safe="")}
    if action == "url_decode":
        return {"valid": True, "output": urllib.parse.unquote(content)}
    if action == "verify_checksum":
        hashes = compute_file_hashes(content)  # content is file path here
        expected = extra.strip().lower()
        matched_alg = None
        for alg in ("sha256", "sha512", "md5"):
            if hashes[alg].lower() == expected:
                matched_alg = alg.upper()
                break
        return {"valid": matched_alg is not None, "matchedAlgorithm": matched_alg, "hashes": hashes}
    raise ValueError(f"Unknown inline developer action: {action}")


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()

    try:
        if action == "inline":
            sub_action = sys.argv[2].lower()
            payload_json = sys.argv[3] if len(sys.argv) > 3 else "{}"
            payload = json.loads(payload_json)
            res = transform_inline(sub_action, payload.get("content", ""), payload.get("extra", ""))
            print(f"RESULT:{json.dumps({'success': True, **res})}")
            return

        if len(sys.argv) < 4:
            print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
            sys.exit(1)

        input_file = sys.argv[2]
        output_file = sys.argv[3]

        os.makedirs(os.path.dirname(os.path.abspath(output_file)), exist_ok=True)

        if action == "json_to_yaml":
            json_to_yaml(input_file, output_file)
        elif action == "yaml_to_json":
            yaml_to_json(input_file, output_file)
        elif action == "json_to_xml":
            json_to_xml(input_file, output_file)
        elif action == "xml_to_json":
            xml_to_json(input_file, output_file)
        elif action == "yaml_to_xml":
            yaml_to_xml(input_file, output_file)
        elif action == "xml_to_yaml":
            xml_to_yaml(input_file, output_file)
        elif action == "json_to_csv":
            json_to_csv(input_file, output_file)
        elif action == "csv_to_json":
            csv_to_json(input_file, output_file)
        elif action == "format_json":
            format_json_file(input_file, output_file)
        elif action == "format_xml":
            format_xml_file(input_file, output_file)
        elif action == "format_yaml":
            format_yaml_file(input_file, output_file)
        elif action == "code_to_pdf":
            code_to_pdf(input_file, output_file)
        elif action == "checksum":
            calculate_checksums(input_file, output_file)
        else:
            print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown developer action: {action}'})}")
            sys.exit(1)

        size = os.path.getsize(output_file)
        print(f"RESULT:{json.dumps({'success': True, 'outputPath': output_file, 'outputSize': size})}")
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
