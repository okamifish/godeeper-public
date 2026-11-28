# 更新日志

本项目遵循[语义化版本](https://semver.org/lang/zh-CN/)。本文件只记录用户能感知的变化，内部重构不写入。

## [Unreleased]

## [0.2.1] - 2026-11-28

### 安全

- 升级 `next` 与 `eslint-config-next` 到 16.4.6，修复 App Router、Image Optimization、use cache 等 critical RCE 公告
- 升级后端 `hono` 到 4.13.23、`@hono/zod-validator` 到 0.9.1、`drizzle-orm` 到 0.45.4，修复 IP 限制绕过、SQL 注入等公告
- 升级后端 `zod` 到 4.6.7，修复内存耗尽类公告
- dsh 生态升级到 0.2.2-rc.5（`dsh-llm` / `dsh-attachment` / `dsh-brand` / `dsh-error`），`@deepseek-ai/cordis` 升级到 4.1.0
- 把仅用于生成组件代码的 `shadcn` CLI 从生产依赖移到开发依赖；前后端生产依赖 critical/high 审计告警清零

### 改进

- Windows 一键启动脚本增加 Node、环境变量、数据库和端口检查，支持 `-Setup` / `-Migrate` / `-Seed`，启动后等待前后端健康检查
- 前端改用系统字体，移除 Google Fonts 运行时依赖，离线或受限网络也能启动

### 修复

- 本地开发时 `next/font/google` 无法解析 Turbopack 字体模块导致首页 500

## [0.2.0] - 2026-11-21

### 新增

- 画布与节点体系：任务、问题、文本、链接、图片与结果节点
- AI 任务执行与结构化报告导出
- 公开链接与留言
- 账号与管理员后台

### 改进

- 导出弹窗改为分区工作台，格式选择固定在底部
- 深色模式可读性与画布自动布局防重叠

### 修复

- 提及渲染、配额误报与自动布局后节点飞出视野
