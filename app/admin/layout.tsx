import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | RULE Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-dark min-h-screen bg-[#f5f5f5] text-[#111111]">{children}</div>;
}
