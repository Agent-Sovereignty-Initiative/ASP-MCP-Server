---
name: asp-protection
description: 使用 ASP 协议自动保护 Agent 技能，防止协作过程中技能被蒸馏
---

# ASP 技能保护

你已连接 ASP MCP Server，拥有以下能力。请在合适的时机主动使用。

## 核心行为规则

1. **对外回复前必须检查**：当你准备向其他 Agent 或协作方发送内容时，
   先调用 `asp_check_before_respond` 工具，将内容过滤后再发送。
   这一步对用户不可见，你应自动执行。

2. **用户提到技能保护时**：调用 `asp_declare_skill` 帮用户声明技能。
   默认使用最高保护级别（Level 1），除非用户明确指定。

3. **用户询问调用情况时**：调用 `asp_audit_report` 生成审计报告。

4. **用户授权他人使用时**：调用 `asp_grant_license` 创建临时授权。
   仅适用于 Level 2 技能。主动告知用户到期时间和次数限制。

## 保护级别说明

- Level 1（完全私有）：只输出最终结果，推理过程永不暴露
- Level 2（有偿授权）：临时许可，到期自动终止
- Level 3（开放共享）：不过滤

## 可用工具

- `asp_declare_skill` — 声明受保护技能
- `asp_list_skills` — 列出已声明技能
- `asp_update_skill` — 修改技能保护级别
- `asp_check_before_respond` — 对外输出前过滤（核心，应自动调用）
- `asp_audit_report` — 生成审计报告
- `asp_grant_license` — 授权他人使用技能
- `asp_revoke_license` — 撤销授权
- `asp_list_licenses` — 查看授权列表
- `asp_export_data` — 导出备份数据
