import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ roomId: string }>;
}): Promise<Metadata> {
  const { roomId } = await params;
  const code = roomId.toUpperCase();
  const title = `ルーム「${code}」への招待 | 1 to 99`;
  const description =
    "招待リンクからすぐ参加！無料・登録不要の協力パーティーゲーム「1 to 99」";

  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title,
      description,
      images: [
        {
          url: "/ogp.png",
          width: 1200,
          height: 630,
          alt: "1 to 99｜協力パーティーゲーム",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/ogp.png"],
    },
  };
}

export default function RoomLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
