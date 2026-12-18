import type { Metadata } from "next";
import HomeSectionScreen from "@/components/admin/HomeSectionScreen";

export const metadata: Metadata = { title: "Essentials" };

export default function AdminEssentialsPage() {
  return <HomeSectionScreen collection="essential" />;
}
