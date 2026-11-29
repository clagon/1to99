import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "プレイ中 | 1 to 99",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RoomLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
