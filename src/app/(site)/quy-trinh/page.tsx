import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { ProcessContent } from "./ProcessContent";

const PAGE_DESCRIPTION =
  "Quy trình 6 bước làm việc của Funti Kidbooks Studio — từ tiếp nhận yêu cầu, nghiên cứu ý tưởng, phác thảo, minh hoạ đến bàn giao file chuẩn in ấn.";

export const metadata: Metadata = pageMetadata({ title: "Quy trình", description: PAGE_DESCRIPTION, path: "/quy-trinh" });

export default function ProcessPage() {
  return <ProcessContent />;
}
