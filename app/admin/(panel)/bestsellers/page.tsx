import type { Metadata } from "next";
import HomeSectionScreen from "@/components/admin/HomeSectionScreen";

export const metadata: Metadata = { title: "Bestsellers" };

export default function AdminBestsellersPage() {
  return <HomeSectionScreen collection="bestseller" />;
}
