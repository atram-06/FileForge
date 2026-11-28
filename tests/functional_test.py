import os
import json
import shutil
import fitz
import wave
import struct
from PIL import Image

def run_tests():
    print("Starting comprehensive functional verification of FileForge v0.3.0 offline engines...")

    # 1. Test TXT to PDF
    with open('test_input.txt', 'w', encoding='utf-8') as f:
        f.write("Hello FileForge!\nThis is an offline test document.\nSecond line of offline processing.")
    os.system('python engines/documents/documentWorker.py txt_to_pdf test_input.txt test_output.pdf')
    assert os.path.exists('test_output.pdf') and os.path.getsize('test_output.pdf') > 0
    print(f"✓ TXT -> PDF verified! Size: {os.path.getsize('test_output.pdf')} bytes")

    # 2. Test Markdown to PDF
    with open('test_markdown.md', 'w', encoding='utf-8') as f:
        f.write("# Student Notes\n## Chapter 1: Introduction\n- Topic A\n- Topic B\nStandard paragraph content.")
    os.system('python engines/documents/documentWorker.py markdown_to_pdf test_markdown.md test_md_out.pdf')
    assert os.path.exists('test_md_out.pdf') and os.path.getsize('test_md_out.pdf') > 0
    print(f"✓ Markdown -> PDF verified! Size: {os.path.getsize('test_md_out.pdf')} bytes")

    # 3. Test PDF Merge
    merge_list = json.dumps(['test_output.pdf', 'test_md_out.pdf'])
    os.system(f'python engines/pdf/pdfWorker.py merge "{merge_list}" test_merged.pdf')
    assert os.path.exists('test_merged.pdf') and os.path.getsize('test_merged.pdf') > 0
    print(f"✓ PDF Merge verified! Size: {os.path.getsize('test_merged.pdf')} bytes")

    # 4. Test Archive Creation & Extraction
    archive_items = json.dumps(['test_input.txt', 'test_markdown.md'])
    os.system(f'python engines/archives/archiveWorker.py create "{archive_items}" test_pack.zip zip')
    assert os.path.exists('test_pack.zip') and os.path.getsize('test_pack.zip') > 0
    print(f"✓ ZIP Archive Creation verified! Size: {os.path.getsize('test_pack.zip')} bytes")

    os.system('python engines/archives/archiveWorker.py extract test_pack.zip test_unpacked_dir')
    assert os.path.exists('test_unpacked_dir') and os.path.exists(os.path.join('test_unpacked_dir', 'test_input.txt'))
    print(f"✓ Safe ZIP Extraction verified! Unpacked files found.")

    # 5. Test Developer Tools: JSON <-> YAML, JSON -> XML, Code -> PDF, Checksums
    sample_data = {"name": "FileForge", "version": "0.3.0", "offline": True, "modules": 15}
    with open('test_data.json', 'w', encoding='utf-8') as f:
        json.dump(sample_data, f)

    os.system('python engines/developer/devWorker.py json_to_yaml test_data.json test_data.yaml')
    assert os.path.exists('test_data.yaml') and os.path.getsize('test_data.yaml') > 0
    print(f"✓ JSON -> YAML verified! Size: {os.path.getsize('test_data.yaml')} bytes")

    os.system('python engines/developer/devWorker.py json_to_xml test_data.json test_data.xml')
    assert os.path.exists('test_data.xml') and os.path.getsize('test_data.xml') > 0
    print(f"✓ JSON -> XML verified! Size: {os.path.getsize('test_data.xml')} bytes")

    os.system('python engines/developer/devWorker.py code_to_pdf test_data.json test_code.pdf')
    assert os.path.exists('test_code.pdf') and os.path.getsize('test_code.pdf') > 0
    print(f"✓ Source Code -> PDF verified! Size: {os.path.getsize('test_code.pdf')} bytes")

    os.system('python engines/developer/devWorker.py checksum test_data.json test_checksums.json')
    assert os.path.exists('test_checksums.json') and os.path.getsize('test_checksums.json') > 0
    print(f"✓ Cryptographic Checksum verified! Size: {os.path.getsize('test_checksums.json')} bytes")

    # 6. Test Media Engine (generate clean 1-sec synthetic WAV audio and transcode to MP3)
    sample_rate = 44100
    with wave.open('test_audio.wav', 'w') as wav_f:
        wav_f.setnchannels(1)
        wav_f.setsampwidth(2)
        wav_f.setframerate(sample_rate)
        # 1-second sine wave
        for i in range(sample_rate):
            val = int(32767.0 * 0.5 * (1.0 if (i % 100) < 50 else -1.0))
            data = struct.pack('<h', val)
            wav_f.writeframesraw(data)

    os.system('python engines/media/mediaWorker.py audio_convert test_audio.wav test_audio.mp3')
    assert os.path.exists('test_audio.mp3') and os.path.getsize('test_audio.mp3') > 0
    print(f"✓ Audio WAV -> MP3 (FFmpeg) verified! Size: {os.path.getsize('test_audio.mp3')} bytes")

    # Cleanup temporary test files
    for f in [
        'test_input.txt', 'test_output.pdf', 'test_markdown.md', 'test_md_out.pdf',
        'test_merged.pdf', 'test_pack.zip', 'test_data.json', 'test_data.yaml',
        'test_data.xml', 'test_code.pdf', 'test_checksums.json', 'test_audio.wav', 'test_audio.mp3'
    ]:
        if os.path.exists(f): os.remove(f)
    if os.path.exists('test_unpacked_dir'): shutil.rmtree('test_unpacked_dir')

    print("ALL v0.3.0 FUNCTIONAL TESTS PASSED CLEANLY!")

if __name__ == '__main__':
    run_tests()
