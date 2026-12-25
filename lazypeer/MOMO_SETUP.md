# Momo World · MVP 部署说明

## 产品范围

Momo World 是 LazyPeer 内的幼儿英语口语体验入口，首版包含「水果市场」与「动物乐园」两个可体验场景，可在入口页选择。面向 4–6 岁儿童，建议家长陪同，单次体验约 5 分钟。

当前版本包含：
- 虚拟水果市场场景与 AI 小狐狸 Momo。
- 语音优先互动：按住麦克风说话，松开后提交识别；也可点短句卡片听示范。
- 水果市场四段任务：打招呼、选择水果、询问价格、说谢谢。
- 动物乐园四段任务：打招呼、发现动物、描述动物、向动物告别。
- ASR 识别提示词和 AI 对话上下文随所选场景切换。
- 大模型生成简单英语回应、鼓励语和中文提示。
- 结束页统计本次开口次数、星星和练习词汇。
- 不要求注册；不保存孩子录音或个人档案。

## 路由

- LazyPeer 首页导航中的 Momo World 按钮会在新浏览器标签页打开页面。
- 页面：`/momo`
- AI 对话：`POST /api/momo/chat`
- 英语语音识别：`POST /api/momo/transcribe`
- 语音合成：`POST /api/momo/speak`

## 服务复用

- ASR：复用 LazyPeer 现有的 `SILICONFLOW_TRANSCRIPTION_API_KEY` 与指定 Xing Audio 转写接口。Momo 请求设置英语识别语言提示与水果市场词汇提示，不另建识别供应商。
- LLM：复用现有 SiliconFlow 服务端密钥。默认优先使用 `MOMO_LLM_MODEL`，其次使用 `SILICONFLOW_CHAT_MODEL`、`SILICONFLOW_SUMMARY_MODEL`，最后使用 `Qwen/Qwen2.5-7B-Instruct`。只在服务端调用，不将密钥发送给浏览器。
- TTS：若已接入专用 TTS，在服务器设置以下环境变量；未设置时页面使用浏览器内置英文语音作为演示降级。

## 环境变量

在服务器的 `/etc/lazypeer.env` 中追加（按实际服务商配置，不要把密钥提交到 Git）：

```bash
# 可选：单独指定幼儿英语对话模型；不填则复用现有 SiliconFlow 模型配置
MOMO_LLM_MODEL=Qwen/Qwen2.5-7B-Instruct
# 可选：完整的 OpenAI-compatible TTS speech endpoint
MOMO_TTS_URL=
MOMO_TTS_API_KEY=
MOMO_TTS_MODEL=
MOMO_TTS_VOICE=
MOMO_TTS_FORMAT=mp3
MOMO_TTS_SPEED=0.9
```

`MOMO_TTS_URL` 必须填写服务商的完整语音合成接口地址；模型名、音色名和格式必须与现有 Xing-Audio4.0-TTS OpenAI-style 适配器的接口文档一致；仓库中目前没有该适配器的 endpoint 和具体 voice/model ID，因此不要猜测填写。TTS 密钥优先使用 `MOMO_TTS_API_KEY`，未填写时复用现有 `SILICONFLOW_API_KEY` 或 `SILICONFLOW_TRANSCRIPTION_API_KEY`。

## 部署步骤

1. 按 LazyPeer 原有发布流程，将 `lazypeer/` 代码更新到服务器。
2. 确认 `/etc/lazypeer.env` 中已有 `SILICONFLOW_TRANSCRIPTION_API_KEY`；LLM 对话复用现有 SiliconFlow 密钥。
3. 如需使用专用 TTS，配置上述 `MOMO_TTS_*` 环境变量；否则会自动回退到浏览器英文朗读。
4. 执行 `npm test`，确认现有测试与 `test/momo.mjs` 全部通过。
5. 执行 `sudo systemctl restart lazypeer`，检查 `https://<站点>/momo` 与 `/health`。
6. 用手机和电脑分别测试麦克风权限、英语识别、AI 回复、朗读与结束报告。

## 小范围试测建议

先邀请 10–20 个家庭，每个孩子完成一次 5 分钟水果市场任务。观察：
- 孩子是否能独立理解下一步要做什么；
- 是否愿意主动按住麦克风开口，而不是只点短句卡；
- ASR 对儿童英语发音的识别成功率；
- Momo 的回复是否足够短、自然、鼓励性强；
- 5 分钟后孩子是否愿意再玩一次。

本 MVP 不做账号、付费、长期成长档案、复杂课程系统或开放式虚拟世界编辑，先验证孩子是否愿意持续开口。
