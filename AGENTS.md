<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 原型文案规则

- 原型和开发阶段页面保持简洁，不写解释性、说明性文字。
- 不出现“仅限白名单手机号”“使用已授权的手机号验证身份”这类提示。
- 表单只保留标签、占位符、校验状态和操作按钮；说明性内容放在内部文档，不放在界面。
- 空状态、加载态、错误态只保留必要信息和操作。
