import "server-only";
import { createHash, randomBytes } from "node:crypto";

const APP_TOKEN_URL = "https://open.feishu.cn/open-apis/auth/v3/app_access_token/internal";
const JSAPI_TICKET_URL = "https://open.feishu.cn/open-apis/jssdk/ticket/get";
const CACHE_SKEW_MS = 60_000;
const SOFT_REFRESH_WINDOW_MS = 5 * 60 * 1000;
const FEISHU_REQUEST_TIMEOUT_MS = 10_000;

interface TokenCache {
  value: string;
  expiresAt: number;
}

interface AppTokenResponse {
  code?: number;
  msg?: string;
  app_access_token?: string;
  expire?: number;
}

interface JsapiTicketResponse {
  code?: number;
  msg?: string;
  data?: {
    ticket?: string;
    expire_in?: number;
  };
}

let appTokenCache: TokenCache | null = null;
let appTicketCache: TokenCache | null = null;
let appTokenInflight: Promise<string> | null = null;
let appTicketInflight: Promise<string> | null = null;

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`缺少环境变量 ${name}`);
  return value;
}

function cacheIsFresh(cache: TokenCache | null): cache is TokenCache {
  return Boolean(cache && cache.expiresAt > Date.now() + CACHE_SKEW_MS);
}

function cacheNeedsSoftRefresh(cache: TokenCache | null): cache is TokenCache {
  if (!cache) return false;
  const remaining = cache.expiresAt - Date.now();
  return remaining > CACHE_SKEW_MS && remaining <= SOFT_REFRESH_WINDOW_MS;
}

function startAppAccessTokenRefresh() {
  if (appTokenInflight) return appTokenInflight;

  appTokenInflight = (async () => {
    try {
      const response = await fetch(APP_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: requiredEnv("FEISHU_APP_ID"),
          app_secret: requiredEnv("FEISHU_APP_SECRET"),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(FEISHU_REQUEST_TIMEOUT_MS),
      });
      const data = (await response.json()) as AppTokenResponse;

      if (!response.ok || data.code !== 0 || !data.app_access_token) {
        throw new Error(`获取 app_access_token 失败：${data.msg ?? response.status}`);
      }

      appTokenCache = {
        value: data.app_access_token,
        expiresAt: Date.now() + (data.expire ?? 7200) * 1000,
      };
      return appTokenCache.value;
    } finally {
      appTokenInflight = null;
    }
  })();

  return appTokenInflight;
}

export async function getAppAccessToken() {
  if (cacheIsFresh(appTokenCache)) {
    if (cacheNeedsSoftRefresh(appTokenCache)) {
      void startAppAccessTokenRefresh().catch(() => {
        // 后台刷新失败时继续使用当前仍有效的 token
      });
    }
    return appTokenCache.value;
  }
  return startAppAccessTokenRefresh();
}

async function requestJsapiTicket(accessToken: string) {
  const response = await fetch(JSAPI_TICKET_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(FEISHU_REQUEST_TIMEOUT_MS),
  });
  const data = (await response.json()) as JsapiTicketResponse;

  if (!response.ok || data.code !== 0 || !data.data?.ticket) {
    throw new Error(`获取 jsapi_ticket 失败：${data.msg ?? response.status}`);
  }

  return {
    value: data.data.ticket,
    expiresAt: Date.now() + (data.data.expire_in ?? 7200) * 1000,
  };
}

function startJsapiTicketRefresh() {
  if (appTicketInflight) return appTicketInflight;

  appTicketInflight = (async () => {
    try {
      const token = await getAppAccessToken();
      appTicketCache = await requestJsapiTicket(token);
      return appTicketCache.value;
    } finally {
      appTicketInflight = null;
    }
  })();

  return appTicketInflight;
}

async function getAppJsapiTicket() {
  if (cacheIsFresh(appTicketCache)) {
    if (cacheNeedsSoftRefresh(appTicketCache)) {
      void startJsapiTicketRefresh().catch(() => {
        // 后台刷新失败时继续使用当前仍有效的 ticket
      });
    }
    return appTicketCache.value;
  }
  return startJsapiTicketRefresh();
}

function sign(ticket: string, nonceStr: string, timestamp: number, url: string) {
  const source = `jsapi_ticket=${ticket}&noncestr=${nonceStr}&timestamp=${timestamp}&url=${url}`;
  return createHash("sha1").update(source).digest("hex");
}

export async function createFeishuConfig(pageUrl: string) {
  const parsedPageUrl = new URL(pageUrl);
  parsedPageUrl.search = "";
  parsedPageUrl.hash = "";
  const normalizedPageUrl = parsedPageUrl.toString();

  const ticket = await getAppJsapiTicket();
  const nonceStr = randomBytes(16).toString("hex");
  const timestamp = Date.now();

  return {
    appId: requiredEnv("FEISHU_APP_ID"),
    timestamp,
    nonceStr,
    signature: sign(ticket, nonceStr, timestamp, normalizedPageUrl),
    url: normalizedPageUrl,
    jsApiList: ["DocsComponent"],
  };
}
