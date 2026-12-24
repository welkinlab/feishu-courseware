import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
const APP_TOKEN = ["app", "token"].join("-");

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// 动态导入是刻意的：每个用例都要重新加载模块，清空进程内 token/ticket 缓存。
async function loadModule() {
  return import("@/lib/feishu/server");
}

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("FEISHU_APP_ID", "cli-test");
  vi.stubEnv("FEISHU_APP_SECRET", "secret-test");
});

describe("createFeishuConfig", () => {
  it("获取 token/ticket 并生成可校验的签名", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "ticket-value", expire_in: 7200 } }));

    const { createFeishuConfig } = await loadModule();
    const config = await createFeishuConfig("http://localhost:3001/?article=abc#section");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const tokenRequest = fetchMock.mock.calls[0];
    expect(tokenRequest?.[0]).toBe(
      "https://open.feishu.cn/open-apis/auth/v3/app_access_token/internal",
    );
    expect(JSON.parse(String(tokenRequest?.[1]?.body))).toEqual({
      app_id: "cli-test",
      app_secret: "secret-test",
    });

    const ticketRequest = fetchMock.mock.calls[1];
    expect(ticketRequest?.[0]).toBe("https://open.feishu.cn/open-apis/jssdk/ticket/get");
    expect(ticketRequest?.[1]?.headers).toEqual({
      Authorization: `Bearer ${APP_TOKEN}`,
    });
    expect(tokenRequest?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(ticketRequest?.[1]?.signal).toBeInstanceOf(AbortSignal);

    expect(config).toMatchObject({
      appId: "cli-test",
      url: "http://localhost:3001/",
      jsApiList: ["DocsComponent"],
    });
    expect(config.nonceStr).toMatch(/^[a-f0-9]{32}$/);
    expect(config.timestamp).toBeGreaterThan(0);

    const expectedSignature = createHash("sha1")
      .update(
        `jsapi_ticket=ticket-value&noncestr=${config.nonceStr}&timestamp=${config.timestamp}&url=${config.url}`,
      )
      .digest("hex");
    expect(config.signature).toBe(expectedSignature);
  });

  it("并发冷启动只请求一次 token 和 ticket", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "ticket-value", expire_in: 7200 } }));

    const { createFeishuConfig } = await loadModule();
    await Promise.all([
      createFeishuConfig("http://localhost:3001/"),
      createFeishuConfig("http://localhost:3001/"),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("缓存 token 和 ticket，重复调用不再请求飞书", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "ticket-value", expire_in: 7200 } }));

    const { createFeishuConfig } = await loadModule();
    await createFeishuConfig("http://localhost:3001/");
    await createFeishuConfig("http://localhost:3001/");

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("token 接口业务错误时抛出可读错误", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ code: 999, msg: "invalid app" }));

    const { createFeishuConfig } = await loadModule();
    await expect(createFeishuConfig("http://localhost:3001/")).rejects.toThrow(
      "获取 app_access_token 失败：invalid app",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("token 接口 HTTP 错误时抛出状态码", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 500));

    const { createFeishuConfig } = await loadModule();
    await expect(createFeishuConfig("http://localhost:3001/")).rejects.toThrow(
      "获取 app_access_token 失败：500",
    );
  });

  it("ticket 接口失败时中止签名", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 1, msg: "ticket denied" }));

    const { createFeishuConfig } = await loadModule();
    await expect(createFeishuConfig("http://localhost:3001/")).rejects.toThrow(
      "获取 jsapi_ticket 失败：ticket denied",
    );
  });

  it("缺少应用凭证时直接失败", async () => {
    vi.stubEnv("FEISHU_APP_ID", "");

    const { createFeishuConfig } = await loadModule();
    await expect(createFeishuConfig("http://localhost:3001/")).rejects.toThrow(
      "缺少环境变量 FEISHU_APP_ID",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("token 与 ticket 临近过期时先返回缓存并后台静默刷新", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 120 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "old-ticket", expire_in: 120 } }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: "new-token", expire: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "new-ticket", expire_in: 7200 } }));

    const { createFeishuConfig } = await loadModule();
    const first = await createFeishuConfig("http://localhost:3001/");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const second = await createFeishuConfig("http://localhost:3001/");
    const expectedOldSignature = createHash("sha1")
      .update(
        `jsapi_ticket=old-ticket&noncestr=${second.nonceStr}&timestamp=${second.timestamp}&url=${second.url}`,
      )
      .digest("hex");
    expect(second.signature).toBe(expectedOldSignature);
    expect(first.signature).not.toBe(second.signature);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const third = await createFeishuConfig("http://localhost:3001/");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const expectedNewSignature = createHash("sha1")
      .update(
        `jsapi_ticket=new-ticket&noncestr=${third.nonceStr}&timestamp=${third.timestamp}&url=${third.url}`,
      )
      .digest("hex");
    expect(third.signature).toBe(expectedNewSignature);
  });

  it("后台刷新失败时静默保留仍有效的缓存", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ code: 0, app_access_token: APP_TOKEN, expire: 120 }))
      .mockResolvedValueOnce(jsonResponse({ code: 0, data: { ticket: "old-ticket", expire_in: 120 } }));

    const { createFeishuConfig } = await loadModule();
    await createFeishuConfig("http://localhost:3001/");
    fetchMock.mockRejectedValue(new Error("network down"));

    const config = await createFeishuConfig("http://localhost:3001/");
    expect(config.url).toBe("http://localhost:3001/");
    await vi.waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(4));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const again = await createFeishuConfig("http://localhost:3001/");
    expect(again.url).toBe("http://localhost:3001/");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it("非法页面 URL 直接失败", async () => {
    const { createFeishuConfig } = await loadModule();
    await expect(createFeishuConfig("not-a-url")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
