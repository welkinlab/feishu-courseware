import "server-only";
import type { CourseArticle } from "@/lib/content/articles";

/**
 * 飞书知识库不可用时的本地兜底示例列表；仅服务端可读取文档 URL。
 * 生产环境请通过环境变量配置飞书知识库同步，或替换为自有示例文档地址。
 */
export const configuredArticles: CourseArticle[] = [
  {
    id: "course-opening",
    slug: "course-opening",
    title: "00| 课程开篇介绍",
    summary: "实战课程的整体介绍与学习路径。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-01",
    publishedAt: Date.UTC(2026, 10, 15, 8, 0),
  },
  {
    id: "workbuddy-intro",
    slug: "workbuddy-intro",
    title: "01| 产品介绍与核心能力",
    summary: "了解课程工具的产品定位与核心能力。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-02",
    publishedAt: Date.UTC(2026, 10, 15, 8, 10),
  },
  {
    id: "workbuddy-install",
    slug: "workbuddy-install",
    title: "02| 下载及安装指南",
    summary: "完成环境的下载、安装与首次启动。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-03",
    publishedAt: Date.UTC(2026, 10, 15, 8, 20),
  },
  {
    id: "workbuddy-layout",
    slug: "workbuddy-layout",
    title: "03| 页面布局及设置讲解",
    summary: "熟悉工作区页面布局与常用设置。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-04",
    publishedAt: Date.UTC(2026, 10, 15, 8, 30),
  },
  {
    id: "workbuddy-session",
    slug: "workbuddy-session",
    title: "04| 会话面板功能讲解",
    summary: "掌握会话面板中的常用操作与效率技巧。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-05",
    publishedAt: Date.UTC(2026, 10, 15, 8, 40),
  },
  {
    id: "workbuddy-image-model",
    slug: "workbuddy-image-model",
    title: "05| 对接第三方模型实战",
    summary: "学习如何接入第三方模型与外部工具。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-06",
    publishedAt: Date.UTC(2026, 10, 15, 8, 50),
  },
  {
    id: "workbuddy-skills",
    slug: "workbuddy-skills",
    title: "06| 专家、技能与连接器",
    summary: "了解专家、技能与连接器的组合使用。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-07",
    publishedAt: Date.UTC(2026, 10, 15, 9, 0),
  },
  {
    id: "workbuddy-wechat",
    slug: "workbuddy-wechat",
    title: "07| 自动化集成实战",
    summary: "完成常用协作渠道的自动化接入。",
    docUrl: "https://example.feishu.cn/docx/demo-doc-08",
    publishedAt: Date.UTC(2026, 10, 15, 9, 10),
  },
];
