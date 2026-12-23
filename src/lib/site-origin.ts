import "server-only";

const DEV_ORIGINS: Record<string, true> = {
  "http://localhost:3001": true,
  "http://127.0.0.1:3001": true,
};

/** 生产环境必须显式配置，避免信任请求 Host / X-Forwarded-Host。 */
export function isTrustedSiteOrigin(origin: string) {
  const configured = process.env.SITE_ORIGIN?.trim();

  if (configured) {
    const url = new URL(configured);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("SITE_ORIGIN 必须是 http(s) 地址");
    }
    return origin === url.origin;
  }

  if (process.env.NODE_ENV !== "production") return Boolean(DEV_ORIGINS[origin]);
  throw new Error("生产环境必须配置 SITE_ORIGIN");
}
