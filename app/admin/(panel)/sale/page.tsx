import type { Metadata } from "next";
import HomeSectionScreen from "@/components/admin/HomeSectionScreen";

export const metadata: Metadata = { title: "Sale" };

export default function AdminSalePage() {
  return <HomeSectionScreen collection="sale" />;
}
