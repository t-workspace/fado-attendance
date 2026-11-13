/**
 * FR-021 (ADR-011) — khóa thiết bị bổ sung phía trình duyệt. Một cặp khóa ECDSA P-256 cho mỗi trình duyệt, tạo bằng
 * WebCrypto với `extractable: false` (khóa riêng không đọc ra được, không đồng bộ sang máy khác), lưu trong IndexedDB.
 * Mọi lỗi (trình duyệt cũ, ẩn danh, bị chặn bộ nhớ) → null: server quyết định có bắt buộc hay không (REQUIRE_DEVICE_KEY).
 */

const DB_NAME = "fado-attendance"
const STORE = "device-key"
const KEY = "p256"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = run(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result as T)
        req.onerror = () => reject(req.error)
      }),
  )
}

async function loadPair(): Promise<CryptoKeyPair | null> {
  try {
    return (await idb<CryptoKeyPair | undefined>("readonly", (s) => s.get(KEY))) ?? null
  } catch {
    return null
  }
}

/** Khóa thiết bị của trình duyệt này; chưa có thì tạo (lúc đăng ký thiết bị). Trả JWK khóa công khai. */
export async function deviceKeyPublicJwk(): Promise<JsonWebKey | null> {
  try {
    let pair = await loadPair()
    if (!pair) {
      pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])
      await idb("readwrite", (s) => s.put(pair, KEY))
    }
    const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", pair.publicKey)
    return { kty, crv, x, y }
  } catch {
    return null
  }
}

/** Ký challenge của lần chấm bằng khóa thiết bị (base64url, IEEE P1363). Không có khóa → null. */
export async function signWithDeviceKey(challenge: string): Promise<string | null> {
  try {
    const pair = await loadPair()
    if (!pair) return null
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, new TextEncoder().encode(challenge)))
    let bin = ""
    for (const b of sig) bin += String.fromCharCode(b)
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  } catch {
    return null
  }
}
