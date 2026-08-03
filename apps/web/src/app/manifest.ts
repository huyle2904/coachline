import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Coachline",
    short_name: "Coachline",
    description: "Practical English coaching for coding work.",
    start_url: "/library",
    display: "standalone",
    background_color: "#fbfaf7",
    theme_color: "#2d5b50",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }],
  };
}
