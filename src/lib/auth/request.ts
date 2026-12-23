import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

/**
 * 读取可信客户端 IP。
 *
 * 默认返回 null（跳过 IP 维度限流），只有显式 TRUST_PROXY=true 才读取代理头：
 * - 默认只信任 x-forwarded-for 的最后一跳（由最靠近应用的受信代理追加，避免客户端伪造）；
 * - 只有当显式配置 TRUST_PROXY_HEADER=x-real-ip 且代理会强制覆盖该请求头时，才优先读取 x-real-ip。
 */
export async function getClientIp(): Promise<string | null> {
  if (process.env.TRUST_PROXY !== "true") return null;

  const headerStore = await headers();
  if (process.env.TRUST_PROXY_HEADER?.trim().toLowerCase() === "x-real-ip") {
    const realIp = headerStore.get("x-real-ip")?.trim();
    if (realIp && isIP(realIp)) return realIp;
  }

  const forwarded = headerStore.get("x-forwarded-for");
  if (!forwarded) return null;

  const candidate = forwarded.split(",").map((part) => part.trim()).filter(Boolean).at(-1);
  return candidate && isIP(candidate) ? candidate : null;
}
