# 本机用户记忆服务

## 5187 演示工作台

启动和配置见 [智能演示工作台](user-demo.md)。旧个人会话入口已停用，以下个人后台能力仅供开发参考。请保留旧 personal.sqlite 与对应的 .env.user-key。

## 企业工作台挂接个人面板（另一种运行方式）

在原有可信工作台配置中加入 user_memory。下面是无企业数据、禁止模型外发的最小示例，root 改为本机可写的独立绝对路径。请将实际配置放在前端目录和版本库之外。

```json
{
  "root": "/absolute/path/to/private-data",
  "auth": {
    "principal_id": "local-operator",
    "actor_type": "human",
    "authorized_company_ids": [],
    "capabilities": ["read", "write"]
  },
  "allow_model_outbound": false,
  "managed_companies": [],
  "user_memory": {
    "basic_info": {
      "department": "上市公司管理部",
      "position": "上市公司信披监管",
      "education": "金融硕士"
    },
    "allow_preference_model": false
  }
}
```

通过本机密钥管理工具配置 USER_MEMORY_KEY_HEX，值为 32 字节随机数的 64 位十六进制表示。首次生成后应安全保存并在重启后使用相同的值。密钥参与用户分区和加密，改变密钥会使原记录无法读取。不得写进前端变量、仓库或聊天。设置 COMPANY_AGENT_HOST_CONFIG 为配置文件绝对路径后，在项目根目录运行以下命令。

```sh
VITE_USER_MEMORY=1 pnpm workbench:dev
```

本机前端默认使用 127.0.0.1:5173，API 默认 4318。打开「我的记忆」可直接新增、调整进度、编辑或移除。选择「填入上次提问」或输入一段话，点击「分析偏好」，逐项接受或忽略。分析操作与正常企业问答独立。没有企业档案或模型时仍能使用个人记录。授权企业和问答模型需沿用原项目配置。

## 处理边界

- GET /api/me/memory 返回当前主体的摘要、有效记录、待确认建议和最近 50 条操作元数据。POST 使用 revision 与 operation，操作包括 suggest、accept、dismiss、add、edit、progress、remove。过期版本返回 409，刷新后重试。身份由本机宿主配置决定，请求体不得指定用户。系统身份不可访问，写操作须有读写权限。
- 数据单独保存在 root/personal.sqlite。状态与历史快照使用 AES-256-GCM，个人操作日志仅包含主体派生标识、版本、操作和时间。删除为失效，历史快照仍存在。快照包含个人内容，记录增长时需要容量规划。当前不是独立账号登录服务，拥有宿主主密钥和配置权限的人员仍可能读取内容。
- 只有 allow_model_outbound、user_memory.allow_preference_model 同时开启且宿主存在 DEEPSEEK_API_KEY 时，「分析偏好」才向原项目 DeepSeek 适配器发送输入框文字。模型候选须符合结构和词表，且能逐字回溯到输入。输出无效、错误或 8 秒未返回时采用规则。超时只结束等待，不保证已发出的请求被撤销。无模型时使用规则。尚未验证在线模型质量。
- 仅对当前时点的部分宽泛问题，在企业检索和权限校验之后、引用编号之前调整已有命中顺序。明确列举、历史查询和无记忆时的资料回溯保留原逻辑。个人笔记不拼入企业模型提示词。偏好格式对模型文风的控制、后台自动提取、跨设备会话同步及历史版本恢复尚未接入。
- 复测命令为 `TMPDIR=/private/tmp pnpm test tests/user`。测试使用临时数据库与本机 HTTP 服务，模型边界用测试替身验证。
