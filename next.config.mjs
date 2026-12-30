export default {
  devIndicators: false,
  serverExternalPackages: ["playwright", "playwright-core"],
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
  experimental: { serverActions: { bodySizeLimit: "14mb" } },
  outputFileTracingExcludes: { "/*": ["./private/**/*"] },
};
