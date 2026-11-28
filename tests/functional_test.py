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

    # 3. Test PDF to TXT
    os.system('python engines/documents/documentWorker.py pdf_to_txt test_output.pdf test_extracted.txt')
    assert os.path.exists('test_extracted.txt') and os.path.getsize('test_extracted.txt') > 0
    print(f"✓ PDF -> TXT verified! Size: {os.path.getsize('test_extracted.txt')} bytes")

    # 4. Test Image conversions (PNG -> JPG -> WEBP)
    img = Image.new('RGB', (200, 200), color=(30, 144, 255))
    img.save('test_input.png')
    
    os.system('python engines/images/imageWorker.py convert_image test_input.png test_output.jpg jpg 90')
    assert os.path.exists('test_output.jpg') and os.path.getsize('test_output.jpg') > 0
    print(f"✓ PNG -> JPG verified! Size: {os.path.getsize('test_output.jpg')} bytes")

    os.system('python engines/images/imageWorker.py convert_image test_input.png test_output.webp webp 90')
    assert os.path.exists('test_output.webp') and os.path.getsize('test_output.webp') > 0
    print(f"✓ PNG -> WEBP verified! Size: {os.path.getsize('test_output.webp')} bytes")

    # 5. Test Images to PDF
    paths = json.dumps(['test_input.png', 'test_output.jpg'])
    os.system(f'python engines/images/imageWorker.py images_to_pdf "{paths}" test_images.pdf')
    assert os.path.exists('test_images.pdf') and os.path.getsize('test_images.pdf') > 0
    print(f"✓ Images -> PDF verified! Size: {os.path.getsize('test_images.pdf')} bytes")

    # 6. Test PDF to Images
    os.system('python engines/images/imageWorker.py pdf_to_images test_images.pdf test_pdf_pages png 150')
    assert os.path.exists('test_pdf_pages') and len(os.listdir('test_pdf_pages')) > 0
    print(f"✓ PDF -> Images verified! Rendered {len(os.listdir('test_pdf_pages'))} pages")

    # Cleanup temporary files
    for f in ['test_input.txt', 'test_output.pdf', 'test_output.docx', 'test_extracted.txt', 'test_input.png', 'test_output.jpg', 'test_output.webp', 'test_images.pdf']:
        if os.path.exists(f): os.remove(f)
    if os.path.exists('test_pdf_pages'): shutil.rmtree('test_pdf_pages')

    print("ALL FUNCTIONAL CONVERSION TESTS PASSED!")

if __name__ == '__main__':
    run_tests()
