/**
 * FR-022 — nén ảnh selfie trên điện thoại trước khi gửi (~200 KB JPEG, cạnh dài ≤ 720 px). Xoay theo EXIF
 * (`imageOrientation: "from-image"`). Trả base64 không tiền tố `data:` (server kiểm lại loại + kích thước).
 */
const MAX_SIDE = 720
const TARGET_BYTES = 200 * 1024

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", quality))
}

export async function compressSelfie(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  let quality = 0.82
  let blob = await toBlob(canvas, quality)
  while (blob.size > TARGET_BYTES && quality > 0.4) {
    quality -= 0.1
    blob = await toBlob(canvas, quality)
  }
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ""
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
