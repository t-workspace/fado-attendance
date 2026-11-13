/**
 * Đã mở hộp quà hôm nay trên máy này chưa — chỉ để trình bày (không phải dữ liệu nghiệp vụ: số điểm đã quay ở server lúc
 * chấm vào). Bấm (x) không mở thì hộp vẫn chờ trên trang chủ để mở sau. Lỗi bộ nhớ trình duyệt → coi như chưa mở.
 */
const key = (boxKey: string) => `fado:box-opened:${boxKey}`
const EVENT = "fado:box-opened"

export function isBoxOpened(boxKey: string): boolean {
  try {
    return window.localStorage.getItem(key(boxKey)) === "1"
  } catch {
    return false
  }
}

export function markBoxOpened(boxKey: string) {
  try {
    window.localStorage.setItem(key(boxKey), "1")
  } catch {
    // Chế độ ẩn danh / bị chặn bộ nhớ: lần sau hộp hiện lại nút "Mở" — không ảnh hưởng điểm
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Cho `useSyncExternalStore`: báo khi hộp được mở (tab này hoặc tab khác). */
export function subscribeBoxOpened(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener("storage", cb)
  }
}
