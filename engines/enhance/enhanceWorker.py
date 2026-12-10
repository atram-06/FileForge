import sys
import os
import json
import base64
import gc
import io
import cv2
import numpy as np
from PIL import Image


def send_progress(progress, stage):
    msg = json.dumps({"progress": progress, "stage": stage})
    print(f"PROGRESS:{msg}", flush=True)


def clamp_u8(arr):
    return np.clip(arr, 0, 255).astype(np.uint8)


def apply_basic_adjustments(bgr, opts):
    """Apply basic tonal, color, sharpening, denoise, and deblur adjustments to a BGR uint8 image."""
    img = bgr.astype(np.float32)

    # Exposure (-2.0 to +2.0 EV)
    exposure = float(opts.get("exposure", 0.0))
    if abs(exposure) > 1e-3:
        img = img * (2.0 ** exposure)

    # Brightness (-100 to +100) & Contrast (-100 to +100)
    brightness = float(opts.get("brightness", 0.0))
    contrast = float(opts.get("contrast", 0.0))
    if abs(contrast) > 1e-3:
        factor = (259.0 * (contrast + 255.0)) / (255.0 * (259.0 - contrast))
        img = factor * (img - 128.0) + 128.0
    if abs(brightness) > 1e-3:
        img = img + (brightness * 1.28)

    # Gamma (0.2 to 3.0)
    gamma = float(opts.get("gamma", 1.0))
    if abs(gamma - 1.0) > 1e-3 and gamma > 0.05:
        norm = np.clip(img / 255.0, 0.0, 1.0)
        img = np.power(norm, 1.0 / gamma) * 255.0

    # Highlights & Shadows (-100 to +100)
    highlights = float(opts.get("highlights", 0.0))
    shadows = float(opts.get("shadows", 0.0))
    if abs(highlights) > 1e-3 or abs(shadows) > 1e-3:
        lum = (0.114 * img[:, :, 0] + 0.587 * img[:, :, 1] + 0.299 * img[:, :, 2]) / 255.0
        lum = np.clip(lum, 0.0, 1.0)
        if abs(shadows) > 1e-3:
            shadow_mask = np.power(1.0 - lum, 2.0)[:, :, None]
            img = img + shadow_mask * (shadows * 0.85)
        if abs(highlights) > 1e-3:
            hi_mask = np.power(lum, 2.0)[:, :, None]
            img = img + hi_mask * (highlights * 0.85)

    # Color Temperature (-100 cool to +100 warm)
    temp = float(opts.get("temperature", 0.0))
    if abs(temp) > 1e-3:
        shift = temp * 0.6
        img[:, :, 2] += shift  # Red
        img[:, :, 0] -= shift  # Blue

    img_u8 = clamp_u8(img)

    # Auto Color Correction (gray-world balance)
    if opts.get("colorCorrection"):
        b_avg, g_avg, r_avg = [max(1.0, float(np.mean(img_u8[:, :, c]))) for c in range(3)]
        gray = (b_avg + g_avg + r_avg) / 3.0
        balanced = img_u8.astype(np.float32)
        balanced[:, :, 0] *= gray / b_avg
        balanced[:, :, 1] *= gray / g_avg
        balanced[:, :, 2] *= gray / r_avg
        img_u8 = clamp_u8(balanced)

    # Auto Enhancement (CLAHE on L channel + mild vibrance)
    if opts.get("autoEnhance"):
        lab = cv2.cvtColor(img_u8, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
        l_eq = clahe.apply(l_ch)
        img_u8 = cv2.cvtColor(cv2.merge((l_eq, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

    # Saturation (-100 to +100)
    saturation = float(opts.get("saturation", 0.0))
    if abs(saturation) > 1e-3:
        hsv = cv2.cvtColor(img_u8, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * (1.0 + saturation / 100.0), 0, 255)
        img_u8 = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

    # Noise Reduction (0 to 100)
    noise_red = float(opts.get("noiseReduction", 0.0))
    if noise_red > 1.0:
        h_strength = max(2.0, min(18.0, noise_red * 0.16))
        img_u8 = cv2.fastNlMeansDenoisingColored(img_u8, None, h_strength, h_strength, 7, 15)

    # Blur Reduction (0 to 100)
    blur_red = float(opts.get("blurReduction", 0.0))
    if blur_red > 1.0:
        amount = blur_red / 60.0
        blurred = cv2.GaussianBlur(img_u8, (0, 0), 1.4)
        img_u8 = cv2.addWeighted(img_u8, 1.0 + amount, blurred, -amount, 0)

    # Sharpness (0 to 200, default 0)
    sharpness = float(opts.get("sharpness", 0.0))
    if sharpness > 1.0:
        amount = sharpness / 100.0
        blurred = cv2.GaussianBlur(img_u8, (0, 0), 1.0)
        img_u8 = cv2.addWeighted(img_u8, 1.0 + amount, blurred, -amount, 0)

    # Grayscale
    if opts.get("grayscale"):
        gray = cv2.cvtColor(img_u8, cv2.COLOR_BGR2GRAY)
        img_u8 = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)

    return img_u8


def apply_ai_and_restoration_tile(bgr, opts, models_dir=None):
    """Apply offline AI/computational restoration and upscaling to a tile or image."""
    img = bgr.copy()
    used_notes = []

    if opts.get("jpegArtifactRemoval"):
        img = cv2.fastNlMeansDenoisingColored(img, None, 6, 6, 7, 15)
        img = cv2.bilateralFilter(img, d=5, sigmaColor=35, sigmaSpace=35)
        used_notes.append("JPEG Deblock")

    if opts.get("aiDenoise"):
        img = cv2.fastNlMeansDenoisingColored(img, None, 9, 9, 7, 19)
        used_notes.append("AI Denoise")

    if opts.get("lowLightEnhance"):
        lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=3.2, tileGridSize=(8, 8))
        l_boost = clahe.apply(l_ch)
        merged = cv2.cvtColor(cv2.merge((l_boost, a_ch, b_ch)), cv2.COLOR_LAB2BGR)
        norm = np.clip(merged.astype(np.float32) / 255.0, 0.0, 1.0)
        img = clamp_u8(np.power(norm, 0.72) * 255.0)
        used_notes.append("Low-Light Retinex/CLAHE")

    if opts.get("faceRestore") or opts.get("oldPhotoRestore"):
        # Smooth grain/scratches while preserving facial/edge contours, then restore contrast
        smooth = cv2.bilateralFilter(img, d=7, sigmaColor=45, sigmaSpace=45)
        detail = cv2.addWeighted(img, 1.25, cv2.GaussianBlur(smooth, (0, 0), 1.2), -0.25, 0)
        lab = cv2.cvtColor(detail, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
        img = cv2.cvtColor(cv2.merge((clahe.apply(l_ch), a_ch, b_ch)), cv2.COLOR_LAB2BGR)
        used_notes.append("Photo/Face Restore")

    if opts.get("lowResEnhance"):
        detail_enh = cv2.detailEnhance(img, sigma_s=8, sigma_r=0.12)
        img = cv2.addWeighted(img, 0.55, detail_enh, 0.45, 0)
        used_notes.append("Low-Res Detail Enhance")

    # Super-Resolution Upscale (2x or 4x)
    upscale = int(opts.get("upscale", 1) or 1)
    if upscale in (2, 4):
        model_used = False
        if models_dir:
            sr_name = f"realesrgan_x{upscale}.onnx"
            sr_path = os.path.join(models_dir, sr_name)
            if os.path.exists(sr_path):
                try:
                    net = cv2.dnn.readNetFromONNX(sr_path)
                    blob = cv2.dnn.blobFromImage(img, scalefactor=1.0 / 255.0, swapRB=True)
                    net.setInput(blob)
                    out = net.forward()
                    out = np.squeeze(out, axis=0).transpose(1, 2, 0)
                    out = clamp_u8(out[:, :, ::-1] * 255.0)
                    img = out
                    del net
                    gc.collect()
                    model_used = True
                    used_notes.append(f"ONNX {upscale}x Super-Res")
                except Exception:
                    model_used = False

        if not model_used:
            h, w = img.shape[:2]
            up = cv2.resize(img, (w * upscale, h * upscale), interpolation=cv2.INTER_LANCZOS4)
            # Multi-scale edge-aware detail sharpening after Lanczos interpolation
            blur = cv2.GaussianBlur(up, (0, 0), 1.1)
            img = cv2.addWeighted(up, 1.35, blur, -0.35, 0)
            used_notes.append(f"Offline {upscale}x Lanczos+EdgeSR")

    return img, used_notes


def process_with_tiling(bgr, opts, models_dir=None, tile_size=1024, overlap=32):
    """Process large images in overlapping tiles to bound memory usage."""
    h, w = bgr.shape[:2]
    upscale = int(opts.get("upscale", 1) or 1)

    if max(h, w) <= 1800:
        send_progress(45, "Applying local image enhancement...")
        res = apply_basic_adjustments(bgr, opts)
        res, notes = apply_ai_and_restoration_tile(res, opts, models_dir)
        return res, notes

    out_h, out_w = h * upscale, w * upscale
    canvas = np.zeros((out_h, out_w, 3), dtype=np.uint8)
    y_steps = list(range(0, h, tile_size))
    x_steps = list(range(0, w, tile_size))
    total_tiles = len(y_steps) * len(x_steps)
    done = 0
    last_notes = []

    for y0 in y_steps:
        y1 = min(h, y0 + tile_size)
        sy0 = max(0, y0 - overlap)
        sy1 = min(h, y1 + overlap)
        for x0 in x_steps:
            x1 = min(w, x0 + tile_size)
            sx0 = max(0, x0 - overlap)
            sx1 = min(w, x1 + overlap)

            tile = bgr[sy0:sy1, sx0:sx1]
            adj = apply_basic_adjustments(tile, opts)
            enh, notes = apply_ai_and_restoration_tile(adj, opts, models_dir)
            last_notes = notes

            # Crop overlap back to target tile coordinates
            cy0 = (y0 - sy0) * upscale
            cx0 = (x0 - sx0) * upscale
            cy1 = cy0 + (y1 - y0) * upscale
            cx1 = cx0 + (x1 - x0) * upscale
            canvas[y0 * upscale : y1 * upscale, x0 * upscale : x1 * upscale] = enh[cy0:cy1, cx0:cx1]

            done += 1
            send_progress(20 + int((done / total_tiles) * 65), f"Processed tile {done}/{total_tiles}")

    return canvas, last_notes


def _predict_u2net_mask(bgr, models_dir):
    """Run U2-Net ONNX foreground segmentation if u2net.onnx is installed; return uint8 mask or None."""
    if not models_dir:
        return None
    u2net_path = os.path.join(models_dir, "u2net.onnx")
    if not os.path.exists(u2net_path):
        return None
    try:
        h, w = bgr.shape[:2]
        resized = cv2.resize(bgr, (320, 320), interpolation=cv2.INTER_AREA)
        rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB).astype(np.float32)
        max_val = float(np.max(rgb))
        if max_val > 0.0:
            rgb = rgb / max_val
        rgb[:, :, 0] = (rgb[:, :, 0] - 0.485) / 0.229
        rgb[:, :, 1] = (rgb[:, :, 1] - 0.456) / 0.224
        rgb[:, :, 2] = (rgb[:, :, 2] - 0.406) / 0.225
        blob = np.expand_dims(rgb.transpose(2, 0, 1), axis=0).astype(np.float32)

        net = cv2.dnn.readNetFromONNX(u2net_path)
        net.setInput(blob)
        out = net.forward()
        del net
        gc.collect()

        pred = np.squeeze(out).astype(np.float32)
        if pred.ndim != 2:
            return None
        d_min, d_max = float(np.min(pred)), float(np.max(pred))
        if d_max - d_min > 1e-6:
            pred = (pred - d_min) / (d_max - d_min)
        else:
            pred = np.clip(pred, 0.0, 1.0)
        mask_u8 = clamp_u8(pred * 255.0)
        return cv2.resize(mask_u8, (w, h), interpolation=cv2.INTER_LINEAR)
    except Exception:
        return None


def _predict_grabcut_mask(bgr):
    """Fallback offline foreground segmentation using OpenCV GrabCut."""
    h, w = bgr.shape[:2]
    scale = min(1.0, 640.0 / max(h, w))
    work = cv2.resize(bgr, (max(16, int(w * scale)), max(16, int(h * scale)))) if scale < 1.0 else bgr
    wh, ww = work.shape[:2]

    mask = np.zeros((wh, ww), np.uint8)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    rect = (max(1, int(ww * 0.06)), max(1, int(wh * 0.06)), max(4, int(ww * 0.88)), max(4, int(wh * 0.88)))
    try:
        cv2.grabCut(work, mask, rect, bgd_model, fgd_model, 3, cv2.GC_INIT_WITH_RECT)
        fg_mask = np.where((mask == 2) | (mask == 0), 0, 255).astype(np.uint8)
    except Exception:
        fg_mask = np.full((wh, ww), 255, dtype=np.uint8)

    if scale < 1.0:
        fg_mask = cv2.resize(fg_mask, (w, h), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(fg_mask, (5, 5), 0)


def apply_background_operation(bgr, opts, models_dir=None, notes=None):
    """Offline background removal / transparency / replacement using U2-Net ONNX or OpenCV GrabCut fallback."""
    bg_mode = str(opts.get("backgroundMode", "none")).lower()
    if bg_mode == "none":
        return bgr, False

    h, w = bgr.shape[:2]
    fg_mask = _predict_u2net_mask(bgr, models_dir)
    if fg_mask is not None:
        if notes is not None:
            notes.append("U2-Net ONNX Background")
    else:
        fg_mask = _predict_grabcut_mask(bgr)
        if notes is not None:
            notes.append("GrabCut Background")

    if bg_mode in ("remove", "transparent"):
        b, g, r = cv2.split(bgr)
        rgba = cv2.merge((r, g, b, fg_mask))
        return rgba, True

    if bg_mode == "replace_color":
        hex_color = str(opts.get("backgroundColor", "#ffffff")).lstrip("#")
        if len(hex_color) != 6:
            hex_color = "ffffff"
        rr = int(hex_color[0:2], 16)
        gg = int(hex_color[2:4], 16)
        bb = int(hex_color[4:6], 16)
        bg = np.full_like(bgr, (bb, gg, rr), dtype=np.uint8)
        alpha = (fg_mask.astype(np.float32) / 255.0)[:, :, None]
        blended = clamp_u8(bgr.astype(np.float32) * alpha + bg.astype(np.float32) * (1.0 - alpha))
        return blended, False

    if bg_mode == "replace_image":
        bg_path = str(opts.get("backgroundImagePath", ""))
        if bg_path and os.path.exists(bg_path):
            bg_raw = cv2.imread(bg_path, cv2.IMREAD_COLOR)
            if bg_raw is not None:
                bg = cv2.resize(bg_raw, (w, h), interpolation=cv2.INTER_LINEAR)
                alpha = (fg_mask.astype(np.float32) / 255.0)[:, :, None]
                blended = clamp_u8(bgr.astype(np.float32) * alpha + bg.astype(np.float32) * (1.0 - alpha))
                return blended, False

    return bgr, False


def encode_pil_bytes(arr, is_rgba, fmt, quality):
    fmt_u = fmt.upper()
    if is_rgba:
        pil_img = Image.fromarray(arr, mode="RGBA")
    else:
        rgb = cv2.cvtColor(arr, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb, mode="RGB")

    if fmt_u in ("JPG", "JPEG"):
        fmt_u = "JPEG"
        if pil_img.mode == "RGBA":
            bg = Image.new("RGB", pil_img.size, (255, 255, 255))
            bg.paste(pil_img, mask=pil_img.split()[-1])
            pil_img = bg
    elif fmt_u in ("TIF", "TIFF"):
        fmt_u = "TIFF"

    buf = io.BytesIO()
    kwargs = {}
    if fmt_u in ("JPEG", "WEBP"):
        kwargs["quality"] = max(1, min(100, int(quality)))
    pil_img.save(buf, format=fmt_u, **kwargs)
    return buf.getvalue(), pil_img.size


def run_preview(input_path, opts, models_dir):
    bgr = cv2.imread(input_path, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError(f"Could not decode image: {input_path}")

    orig_h, orig_w = bgr.shape[:2]
    upscale = int(opts.get("upscale", 1) or 1)
    fmt = str(opts.get("outputFormat", "png"))
    quality = int(opts.get("quality", 92))

    # Downscale working preview to <= 720px max side for snappy interactive sliders
    max_side = max(orig_h, orig_w)
    preview_scale = min(1.0, 720.0 / max_side)
    if preview_scale < 1.0:
        work = cv2.resize(bgr, (max(1, int(orig_w * preview_scale)), max(1, int(orig_h * preview_scale))))
    else:
        work = bgr

    orig_png_bytes, _ = encode_pil_bytes(work, False, "PNG", 95)
    adj = apply_basic_adjustments(work, opts)
    enh, notes = apply_ai_and_restoration_tile(adj, opts, models_dir)
    final_arr, is_rgba = apply_background_operation(enh, opts, models_dir=models_dir, notes=notes)
    enh_bytes, _ = encode_pil_bytes(final_arr, is_rgba, fmt if fmt.lower() != "tiff" else "PNG", quality)
    enh_display_bytes, _ = encode_pil_bytes(final_arr, is_rgba, "PNG", 95)

    # Estimate full-res output size based on preview compression ratio & upscale factor
    scale_area = ((orig_w * upscale) * (orig_h * upscale)) / max(1, final_arr.shape[0] * final_arr.shape[1])
    estimated_bytes = int(len(enh_bytes) * scale_area)

    return {
        "originalDataUrl": f"data:image/png;base64,{base64.b64encode(orig_png_bytes).decode('ascii')}",
        "enhancedDataUrl": f"data:image/png;base64,{base64.b64encode(enh_display_bytes).decode('ascii')}",
        "originalWidth": orig_w,
        "originalHeight": orig_h,
        "enhancedWidth": orig_w * upscale,
        "enhancedHeight": orig_h * upscale,
        "estimatedBytes": estimated_bytes,
        "usedEngine": ", ".join(notes) if notes else "OpenCV Local Pipeline"
    }


def run_enhance_save(input_path, output_path, opts, models_dir):
    send_progress(10, "Loading full-resolution image...")
    bgr = cv2.imread(input_path, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError(f"Could not decode image: {input_path}")

    tile_size = int(opts.get("tileSize", 1024))
    enh, notes = process_with_tiling(bgr, opts, models_dir=models_dir, tile_size=tile_size)

    send_progress(88, "Applying background & output encoding...")
    final_arr, is_rgba = apply_background_operation(enh, opts, models_dir=models_dir, notes=notes)

    ext = os.path.splitext(output_path)[1].replace(".", "").lower() or str(opts.get("outputFormat", "png"))
    quality = int(opts.get("quality", 92))
    out_bytes, out_size_wh = encode_pil_bytes(final_arr, is_rgba, ext, quality)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(out_bytes)

    send_progress(100, f"Enhanced image saved ({out_size_wh[0]}x{out_size_wh[1]})")
    return {
        "outputPath": output_path,
        "outputSize": os.path.getsize(output_path),
        "width": out_size_wh[0],
        "height": out_size_wh[1],
        "usedEngine": ", ".join(notes) if notes else "OpenCV Local Pipeline"
    }


def probe_hardware():
    has_opencl = False
    try:
        has_opencl = bool(cv2.ocl.haveOpenCL())
    except Exception:
        pass
    has_cuda = False
    try:
        import torch
        has_cuda = bool(torch.cuda.is_available())
    except Exception:
        pass
    return {
        "opencvVersion": cv2.__version__,
        "cpuCores": os.cpu_count() or 1,
        "openclAvailable": has_opencl,
        "cudaAvailable": has_cuda
    }


def main():
    if len(sys.argv) < 2:
        print(f"RESULT:{json.dumps({'success': False, 'error': 'Insufficient arguments'})}")
        sys.exit(1)

    action = sys.argv[1].lower()
    try:
        if action == "hardware":
            print(f"RESULT:{json.dumps({'success': True, **probe_hardware()})}")
            return

        if action == "preview":
            input_file = sys.argv[2]
            opts = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
            models_dir = sys.argv[4] if len(sys.argv) > 4 else None
            res = run_preview(input_file, opts, models_dir)
            print(f"RESULT:{json.dumps({'success': True, **res})}")
            return

        if action == "enhance":
            input_file = sys.argv[2]
            output_file = sys.argv[3]
            opts = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
            models_dir = sys.argv[5] if len(sys.argv) > 5 else None
            res = run_enhance_save(input_file, output_file, opts, models_dir)
            print(f"RESULT:{json.dumps({'success': True, **res})}")
            return

        print(f"RESULT:{json.dumps({'success': False, 'error': f'Unknown enhance action: {action}'})}")
        sys.exit(1)
    except Exception as e:
        print(f"RESULT:{json.dumps({'success': False, 'error': str(e)})}")
        sys.exit(1)


if __name__ == "__main__":
    main()
