import sys
import os
import re
import json
import math
import glob
import hashlib
import fitz  # PyMuPDF
from docx import Document

DISCLAIMER = (
    "Generated locally by FileForge Offline Document Assistant. "
    "Answers and study summaries are synthesized from retrieved document excerpts and may contain inaccuracies—always verify against the cited source page references."
)


def tokenize(text):
    return re.findall(r"[a-zA-Z0-9_]{2,}", text.lower())


def extract_pages(file_path):
    ext = os.path.splitext(file_path)[1].lower()
    pages = []
    if ext == ".pdf":
        doc = fitz.open(file_path)
        for i, page in enumerate(doc):
            txt = (page.get_text("text") or "").strip()
            if txt:
                pages.append({"page": i + 1, "text": txt})
        doc.close()
    elif ext == ".docx":
        doc = Document(file_path)
        all_lines = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        chunk_size = 18
        for idx in range(0, max(1, len(all_lines)), chunk_size):
            chunk = "\n".join(all_lines[idx:idx + chunk_size]).strip()
            if chunk:
                pages.append({"page": (idx // chunk_size) + 1, "text": chunk})
    else:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            raw = f.read()
        paras = [p.strip() for p in re.split(r"\n\s*\n", raw) if p.strip()]
        if not paras:
            paras = [raw.strip()] if raw.strip() else []
        for idx in range(0, len(paras), 5):
            pages.append({"page": (idx // 5) + 1, "text": "\n\n".join(paras[idx:idx + 5])})
    return pages


def build_or_load_index(file_path, index_dir):
    os.makedirs(index_dir, exist_ok=True)
    stat = os.stat(file_path)
    sig_raw = f"{os.path.abspath(file_path)}:{stat.st_size}:{int(stat.st_mtime)}".encode("utf-8")
    doc_hash = hashlib.sha256(sig_raw).hexdigest()[:16]
    index_path = os.path.join(index_dir, f"index_{doc_hash}.json")

    if os.path.exists(index_path):
        try:
            with open(index_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            data["indexPath"] = index_path
            data["cached"] = True
            return data
        except Exception:
            pass

    pages = extract_pages(file_path)
    chunks = []
    df = {}
    for pg in pages:
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", pg["text"]) if len(s.strip()) > 12]
        if not sentences and pg["text"].strip():
            sentences = [pg["text"].strip()]
        for sent in sentences:
            tokens = tokenize(sent)
            if not tokens:
                continue
            tf = {}
            for t in tokens:
                tf[t] = tf.get(t, 0) + 1
            for unique_tok in tf.keys():
                df[unique_tok] = df.get(unique_tok, 0) + 1
            chunks.append({
                "page": pg["page"],
                "text": sent,
                "tf": tf,
                "len": len(tokens)
            })

    avg_len = sum(c["len"] for c in chunks) / max(1, len(chunks))
    index_data = {
        "file": os.path.basename(file_path),
        "pageCount": len(pages),
        "chunkCount": len(chunks),
        "vocabSize": len(df),
        "avgLen": avg_len,
        "df": df,
        "chunks": chunks,
        "pages": pages,
        "indexPath": index_path,
        "cached": False
    }
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index_data, f)
    return index_data


def bm25_rank(index_data, query, top_k=5):
    q_tokens = tokenize(query)
    chunks = index_data["chunks"]
    n_docs = max(1, len(chunks))
    avg_len = max(1.0, float(index_data["avgLen"]))
    df = index_data["df"]
    k1 = 1.5
    b = 0.75

    scored = []
    for ch in chunks:
        score = 0.0
        dl = ch["len"]
        tf = ch["tf"]
        for qt in q_tokens:
            freq = tf.get(qt, 0)
            if freq == 0:
                continue
            idf = math.log(1 + (n_docs - df.get(qt, 0) + 0.5) / (df.get(qt, 0) + 0.5))
            num = freq * (k1 + 1)
            den = freq + k1 * (1 - b + b * (dl / avg_len))
            score += idf * (num / max(1e-6, den))
        if score > 0:
            scored.append((score, ch))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item[1] for item in scored[:top_k]]


def try_local_gguf_llm(prompt_text, models_dir):
    gguf_files = glob.glob(os.path.join(models_dir, "llm", "*.gguf")) if models_dir else []
    if not gguf_files:
        return None
    try:
        from llama_cpp import Llama
        llm = Llama(model_path=gguf_files[0], n_ctx=2048, verbose=False)
        out = llm(prompt_text, max_tokens=256, temperature=0.2)
        txt = out["choices"][0]["text"].strip()
        return {"text": txt, "model": os.path.basename(gguf_files[0])}
    except Exception:
        return None


def score_sentences_lex(index_data, limit=8):
    chunks = index_data["chunks"]
    df = index_data["df"]
    n_docs = max(1, len(chunks))
    ranked = []
    for i, ch in enumerate(chunks):
        score = 0.0
        for tok, freq in ch["tf"].items():
            idf = math.log(1 + n_docs / (1 + df.get(tok, 1)))
            score += freq * idf
        score = score / max(1.0, math.sqrt(ch["len"]))
        ranked.append((score, i, ch))
    ranked.sort(key=lambda x: x[0], reverse=True)
    top = sorted(ranked[:limit], key=lambda x: x[1])
    return [item[2] for item in top]


def handle_action(action, file_path, query, index_dir, models_dir):
    idx = build_or_load_index(file_path, index_dir)
    if idx["pageCount"] == 0 or idx["chunkCount"] == 0:
        return {
            "success": False,
            "error": "No extractable text found in document. If this is a scanned PDF, run Offline OCR Studio first."
        }

    gguf_available = len(glob.glob(os.path.join(models_dir, "llm", "*.gguf"))) > 0 if models_dir else False
    engine_label = "Local GGUF LLM + BM25 Index" if gguf_available else "Offline BM25 Retrieval & Extractive Synthesis"

    if action == "index_status":
        return {
            "success": True,
            "engine": engine_label,
            "pageCount": idx["pageCount"],
            "chunkCount": idx["chunkCount"],
            "vocabSize": idx["vocabSize"],
            "cached": idx["cached"],
            "indexPath": idx["indexPath"],
            "disclaimer": DISCLAIMER
        }

    if action == "search":
        q_lower = query.strip().lower()
        matches = []
        for ch in idx["chunks"]:
            if q_lower and q_lower in ch["text"].lower():
                matches.append({"page": ch["page"], "snippet": ch["text"]})
        if not matches:
            for ch in bm25_rank(idx, query, top_k=10):
                matches.append({"page": ch["page"], "snippet": ch["text"]})
        return {
            "success": True,
            "action": "search",
            "matches": matches[:20],
            "citations": sorted(list({m["page"] for m in matches[:20]})),
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    if action == "ask":
        top_chunks = bm25_rank(idx, query, top_k=5)
        if not top_chunks:
            return {
                "success": True,
                "action": "ask",
                "answer": "No matching passages were found in the indexed document for this question.",
                "citations": [],
                "excerpts": [],
                "engine": engine_label,
                "disclaimer": DISCLAIMER
            }

        context_lines = [f"[Page {c['page']}] {c['text']}" for c in top_chunks]
        llm_res = try_local_gguf_llm(
            f"Answer the question concisely using ONLY these excerpts with [Page X] citations:\n"
            + "\n".join(context_lines)
            + f"\nQuestion: {query}\nAnswer:",
            models_dir
        )
        if llm_res:
            answer_text = llm_res["text"]
            engine_label = f"Local LLM ({llm_res['model']}) + BM25"
        else:
            answer_text = "\n\n".join(f"• [Page {c['page']}] {c['text']}" for c in top_chunks[:3])

        return {
            "success": True,
            "action": "ask",
            "answer": answer_text,
            "citations": sorted(list({c["page"] for c in top_chunks})),
            "excerpts": [{"page": c["page"], "text": c["text"]} for c in top_chunks],
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    if action == "summarize":
        top = score_sentences_lex(idx, limit=7)
        summary = "\n\n".join(f"• [Page {c['page']}] {c['text']}" for c in top)
        return {
            "success": True,
            "action": "summarize",
            "answer": f"Document Summary ({idx['file']}, {idx['pageCount']} page(s)):\n\n{summary}",
            "citations": sorted(list({c["page"] for c in top})),
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    if action == "key_points":
        top = score_sentences_lex(idx, limit=10)
        pts = "\n".join(f"{i+1}. [Page {c['page']}] {c['text']}" for i, c in enumerate(top))
        return {
            "success": True,
            "action": "key_points",
            "answer": f"Key Points Extracted from {idx['file']}:\n\n{pts}",
            "citations": sorted(list({c["page"] for c in top})),
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    if action == "study_notes":
        by_page = {}
        for c in score_sentences_lex(idx, limit=14):
            by_page.setdefault(c["page"], []).append(c["text"])
        sections = [f"# Study Notes: {idx['file']}\n"]
        for p in sorted(by_page.keys()):
            sections.append(f"## Section / Page {p}")
            for line in by_page[p]:
                sections.append(f"- {line}")
            sections.append("")
        return {
            "success": True,
            "action": "study_notes",
            "answer": "\n".join(sections).strip(),
            "citations": sorted(by_page.keys()),
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    if action == "generate_qa":
        top = score_sentences_lex(idx, limit=6)
        qa_blocks = []
        for i, c in enumerate(top, start=1):
            words = re.findall(r"[A-Za-z][A-Za-z0-9_-]{3,}", c["text"])
            topic = words[0] if words else "this topic"
            qa_blocks.append(f"Q{i}: What does the document explain about {topic} (Page {c['page']})?\nA{i}: {c['text']} [Page {c['page']}]")
        return {
            "success": True,
            "action": "generate_qa",
            "answer": "\n\n".join(qa_blocks),
            "citations": sorted(list({c["page"] for c in top})),
            "engine": engine_label,
            "disclaimer": DISCLAIMER
        }

    raise ValueError(f"Unsupported Document Assistant action: {action}")


def main():
    if len(sys.argv) < 3:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    file_path = sys.argv[2]
    query = sys.argv[3] if len(sys.argv) > 3 else ""
    index_dir = sys.argv[4] if len(sys.argv) > 4 else os.path.join(os.path.dirname(file_path), ".ff_index")
    models_dir = sys.argv[5] if len(sys.argv) > 5 else ""

    try:
        res = handle_action(action, file_path, query, index_dir, models_dir)
        print(f"RESULT:{json.dumps(res)}")
        if not res.get("success"):
            sys.exit(1)
    except Exception as exc:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(exc)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
