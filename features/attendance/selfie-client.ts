/**
 * FR-022 — nén ảnh selfie trên máy trước khi gửi (~200 KB JPEG, cạnh dài ≤ 720 px). Hai nguồn: khung hình camera trong
 * app (`captureVideoFrame`, M12-05) hoặc ảnh chọn / chụp từ máy (`compressSelfie`, xoay theo EXIF). Trả base64 không
 * tiền tố `data:` (server kiểm lại loại + kích thước rồi lưu RustFS).
 */
const MAX_SIDE = 720
const TARGET_BYTES = 200 * 1024

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", quality))
}

function draw(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Canvas → JPEG base64 ≤ ~200 KB (giảm chất lượng dần). */
async function encode(canvas: HTMLCanvasElement): Promise<{ base64: string; previewUrl: string }> {
  let quality = 0.82
  let blob = await toBlob(canvas, quality)
  while (blob.size > TARGET_BYTES && quality > 0.4) {
    quality -= 0.1
    blob = await toBlob(canvas, quality)
  }
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ""
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return { base64: btoa(bin), previewUrl: URL.createObjectURL(blob) }
}

/** Ảnh chọn / chụp từ máy (input file) → base64. */
export async function compressSelfie(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  const canvas = draw(bitmap, bitmap.width, bitmap.height)
  bitmap.close()
  return (await encode(canvas)).base64
}

/** Khung hình hiện tại của camera trong app → base64 + URL xem trước (nhớ `URL.revokeObjectURL`). */
export async function captureVideoFrame(video: HTMLVideoElement) {
  if (!video.videoWidth || !video.videoHeight) throw new Error("Camera chưa sẵn sàng")
  return encode(draw(video, video.videoWidth, video.videoHeight))
}

/** Trình duyệt mở được camera trong app? (cần HTTPS hoặc localhost) */
export const canUseLiveCamera = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext
