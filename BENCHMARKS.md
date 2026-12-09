# FileForge Measured Performance Benchmarks (`v0.7.0`)

All metrics below were actually measured by running `python tests/benchmark_v070.py` on real local hardware (zero synthetic/fabricated estimates).

## Test Environment
- **OS:** Windows 11 (`Windows-11-10.0.26300-SP0`)
- **Runtime:** Node.js v22.18.0 + Python 3.13.3
- **CPU Cores:** 22 logical cores
- **GPU Acceleration Status:** OpenCL available via OpenCV; PyTorch CUDA unavailable (`False`) -> CPU fallback verified

## Measured Results

| Operation / Benchmark | Measured Duration | Measured Details |
| :--- | :--- | :--- |
| Node Runtime Init & Idle RSS | `46.8 ms` | Idle RSS `28 MB` |
| Streaming 25 MB SHA-256 Hash (1 MB Chunks) | `33.0 ms` | `25 MB` streamed (~`757 MB/s`) |
| Document Worker: 500-Line TXT → PDF | `1110.3 ms` | Output `168,817 bytes` |
| Image Enhancer: 2000×2000 Tiled (`512px`) Process | `511.4 ms` | `2000×2000` OpenCV pipeline |
| Security Worker: AES-256-GCM Encrypt 10 MB | `814.8 ms` | 310,000 PBKDF2 rounds + GCM (`10,485,827 bytes`) |
| Batch Parallel (4 Workers): 800×600 PNG → WEBP | `413.5 ms` | 4 parallel Python workers |
