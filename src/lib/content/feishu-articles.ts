import "server-only";
import { getAppAccessToken } from "@/lib/feishu/server";
import type { CourseArticle } from "@/lib/content/articles";
import { configuredArticles } from "@/lib/content/configured-articles";

const OPEN_API = "https://open.feishu.cn/open-apis";
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const TITLE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_TREE_DEPTH = 10;
const WIKI_CONCURRENCY = 3;

interface WikiNode {
  space_id: string;
  node_token: string;
  obj_token: string;
  obj_type: string;
  parent_node_token?: string;
  has_child?: boolean;
  title?: string;
  obj_edit_time?: string;
  node_create_time?: string;
}

interface WikiNodeList {
  items?: WikiNode[];
  has_more?: boolean;
  page_token?: string;
}

interface WikiNodeInfo {
  node?: WikiNode;
}

interface DocMeta {
  doc_token: string;
  title?: string;
}

interface MetaQueryResult {
  metas?: DocMeta[];
}

interface FeishuResponse<T> {
  code?: number;
  msg?: string;
  data?: T;
}

interface CollectedNode {
  node: WikiNode;
  ancestors: string[];
}

async function feishuRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAppAccessToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init?.body) headers.set("Content-Type", "application/json");

  const response = await fetch(`${OPEN_API}${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: init?.signal ?? AbortSignal.timeout(10_000),
  });

  const payload = (await response.json()) as FeishuResponse<T>;
  if (!response.ok || payload.code !== 0 || !payload.data) {
    throw new Error(`${path} 返回 ${payload.code ?? response.status}：${payload.msg ?? "未知错误"}`);
  }
  return payload.data;
}

async function getWikiNode(token: string) {
  const basePath = `/wiki/v2/spaces/get_node?token=${encodeURIComponent(token)}`;
  try {
    const data = await feishuRequest<WikiNodeInfo>(basePath);
    if (data.node) return data.node;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("99991672") || message.includes("131006")) throw error;
    // 节点 token 不带 obj_type 查询失败时，回退到 obj_type=docx 查询
  }
  const data = await feishuRequest<WikiNodeInfo>(`${basePath}&obj_type=docx`);
  return data.node;
}

async function listWikiChildren(spaceId: string, parentNodeToken?: string) {
  const nodes: WikiNode[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({ page_size: "50" });
    if (parentNodeToken) params.set("parent_node_token", parentNodeToken);
    if (pageToken) params.set("page_token", pageToken);

    const data = await feishuRequest<WikiNodeList>(
      `/wiki/v2/spaces/${encodeURIComponent(spaceId)}/nodes?${params.toString()}`,
    );
    nodes.push(...(data.items ?? []));

    if (!data.has_more || !data.page_token) break;
    pageToken = data.page_token;
  }

  return nodes;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      const item = items[index];
      if (item === undefined) return;
      results[index] = await task(item);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

/** 保持知识库树顺序，同时把独立子树限制在有限并发内抓取。 */
async function collectNodes(
  spaceId: string,
  parentNodeToken: string | undefined,
  ancestors: string[],
  depth = 0,
): Promise<CollectedNode[]> {
  if (depth > MAX_TREE_DEPTH) return [];

  const children = await listWikiChildren(spaceId, parentNodeToken);
  const groups = await mapWithConcurrency(
    children,
    WIKI_CONCURRENCY,
    async (node) => {
      const direct = node.obj_type === "docx" ? [{ node, ancestors }] : [];
      if (!node.has_child) return direct;

      const descendants = await collectNodes(
        spaceId,
        node.node_token,
        [...ancestors, node.title?.trim() || "未命名文档"],
        depth + 1,
      );
      return [...direct, ...descendants];
    },
  );

  return groups.flat();
}

interface WikiContext {
  spaceId: string;
  rootNodeToken?: string;
}

async function resolveWikiContext(): Promise<WikiContext | null> {
  const configuredSpaceId = process.env.FEISHU_WIKI_SPACE_ID?.trim();
  const rootToken = process.env.FEISHU_WIKI_ROOT_NODE_TOKEN?.trim();

  // 显式配置了空间与根节点时，无需额外调用 get_node 解析空间。
  if (configuredSpaceId && rootToken) {
    return { spaceId: configuredSpaceId, rootNodeToken: rootToken };
  }

  const root = rootToken ? await getWikiNode(rootToken) : undefined;

  let spaceId = configuredSpaceId ?? root?.space_id;
  if (!spaceId) {
    const fallbackToken = configuredArticles[0]?.docUrl.split("/docx/")[1]?.split(/[/?#]/)[0];
    if (fallbackToken) {
      const node = await getWikiNode(fallbackToken);
      spaceId = node?.space_id;
    }
  }

  return spaceId
    ? { spaceId, rootNodeToken: root?.node_token }
    : null;
}

function articleHost() {
  const explicit = process.env.FEISHU_DOC_HOST?.trim();
  if (explicit) return explicit.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return new URL(configuredArticles[0]?.docUrl ?? "https://example.feishu.cn").host;
}

async function loadWikiArticles(): Promise<CourseArticle[]> {
  const context = await resolveWikiContext();
  if (!context) return [];

  const collected = await collectNodes(
    context.spaceId,
    context.rootNodeToken,
    [],
  );

  const host = articleHost();
  return collected.map(({ node, ancestors }) => ({
    id: node.node_token,
    slug: node.node_token,
    title: node.title?.trim() || "未命名文档",
    summary: ancestors.filter(Boolean).join(" / "),
    docUrl: `https://${host}/docx/${node.obj_token}`,
    publishedAt: Number(node.obj_edit_time ?? node.node_create_time ?? 0) * 1000,
  }));
}

function docTokenFromUrl(docUrl: string) {
  return docUrl.split("/docx/")[1]?.split(/[/?#]/)[0];
}

const titleCache = new Map<string, { title: string; expiresAt: number }>();
const UNTITLED_ARTICLE_TITLE = "未命名文档";

function hasUsableTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length > 0 && trimmed !== UNTITLED_ARTICLE_TITLE;
}

async function applyDocumentTitles(
  articles: CourseArticle[],
  options: { skipIfTitled?: boolean } = {},
) {
  if (articles.length === 0) return articles;

  const tokens = [...new Set(articles.map((article) => docTokenFromUrl(article.docUrl)))]
    .filter((token): token is string => Boolean(token));
  const tokensNeedingTitle = options.skipIfTitled
    ? new Set(
        articles
          .filter((article) => !hasUsableTitle(article.title))
          .map((article) => docTokenFromUrl(article.docUrl))
          .filter((token): token is string => Boolean(token)),
      )
    : new Set(tokens);
  const now = Date.now();
  const missing = [...tokensNeedingTitle].filter((token) => {
    const cached = titleCache.get(token);
    return !cached || cached.expiresAt <= now;
  });

  for (let index = 0; index < missing.length; index += 50) {
    const requestDocs = missing.slice(index, index + 50).map((docToken) => ({
      doc_token: docToken,
      doc_type: "docx",
    }));

    try {
      const data = await feishuRequest<MetaQueryResult>("/drive/v1/metas/batch_query", {
        method: "POST",
        body: JSON.stringify({ request_docs: requestDocs, with_url: true }),
      });
      for (const meta of data.metas ?? []) {
        if (meta.title) {
          titleCache.set(meta.doc_token, { title: meta.title, expiresAt: now + TITLE_CACHE_TTL_MS });
        }
      }
    } catch (error) {
      console.warn("[articles] 获取飞书文档标题失败", error instanceof Error ? error.message : error);
    }
  }

  console.info(
    `[articles] 标题缓存命中 ${tokensNeedingTitle.size - missing.length}/${tokensNeedingTitle.size}`,
  );
  return articles.map((article) => {
    const token = docTokenFromUrl(article.docUrl);
    const title = token ? titleCache.get(token)?.title : undefined;
    return title ? { ...article, title } : article;
  });
}

export interface ArticleFeedInfo {
  source: "wiki" | "config";
  count: number;
  warning?: string;
}

// 进程内文章缓存：正常命中 TTL；并发请求共享同一个 inflight Promise。
let cache: { articles: CourseArticle[]; expiresAt: number } | null = null;
let inflight: Promise<CourseArticle[]> | null = null;
let lastFeedInfo: ArticleFeedInfo = { source: "config", count: configuredArticles.length };

/**
 * 从飞书知识库构建文章列表；权限/网络失败时回退到本地配置。
 * 回退缓存时间缩短到 1 分钟，避免权限恢复后长时间显示旧列表。
 */
async function loadArticles() {
  let articles: CourseArticle[] = [];
  let warning: string | undefined;

  try {
    articles = await loadWikiArticles();
    if (articles.length === 0) warning = "知识库未返回可展示的 docx 节点";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warning = message.includes("99991672") || message.includes("wiki:wiki")
      ? "应用缺少知识库读取权限（wiki:wiki:readonly）"
      : message.slice(0, 180);
    console.warn("[articles] 知识库加载失败，回退本地配置", message);
  }

  const fromWiki = articles.length > 0;
  if (!fromWiki) {
    articles = configuredArticles.map((article) => ({ ...article }));
  }

  const titled = await applyDocumentTitles(articles, { skipIfTitled: fromWiki });
  const configuredTtl = Number(process.env.FEISHU_ARTICLES_TTL_MS) || DEFAULT_CACHE_TTL_MS;
  const ttl = fromWiki ? configuredTtl : Math.min(configuredTtl, 60_000);
  cache = { articles: titled, expiresAt: Date.now() + ttl };
  lastFeedInfo = { source: fromWiki ? "wiki" : "config", count: titled.length, warning };
  console.info(`[articles] 来源=${fromWiki ? "飞书知识库" : "本地配置"}，共 ${titled.length} 篇`);
  return titled;
}

export function getArticleFeedInfo() {
  return lastFeedInfo;
}

/**
 * 获取当前可展示文章列表。
 *
 * 冷启动时等待加载；缓存过期后按 stale-while-revalidate 立即返回旧列表，
 * 同时在后台触发一次去重的刷新，避免同步阻塞页面渲染。
 */
export async function listPublishedArticles() {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.articles;

  if (!inflight) {
    inflight = loadArticles().finally(() => {
      inflight = null;
    });
  }

  if (cache) {
    const stale = cache.articles;
    void inflight.catch(() => stale);
    return stale;
  }

  return inflight;
}
