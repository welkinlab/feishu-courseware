import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(),
}));

vi.mock("@/lib/feishu/server", () => ({
  getAppAccessToken: mocks.getToken,
}));

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// 动态导入是刻意的：每个用例都要清空文章列表的进程内缓存。
async function loadModule() {
  return import("@/lib/content/feishu-articles");
}

function suppressLogs() {
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  mocks.getToken.mockReset();
  suppressLogs();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listPublishedArticles", () => {
  it("知识库权限失败时回退本地配置，并给出可读告警", async () => {
    mocks.getToken.mockRejectedValue(new Error("99991672 permission denied"));

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toHaveLength(8);
    expect(articles[0]).toMatchObject({
      id: "course-opening",
      title: "00| 课程开篇介绍",
    });
    expect(getArticleFeedInfo()).toMatchObject({
      source: "config",
      count: 8,
      warning: "应用缺少知识库读取权限（wiki:wiki:readonly）",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("从知识库读取 docx 节点，补充真实标题并缓存结果", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
              title: "Root",
              has_child: false,
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                space_id: "space-1",
                node_token: "doc-1",
                obj_token: "doc-token-1",
                obj_type: "docx",
                title: "01| 知识库标题",
                obj_edit_time: "1700000000",
                has_child: false,
              },
              {
                space_id: "space-1",
                node_token: "sheet-1",
                obj_token: "sheet-token-1",
                obj_type: "sheet",
                title: "表格",
                has_child: false,
              },
            ],
            has_more: false,
          },
        });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({
          code: 0,
          data: {
            metas: [{ doc_token: "doc-token-1", title: "01| 飞书真实标题" }],
          },
        });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toEqual([
      {
        id: "doc-1",
        slug: "doc-1",
        title: "01| 飞书真实标题",
        summary: "",
        docUrl: "https://example.feishu.cn/docx/doc-token-1",
        publishedAt: 1_700_000_000_000,
      },
    ]);
    expect(getArticleFeedInfo()).toEqual({ source: "wiki", count: 1, warning: undefined });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await listPublishedArticles();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("分批抓取子树时保持知识库顺序", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        const parent = new URL(url).searchParams.get("parent_node_token");
        if (!parent) {
          return jsonResponse({
            code: 0,
            data: {
              items: [
                {
                  space_id: "space-1",
                  node_token: "a",
                  obj_token: "doc-a",
                  obj_type: "docx",
                  title: "A",
                  has_child: true,
                },
                {
                  space_id: "space-1",
                  node_token: "b",
                  obj_token: "doc-b",
                  obj_type: "docx",
                  title: "B",
                  has_child: false,
                },
              ],
              has_more: false,
            },
          });
        }
        if (parent === "a") {
          return jsonResponse({
            code: 0,
            data: {
              items: [
                {
                  space_id: "space-1",
                  node_token: "c",
                  obj_token: "doc-c",
                  obj_type: "docx",
                  title: "C",
                  has_child: false,
                },
              ],
              has_more: false,
            },
          });
        }
        return jsonResponse({ code: 0, data: { items: [], has_more: false } });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({ code: 0, data: { metas: [] } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles.map((article) => article.id)).toEqual(["a", "c", "b"]);
  });

  it("知识库返回空列表时回退本地配置", async () => {
    mocks.getToken.mockResolvedValue("app-token");
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/wiki/v2/spaces/get_node")) {
        return jsonResponse({
          code: 0,
          data: {
            node: {
              space_id: "space-1",
              node_token: "root-node",
              obj_token: "root-obj",
              obj_type: "docx",
            },
          },
        });
      }
      if (url.includes("/wiki/v2/spaces/space-1/nodes")) {
        return jsonResponse({ code: 0, data: { items: [], has_more: false } });
      }
      if (url.includes("/drive/v1/metas/batch_query")) {
        return jsonResponse({ code: 0, data: { metas: [] } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getArticleFeedInfo, listPublishedArticles } = await loadModule();
    const articles = await listPublishedArticles();

    expect(articles).toHaveLength(8);
    expect(getArticleFeedInfo()).toMatchObject({
      source: "config",
      count: 8,
      warning: "知识库未返回可展示的 docx 节点",
    });
  });
});
