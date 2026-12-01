import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ลิงก์เก่าก่อนมีหลายเรื่อง — เดิมมีเรื่องเดียวที่ path ไม่มี slug; เรียงแบบเจาะจงก่อน
  async redirects() {
    if (process.env.SITE_V2 === "1") {
      return [
        {
          source: "/read/book/:volume/:bookChapter",
          destination: "/book/phet-phra-uma/chapter/:volume/:bookChapter",
          permanent: false,
        },
        { source: "/read/:id", destination: "/read/phet-phra-uma/:id", permanent: false },
        { source: "/characters", destination: "/book/phet-phra-uma/characters", permanent: false },
        {
          source: "/b/:book/chapter/:volume/:bookChapter",
          destination: "/book/:book/chapter/:volume/:bookChapter",
          permanent: false,
        },
        { source: "/b/:book/characters", destination: "/book/:book/characters", permanent: false },
        { source: "/b/:book/:id", destination: "/read/:book/:id", permanent: false },
        { source: "/b/:book", destination: "/book/:book", permanent: false },
      ];
    }
    return [
      {
        source: "/read/book/:volume/:bookChapter",
        destination: "/b/phet-phra-uma/chapter/:volume/:bookChapter",
        permanent: true,
      },
      { source: "/read/:id", destination: "/b/phet-phra-uma/:id", permanent: true },
      { source: "/characters", destination: "/b/phet-phra-uma/characters", permanent: true },
    ];
  },
};

export default nextConfig;
