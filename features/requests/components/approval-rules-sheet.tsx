"use client"

import { BookOpenCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

const RULES: { title: string; body: string }[] = [
  { title: "Đơn của ai", body: "Chỉ đơn của nhân viên nhận bạn là manager (HR chọn khi onboarding). Đơn của chính bạn do manager của bạn duyệt." },
  { title: "Hạn duyệt", body: "Duyệt trước hết ngày 27. Từ ngày 28 kỳ công đã chốt — đơn của kỳ cũ hiện “Quá hạn chốt công”, không duyệt được nữa." },
  { title: "Sau khi duyệt", body: "Công và chuỗi 🔥 của nhân viên tính lại ngay." },
  { title: "Bù công", body: "Giờ vào / ra đề nghị thay giờ chấm của ngày đó." },
  { title: "WFH, công tác", body: "Ngày đã duyệt nhân viên không chấm công — ghi đủ giờ làm theo quy định, giữ chuỗi 🔥." },
  { title: "Làm ngày nghỉ", body: "Chủ nhật / lễ / nghỉ bù nhân viên đi làm: “Tính công” → công theo buổi như ngày thường; “Tăng ca” → giờ làm ghi vào cột tăng ca để HR tính lương. Không có đơn duyệt thì lần chấm ngày nghỉ không tính." },
  { title: "Từ chối", body: "Bắt buộc ghi lý do — nhân viên thấy lý do trong mục Đơn." },
]

/** SCR-012 — quy tắc duyệt đơn gom vào ngăn bên phải thay cho đoạn mô tả dài (STYLE_DESIGN §9.3). */
export function ApprovalRulesSheet() {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" className="gap-1.5" />}>
        <BookOpenCheck aria-hidden /> Quy tắc duyệt
      </SheetTrigger>
      <SheetContent side="right" className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Quy tắc duyệt đơn</SheetTitle>
          <SheetDescription>Áp cho đơn nghỉ phép, làm việc tại nhà, công tác, bù công.</SheetDescription>
        </SheetHeader>
        <dl className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
          {RULES.map((r) => (
            <div key={r.title} className="rounded-lg border p-3">
              <dt className="text-sm font-medium">{r.title}</dt>
              <dd className="mt-0.5 text-sm text-muted-foreground">{r.body}</dd>
            </div>
          ))}
        </dl>
      </SheetContent>
    </Sheet>
  )
}
