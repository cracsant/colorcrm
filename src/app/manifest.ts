import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ColorCRM",
    short_name: "ColorCRM",
    description: "Личная CRM для колориста",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/ColorCRM-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
