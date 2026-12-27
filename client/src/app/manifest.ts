import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Shababul Khair Halal Investment",
    short_name: "Shababul Khair",
    description:
      "Shariah-compliant halal investment cooperative — manage investment cycles, wallet deposits, shareholdings, and profit distributions.",
    start_url: "/user/dashboard",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    lang: "en",
    dir: "ltr",
    background_color: "#ffffff",
    theme_color: "#4cc157",
    categories: ["finance", "business"],
    launch_handler: {
      client_mode: ["focus-existing", "auto"],
    },
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Member Dashboard",
        short_name: "Dashboard",
        description: "View your portfolio summary and active investment cycles",
        url: "/user/dashboard",
        icons: [
          {
            src: "/icons/shortcut-96x96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
      {
        name: "Wallet & Deposits",
        short_name: "Wallet",
        description: "Check spendable balance, deposits, and withdrawals",
        url: "/user/wallet",
        icons: [
          {
            src: "/icons/shortcut-96x96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
      {
        name: "Investment Cycles",
        short_name: "Cycles",
        description: "Browse open cycles and purchase shares",
        url: "/user/cycles",
        icons: [
          {
            src: "/icons/shortcut-96x96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
      {
        name: "My Investments",
        short_name: "Portfolio",
        description: "Track your shareholdings and earned profits",
        url: "/user/investments",
        icons: [
          {
            src: "/icons/shortcut-96x96.png",
            sizes: "96x96",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
