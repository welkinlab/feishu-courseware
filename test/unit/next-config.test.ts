import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("nextConfig headers", () => {
  it("为 vendor 资源配置长期不可变缓存并保留安全响应头", async () => {
    const routes = (await nextConfig.headers?.()) ?? [];
    const vendorRoute = routes.find((route) => route.source === "/vendor/:path*");
    expect(vendorRoute?.headers).toContainEqual({
      key: "Cache-Control",
      value: "public, max-age=31536000, immutable",
    });

    const globalRoute = routes.find((route) => route.source === "/:path*");
    expect(globalRoute?.headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "Content-Security-Policy" }),
        expect.objectContaining({ key: "X-Frame-Options" }),
        expect.objectContaining({ key: "X-Content-Type-Options" }),
      ]),
    );
  });
});
