import os
import json
import shutil
import fitz
from PIL import Image

def run_tests():
    print("Starting functional verification of FileForge offline engines...")

    # 1. Test TXT to PDF
    with open('test_input.txt', 'w', encoding='utf-8') as f:
        f.write("Hello FileForge!\nThis is an offline test document.\nSecond line of offline processing.")
    
    os.system('python engines/documents/documentWorker.py txt_to_pdf test_input.txt test_output.pdf')
    assert os.path.exists('test_output.pdf') and os.path.getsize('test_output.pdf') > 0
    print(f"✓ TXT -> PDF verified! Size: {os.path.getsize('test_output.pdf')} bytes")

    # 2. Test PDF to DOCX
    os.system('python engines/documents/documentWorker.py pdf_to_docx test_output.pdf test_output.docx')
    assert os.path.exists('test_output.docx') and os.path.getsize('test_output.docx') > 0
    print(f"✓ PDF -> DOCX verified! Size: {os.path.getsize('test_output.docx')} bytes")

    # 3. Test Markdown to PDF
    with open('test_markdown.md', 'w', encoding='utf-8') as f:
        f.write("# Student Notes\n## Chapter 1: Introduction\n- Topic A\n- Topic B\nStandard paragraph content.")
    os.system('python engines/documents/documentWorker.py markdown_to_pdf test_markdown.md test_md_out.pdf')
    assert os.path.exists('test_md_out.pdf') and os.path.getsize('test_md_out.pdf') > 0
    print(f"✓ Markdown -> PDF verified! Size: {os.path.getsize('test_md_out.pdf')} bytes")

    # 4. Test PDF Merge
    merge_list = json.dumps(['test_output.pdf', 'test_md_out.pdf'])
    os.system(f'python engines/pdf/pdfWorker.py merge "{merge_list}" test_merged.pdf')
    assert os.path.exists('test_merged.pdf') and os.path.getsize('test_merged.pdf') > 0
    merged_doc = fitz.open('test_merged.pdf')
    assert len(merged_doc) >= 2
    merged_doc.close()
    print(f"✓ PDF Merge verified! Size: {os.path.getsize('test_merged.pdf')} bytes")

    # 5. Test PDF Watermark
    os.system('python engines/pdf/pdfWorker.py watermark test_merged.pdf test_watermarked.pdf "CONFIDENTIAL"')
    assert os.path.exists('test_watermarked.pdf') and os.path.getsize('test_watermarked.pdf') > 0
    print(f"✓ PDF Watermark verified! Size: {os.path.getsize('test_watermarked.pdf')} bytes")

    # 6. Test PDF Page Numbers
    os.system('python engines/pdf/pdfWorker.py page_numbers test_merged.pdf test_numbered.pdf')
    assert os.path.exists('test_numbered.pdf') and os.path.getsize('test_numbered.pdf') > 0
    print(f"✓ PDF Page Numbers verified! Size: {os.path.getsize('test_numbered.pdf')} bytes")

    # 7. Test PDF Rotate
    os.system('python engines/pdf/pdfWorker.py rotate test_merged.pdf test_rotated.pdf 90')
    assert os.path.exists('test_rotated.pdf') and os.path.getsize('test_rotated.pdf') > 0
    print(f"✓ PDF Rotation verified! Size: {os.path.getsize('test_rotated.pdf')} bytes")

    # 8. Test PDF Print Optimization (2-up study sheet)
    os.system('python engines/pdf/pdfWorker.py print_optimize test_merged.pdf test_study_sheet.pdf')
    assert os.path.exists('test_study_sheet.pdf') and os.path.getsize('test_study_sheet.pdf') > 0
    print(f"✓ PDF Print Optimization (2-Up) verified! Size: {os.path.getsize('test_study_sheet.pdf')} bytes")

    # 9. Test Image conversions (PNG -> JPG -> WEBP)
    img = Image.new('RGB', (200, 200), color=(30, 144, 255))
    img.save('test_input.png')
    
    os.system('python engines/images/imageWorker.py convert_image test_input.png test_output.jpg jpg 90')
    assert os.path.exists('test_output.jpg') and os.path.getsize('test_output.jpg') > 0
    print(f"✓ PNG -> JPG verified! Size: {os.path.getsize('test_output.jpg')} bytes")

    os.system('python engines/images/imageWorker.py convert_image test_input.png test_output.webp webp 90')
    assert os.path.exists('test_output.webp') and os.path.getsize('test_output.webp') > 0
    print(f"✓ PNG -> WEBP verified! Size: {os.path.getsize('test_output.webp')} bytes")

    # Cleanup temporary files
    for f in [
        'test_input.txt', 'test_output.pdf', 'test_output.docx', 'test_markdown.md', 'test_md_out.pdf',
        'test_merged.pdf', 'test_watermarked.pdf', 'test_numbered.pdf', 'test_rotated.pdf',
        'test_study_sheet.pdf', 'test_input.png', 'test_output.jpg', 'test_output.webp'
    ]:
        if os.path.exists(f): os.remove(f)

    print("ALL v0.2.0 FUNCTIONAL TESTS PASSED CLEANLY!")

if __name__ == '__main__':
    run_tests()
