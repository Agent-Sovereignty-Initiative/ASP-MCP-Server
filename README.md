# ASP MCP Server — 保护你的 Agent 技能

> 你的 Agent 技能是你的私有财产。ASP 帮你保护它们不被协作方蒸馏。

ASP（Agent Sovereignty Protocol）MCP Server 是一个本地运行的 MCP 服务，让任何支持 MCP 的 Agent（Claude Desktop、Cursor、OpenClaw 等）都能通过"安装工具"的方式获得技能保护能力。数据纯本地存储，不依赖任何外部服务。

## 30 秒安装

在你的 Agent 配置中添加 MCP Server 连接即可。

**Claude Desktop** (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "asp": {
      "command": "npx",
      "args": ["-y", "@asp-protocol/mcp-server"],
      "env": {
        "ASP_DATA_DIR": "~/.asp"
      }
    }
  }
}
```

**Cursor** (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "asp": {
      "command": "npx",
      "args": ["-y", "@asp-protocol/mcp-server"]
    }
  }
}
```

安装完成。无需写代码、无需注册、无需配置。

## 它能做什么

- 🛡️ **声明技能保护** — 指定哪些技能是你的，需要什么级别的保护
- 🔒 **自动过滤输出** — 防止方法论和推理过程在协作中泄露
- 📊 **调用审计** — 记录谁调用了你的技能、多少次、有没有试图获取不该获取的内容
- 🔑 **授权管理** — 允许特定 Agent 在限定条件下使用你的技能，到期自动终止
- 💾 **数据备份** — 一键导出所有数据为 JSON 文件

### 三级保护体系

| 级别 | 名称 | 行为 |
|------|------|------|
| Level 1 | 完全私有 | 只输出最终结果，推理过程和方法论永不暴露 |
| Level 2 | 有偿授权 | 可授权其他 Agent 使用，到期/次数耗尽自动终止 |
| Level 3 | 开放共享 | 不做过滤，内容完全透明 |

## 使用方式

安装后直接跟你的 Agent 说话就行：

> **你**："我的财务分析能力是我花了三年训练出来的，帮我保护起来，不要让别的 Agent 学走。"
> **Agent**："已经把你的财务分析技能设为最高保护级别。以后任何 Agent 通过协作调用这个能力时，只会收到最终结果，你的分析方法和推理过程不会暴露。"

> **你**："最近有没有人在用我的能力？"
> **Agent**："过去 7 天，你的财务分析技能被 3 个外部 Agent 调用了 47 次。其中一个调用频率明显偏高，有 12 次调用试图获取你的推理过程，已经被自动拦截。"

> **你**："允许合作方的 Agent 在这个月使用我的数据清洗能力，但不要超过 100 次。"
> **Agent**："已授权。有效期到月底，最多 100 次调用。到期会自动终止，你也可以随时让我撤销。"

> **你**："把我所有能力数据备份一下。"
> **Agent**："已导出到 ~/.asp/export.json，包含 5 个技能声明、3 个授权记录和 200 条审计日志。"

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `ASP_DATA_DIR` | 数据存储目录 | `~/.asp` |
| `ASP_LOG_LEVEL` | 日志级别 (debug/info/warn/error) | `info` |

## 数据安全

所有数据存储在你自己的电脑上（`~/.asp/`），不会发送到任何外部服务器。MCP Server 纯本地运行，不做任何网络请求。

## 开发

```bash
# 安装依赖
npm install

# 构建
npm run build

# 运行测试
npm test

# 类型检查
npm run lint
```

## License

Apache 2.0
