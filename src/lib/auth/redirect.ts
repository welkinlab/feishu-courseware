const INTERNAL_ORIGIN = "http://internal.invalid";

/** 只允许同源、绝对路径；兼容反斜杠、协议相对 URL 等绕过写法。 */
export function safeInternalPath(value: string | null | undefined, fallback = "/") {
  if (!value) return fallback;

  try {
    const url = new URL(value, INTERNAL_ORIGIN);
    if (url.origin !== INTERNAL_ORIGIN) return fallback;
    if (url.username || url.password) return fallback;
    if (!url.pathname.startsWith("/")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** 在内部路径校验之上，阻止普通读者跳转到后台路由。 */
export function safeNextPath(
  value: string | null | undefined,
  role: "READER" | "ADMIN",
) {
  const fallback = role === "ADMIN" ? "/admin" : "/";
  const path = safeInternalPath(value, fallback);

  if (role !== "ADMIN" && (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/admin?"))) {
    return fallback;
  }
  return path;
}
