import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VibeDesk",
    short_name: "VibeDesk",
    description: "Osobní pracovní prostředí pro projekty a AI",
    lang: "cs",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8fb",
    theme_color: "#fafaff",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
