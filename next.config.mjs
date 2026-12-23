export default {
  ...(process.env.VIBEDESK_DESKTOP_BUILD === "1" ? { output: "standalone" } : {}),
  devIndicators: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/api",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; object-src 'none'; worker-src 'self' blob:; base-uri 'none'; connect-src 'self' ws: wss:; img-src 'self' data: blob:",
          },
        ],
      },
    ];
  },
};
