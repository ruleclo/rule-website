import type { Metadata } from "next";
import HomeSectionScreen from "@/components/admin/HomeSectionScreen";

export const metadata: Metadata = { title: "New Arrivals" };

export default function AdminNewArrivalsPage() {
  return <HomeSectionScreen collection="new" />;
}
