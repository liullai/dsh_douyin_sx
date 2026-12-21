window.__ModuleLoader__.load({
  id: '@local/douyin-dm-auto-reply',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'douyinDm'
    const API = '/api/douyin-dm'
    const KNOWLEDGE_DRAFT_KEY = 'dsh.douyinDm.knowledgeDraft'

    const ZH = {
      nav: '抖音私信',
      title: '抖音私信',
      subtitle: '让知识库替你回复，用你的人设说话。',
      autoReply: '自动回复',
      loading: '正在读取配置…',
      renderError: '面板加载失败，请刷新页面后重试。',
      retry: '重试',
      'status.connected': '已连接抖音',
      'status.notConnected': '未连接抖音',
      'status.running': '自动回复中',
      'status.starting': '正在准备…',
      'status.checking': '正在检查…',
      'status.connecting': '正在打开浏览器…',
      'status.error': '需要处理',
      'status.needsModel': '需先配置默认模型',
      'status.modelUnavailable': '默认模型不可用',
      'connect.login': '连接抖音',
      'connect.open': '打开抖音',
      'connect.working': '正在打开…',
      'check.now': '立即检查',
      'check.running': '检查中…',
      'step.connect': '连接抖音',
      'step.connectDesc': '用本机 Chrome 或 Edge 登录',
      'step.linkedAs': '已连接账号：',
      'step.kb': '填写企业资料',
      'step.kbDesc': '把企业介绍、产品、规则都贴进来',
      'step.kbUnit': '字',
      'step.on': '开启自动回复',
      'step.onDesc': '只看有未读的会话并回复',
      'step.modelRequired': '请先在 DSH 中配置默认模型',
      'steps.label': '开始使用步骤',
      'banner.connecting': '正在打开浏览器，并在抖音页面尝试弹出登录窗口…',
      'banner.loginWait': '浏览器已打开。请在抖音窗口里扫码或输入验证码登录，成功后这里会自动更新。',
      'banner.notConnected': '首次使用请点「连接抖音」。登录二维码和验证码都在独立打开的浏览器窗口里完成，登录状态只保存在本机。',
      'banner.kbRequired': '把企业资料填进知识库，就可以开启自动回复了。',
      'banner.aiRequired': '抖音连接和企业资料已就绪，但还没有可用的默认模型。请先在 DSH 中配置默认模型，再开启自动回复。',
      'banner.aiLostWhileOn': '当前没有可用的默认模型，新私信会发送兜底回复。请检查 DSH 的模型配置。',
      'banner.baseline': '自动回复已开启，正在检查未读私信…',
      'banner.autoOn': '一切就绪。检测到未读私信时，会打开对应聊天并依据企业资料自动回复，AI 按人设措辞；可先用回复预览确认。浏览器窗口可最小化，但请保持打开。',
      'banner.readyOff': '配置已就绪。打开右上角的「自动回复」开关，就会只检查有未读消息的会话并回复。',
      'kb.title': '知识库 · 企业资料',
      'kb.subtitle': '像一个文本笔记本：把企业介绍、产品、价格、发货和售后规则等所有资料都贴在这里。AI 回复时会以整份资料为依据，不用拆成问答。',
      'kb.editorLabel': '企业资料内容',
      'kb.placeholder': '把企业资料都贴在这里，例如：\n\n【公司介绍】\n我们是谁、主营什么……\n\n【产品与价格】\n产品名称、规格、价格、优惠……\n\n【发货与售后】\n发货时间、配送范围、退换货规则……\n\n【其他】\n营业时间、联系方式、常见问答……',
      'kb.charUnit': '字',
      'kb.charLimitNote': '纯文本，最多 30000 字；修改会暂存在本机。',
      'kb.discard': '放弃修改',
      'kb.savedInline': '企业资料已保存。',
      'kb.unsaved': '企业资料有未保存的修改',
      'kb.save': '保存资料',
      'settings.title': '人设与回复设置',
      'settings.desc': 'AI 只决定怎么说，回复以知识库为依据。',
      'settings.personaLabel': 'AI 人设',
      'settings.personaDesc': '只用于设定说话语气和风格，不能替代知识库里的标准回答。',
      'settings.personaPlaceholder': '例如：你是一位亲切、耐心的助理，回答简短自然，偶尔用“～”，不做夸张承诺。',
      'settings.fallbackLabel': '未命中知识库时回复',
      'settings.fallbackDesc': '知识库里没有答案时发送这句话，避免答非所问。',
      'settings.fallbackPlaceholder': '例如：这个问题我暂时不太确定，换个问题问我吧～',
      'settings.collectLabel': '收集用户联系方式',
      'settings.collectDesc': 'AI 判断用户是否留下联系方式，并记录到下方「留联系方式」区域。关闭并保存后不再新增，已有记录保留。',
      'settings.save': '保存设置',
      'settings.unsaved': '有未保存的修改',
      'settings.advancedOpen': '更多设置',
      'settings.advancedClose': '收起更多设置',
      'settings.allowlistLabel': '只回复这些用户（选填）',
      'settings.allowlistPlaceholder': '用逗号分隔昵称；留空表示回复所有未读会话',
      'settings.allowlistDesc': '留空最简单：所有带未读标记的会话都会被处理。',
      'settings.intervalLabel': '检查未读私信的间隔',
      'settings.intervalUnit': '秒',
      'settings.intervalDesc': '默认 15 秒。太频繁可能被平台限制，建议不低于 10 秒。',
      'settings.safetyNote': '回复以整份企业资料为事实依据，由 AI 按人设措辞；AI 仍可能改写或出错，请先用回复预览确认。AI 不可用、输出异常或资料里没有答案时，会发送“未命中知识库时回复”（若已设置），不会用常识补答。每次只检查消息列表里最近的 12 个会话。',
      'settings.aiReady': 'AI 润色已就绪',
      'settings.aiUnavailable': 'AI 暂不可用：请先在 DSH 中配置默认模型，再开启自动回复',
      'recent.title': '最近回复',
      'recent.desc': '只在本机显示最近 8 条记录。',
      'recent.empty': '还没有回复记录。回复未读私信后会显示在这里。',
      'recent.incomingLabel': '对方',
      'recent.replyLabel': '回复',
      'recent.basedOn': '回复依据：',
      'recent.status.sent': '已发送',
      'recent.status.failed': '发送未确认',
      'recent.status.skipped': '已跳过',
      'leads.title': '留联系方式',
      'leads.desc': '展示 AI 从用户回复中识别出的全部联系方式，只保存在本机；可在表格内滚动查看。',
      'leads.empty': '还没有用户留下联系方式。',
      'leads.nickname': '昵称',
      'leads.contact': '联系方式',
      'leads.time': '时间',
      'mode.ai': 'AI 润色',
      'mode.fallback': '未命中兜底',
      'wechat.title': '微信通知',
      'wechat.desc': '通过微信 ClawBot 把新留资推送到绑定的个人微信；授权凭据只保存在本机。',
      'wechat.autoNotify': '新留资自动通知',
      'wechat.autoNotifyDesc': '有新联系方式时自动发送微信通知；关闭后留资仍保存在「留联系方式」表格。',
      'wechat.connect': '连接微信',
      'wechat.reconnect': '重新绑定',
      'wechat.test': '发送测试通知',
      'wechat.testing': '发送中…',
      'wechat.connecting': '生成二维码…',
      'wechat.qrTitle': '扫码绑定微信',
      'wechat.qrDesc': '用要接收通知的那个微信扫描下方二维码。若微信里没有 ClawBot 插件，请先在「我 → 设置 → 插件」中启用；二维码过期后请点「重新绑定」。',
      'wechat.qrScanned': '已扫码，请在手机上确认。',
      'wechat.verifyTitle': '请输入手机微信上显示的数字',
      'wechat.verifyPlaceholder': '数字验证码',
      'wechat.verifySubmit': '提交数字',
      'wechat.verifySubmitting': '提交中…',
      'wechat.waitingInbound': '绑定成功。请在微信里打开刚出现的 ClawBot 机器人聊天，给它发送任意一句话（例如「你好」），以激活通知会话。',
      'wechat.connectedDesc': '已绑定微信通知。新留资会自动发送到这个微信的 ClawBot 对话。',
      'wechat.disconnectedDesc': '扫码绑定一个微信后，新留资会自动推送；首次绑定后需要先在微信里给 ClawBot 机器人发一句话。',
      'wechat.reactivationHint': '微信通知会话已过期。请在微信的 ClawBot 对话里给机器人发送任意一句话，发送后这里会自动恢复。',
      'wechat.lastSent': '最近推送成功',
      'wechat.lastFailed': '最近推送失败',
      'wechat.lastTest': '测试通知',
      'wechat.lastLead': '新留资通知',
      'wechat.pendingPrefix': '待重发的通知：',
      'wechat.state.disconnected': '未连接',
      'wechat.state.waiting_scan': '等待扫码',
      'wechat.state.scanned': '已扫码，待确认',
      'wechat.state.need_verifycode': '需要输入数字',
      'wechat.state.waiting_inbound': '等待微信消息激活',
      'wechat.state.connected': '已连接',
      'wechat.state.error': '连接失败',
      'preview.title': '回复预览',
      'preview.desc': '输入一条假想的私信，看看会怎么回复。这里只预览，不会发送到抖音。预览使用已保存的企业资料和人设；AI 可能改写措辞，请确认后使用。',
      'preview.placeholder': '例如：你们周末上班吗？',
      'preview.button': '生成预览',
      'preview.loading': '生成中…',
      'preview.none': '没有命中知识库，将发送兜底回复',
      'preview.noReply': '没有命中知识库，也没有设置兜底回复，因此不会发送。',
      'preview.evidenceLabel': '依据（原文摘录）',
      'preview.contactLabel': '识别到联系方式',
      'preview.unsaved': '请先保存企业资料和人设设置，再生成预览。',
      'note.KB_EMPTY': '知识库为空。',
      'note.AI_DECLINED': 'AI 判断企业资料没有直接答案，已使用兜底回复。',
      'note.AI_INVALID_FALLBACK': 'AI 输出不符合约定，或依据不是企业资料原文，已使用兜底回复。',
      'note.AI_FAILED_FALLBACK': 'AI 调用失败，已使用兜底回复。',
      'note.AI_UNAVAILABLE_FALLBACK': '没有可用的默认模型，已使用兜底回复。',
      'note.NO_FALLBACK': '没有命中知识库，且没有设置兜底回复，因此未发送。',
      'note.NON_TEXT': '目前只自动回复文字私信。',
      'note.REPLY_GENERATION_FAILED': '生成回复失败，已跳过。',
      'note.SEND_UNCONFIRMED': '没有读到发送回执，已停止自动重试。',
      'note.SEND_FAILED': '发送失败，已停止自动重试。',
      'notice.kbSaved': '企业资料已保存。',
      'notice.draftRestored': '已恢复上次未保存的企业资料草稿。',
      'notice.settingsSaved': '设置已保存。',
      'notice.autoOn': '自动回复已开启，正在检查未读私信。',
      'notice.autoOff': '自动回复已暂停。',
      'notice.checkDone': '检查完成。',
      'notice.checkBusy': '上一轮检查还在进行，请稍后再试。',
      'notice.wechatQrReady': '微信绑定二维码已生成，请用要接收通知的微信扫码。',
      'notice.wechatCodeSent': '已提交数字，请继续在手机上确认。',
      'notice.wechatTestSent': '测试通知已发送到微信。',
      'notice.wechatTestFailed': '测试通知发送失败，请查看微信通知区域的状态。',
      'notice.wechatNotifyOn': '新留资微信通知已开启。',
      'notice.wechatNotifyOff': '新留资微信通知已关闭。',
      'error.KB_REQUIRED': '请先填写企业资料。',
      'error.NOT_CONNECTED': '请先连接抖音。',
      'error.AI_REQUIRED': '请先在 DSH 中配置可用的默认模型，再开启自动回复。',
      'error.KB_REQUIRED_WHILE_ENABLED': '请先关闭自动回复，再清空企业资料。',
      'error.BROWSER_NOT_FOUND': '没有找到 Chrome 或 Edge，请先安装浏览器。',
      'error.BROWSER_DEPENDENCY_MISSING': '浏览器组件未安装完整，请重新安装插件。',
      'error.BROWSER_LAUNCH_FAILED': '无法启动浏览器，请关闭占用插件登录目录的窗口后重试。',
      'error.MESSAGES_ENTRY_NOT_FOUND': '抖音页面上没有找到「消息」入口，请确认已登录且页面正常。',
      'error.MESSAGES_UI_NOT_READY': '消息面板没有加载出来，请稍后重试。',
      'error.CONVERSATION_NOT_FOUND': '目标会话不在当前可见列表里，下次检查会再试。',
      'error.CONVERSATION_SWITCH_UNCONFIRMED': '没能确认已切换到目标会话，为避免发错人已跳过。',
      'error.NO_EDITOR': '没有找到消息输入框，因此没有发送。',
      'error.SEND_UNCONFIRMED': '没有读到已发送的回执，为避免重复发送不会自动重试。',
      'error.LOGIN_NAVIGATION_FAILED': '打开抖音登录页失败，请检查网络后重试。',
      'error.NOT_LOGGED_IN': '抖音登录已失效，请点「连接抖音」重新扫码。',
      'error.BASELINE_INCOMPLETE': '有部分会话还没读取完，会继续自动重试。',
      'error.UNEXPECTED': '出现未预期的问题，请点「立即检查」重试。',
      'error.INVALID_INPUT': '填写内容不符合要求，请检查后再试。',
      'error.REQUEST_FAILED': '操作失败，请稍后重试。',
      'error.PAYLOAD_TOO_LARGE': '提交内容过大。',
      'error.KB_FIELDS_REQUIRED': '用户问题和标准回答都不能为空。',
      'error.FIELD_TOO_LONG': '填写内容太长了，请精简后再试。',
      'error.INVALID_INTERVAL': '检查间隔需要是 10 到 300 之间的整数秒。',
      'error.KB_LIMIT': '知识库最多保存 100 条。',
      'error.KB_NOT_FOUND': '这条知识已不存在，请刷新后再试。',
      'error.INVALID_REPLY': '生成的回复为空或过长，因此没有发送。',
      'error.AI_UNAVAILABLE': 'AI 暂时不可用，已改用知识库原文。',
      'error.AI_FAILED': 'AI 请求失败，已改用知识库原文。',
      'error.DISPOSED': '插件正在卸载，请稍后重试。',
      'error.BROWSER_NOT_OPEN': '浏览器尚未打开，请先连接抖音。',
      'error.WECHAT_CONNECT_FAILED': '无法获取微信绑定二维码，请检查网络后重试。',
      'error.WECHAT_NOT_CONNECTED': '请先连接微信通知。',
      'error.WECHAT_NEED_ACTIVATION': '请先在微信里给 ClawBot 机器人发送任意一句话，激活通知会话。',
      'error.WECHAT_INVALID_CODE': '请输入手机微信上显示的数字。',
      'error.WECHAT_NOT_WAITING_CODE': '当前不需要输入验证数字。',
    }

    const EN = {
      nav: 'Douyin DMs',
      title: 'Douyin DMs',
      subtitle: 'Let your knowledge base answer, in your own persona.',
      autoReply: 'Auto-reply',
      loading: 'Loading settings…',
      renderError: 'The panel failed to load. Refresh the page and try again.',
      retry: 'Retry',
      'status.connected': 'Douyin connected',
      'status.notConnected': 'Douyin not connected',
      'status.running': 'Auto-reply is on',
      'status.starting': 'Preparing…',
      'status.checking': 'Checking…',
      'status.connecting': 'Opening browser…',
      'status.error': 'Needs attention',
      'status.needsModel': 'Default model needed',
      'status.modelUnavailable': 'Default model unavailable',
      'connect.login': 'Connect Douyin',
      'connect.open': 'Open Douyin',
      'connect.working': 'Opening…',
      'check.now': 'Check now',
      'check.running': 'Checking…',
      'step.connect': 'Connect Douyin',
      'step.connectDesc': 'Sign in with local Chrome or Edge',
      'step.linkedAs': 'Connected as:',
      'step.kb': 'Add company knowledge',
      'step.kbDesc': 'Paste your company, product and policy details',
      'step.kbUnit': 'characters',
      'step.on': 'Turn on auto-reply',
      'step.onDesc': 'Open only unread chats and reply',
      'step.modelRequired': 'Configure a DSH default model first',
      'steps.label': 'Getting started steps',
      'banner.connecting': 'Opening the browser and trying to bring up the Douyin login dialog…',
      'banner.loginWait': 'The browser is open. Scan the QR code or enter the verification code in the Douyin window; this page updates automatically after sign-in.',
      'banner.notConnected': 'Click Connect Douyin first. Scan the code in the separate browser window; the login stays on this machine.',
      'banner.kbRequired': 'Fill in your company knowledge to make auto-reply available.',
      'banner.aiRequired': 'Douyin and company knowledge are ready, but no default model is available. Configure a default model in DSH before enabling auto-reply.',
      'banner.aiLostWhileOn': 'No default model is currently available, so new DMs will receive the fallback reply. Check the model configuration in DSH.',
      'banner.baseline': 'Auto-reply is on. Checking for unread DMs…',
      'banner.autoOn': 'Everything is ready. When an unread DM is detected, its chat opens and is answered from your company knowledge, with the AI applying your persona; use Reply preview to check the wording first. You can minimize the browser window, but keep it open.',
      'banner.readyOff': 'Setup is ready. Turn on Auto-reply at the top right to check only conversations with unread messages and reply to them.',
      'kb.title': 'Knowledge base · Company info',
      'kb.subtitle': 'Think of a text notebook: paste your company introduction, products, prices, shipping and after-sales rules here. The AI uses the whole document as its factual basis for replies, with no Q&A splitting required.',
      'kb.editorLabel': 'Company knowledge',
      'kb.placeholder': 'Paste all company information here, for example:\n\n[About us]\nWho you are and what you offer…\n\n[Products and prices]\nNames, specifications, prices and offers…\n\n[Shipping and after-sales]\nDispatch times, delivery areas and return rules…\n\n[Other]\nBusiness hours, contact details and common questions…',
      'kb.charUnit': 'characters',
      'kb.charLimitNote': 'Plain text, up to 30,000 characters; unsaved edits are kept on this device.',
      'kb.discard': 'Discard changes',
      'kb.savedInline': 'Company knowledge saved.',
      'kb.unsaved': 'Unsaved company knowledge',
      'kb.save': 'Save knowledge',
      'settings.title': 'Persona and reply settings',
      'settings.desc': 'The AI decides how to say it; replies are based on your knowledge base.',
      'settings.personaLabel': 'AI persona',
      'settings.personaDesc': 'Sets tone and style only; it does not replace the approved answer in your knowledge base.',
      'settings.personaPlaceholder': 'For example: You are a warm, patient assistant. Keep replies short and natural; do not make bold promises.',
      'settings.fallbackLabel': 'Reply when the knowledge base has no answer',
      'settings.fallbackDesc': 'Send this when no knowledge entry fits, instead of guessing.',
      'settings.fallbackPlaceholder': 'For example: I’m not sure about that yet. Try asking something else.',
      'settings.collectLabel': 'Collect customer contact details',
      'settings.collectDesc': 'The AI checks whether a customer left contact details and lists them under “Contact details” below. When off and saved, no new entries are added; existing ones are kept.',
      'settings.save': 'Save settings',
      'settings.unsaved': 'Unsaved changes',
      'settings.advancedOpen': 'More settings',
      'settings.advancedClose': 'Hide more settings',
      'settings.allowlistLabel': 'Only reply to these users (optional)',
      'settings.allowlistPlaceholder': 'Comma-separated nicknames; leave empty for all unread conversations',
      'settings.allowlistDesc': 'Leaving this empty is simplest: every conversation with an unread badge is handled.',
      'settings.intervalLabel': 'Check for unread DMs every',
      'settings.intervalUnit': 'seconds',
      'settings.intervalDesc': 'Default is 15 seconds. Very frequent checks may trigger platform limits; 10 seconds or more is recommended.',
      'settings.safetyNote': 'Replies use the whole company knowledge document as their factual basis, worded by the AI in your persona. The AI may still reword or make mistakes, so check Reply preview first. If the AI is unavailable, returns an invalid answer, or the knowledge has no answer, the “Reply when the knowledge base has no answer” text is sent when configured; the AI does not fill gaps from general knowledge. Each check looks at up to the 12 most recent conversations in the message list.',
      'settings.aiReady': 'AI wording is ready',
      'settings.aiUnavailable': 'AI unavailable: configure a default model in DSH before enabling auto-reply',
      'recent.title': 'Recent replies',
      'recent.desc': 'Shows the latest 8 entries stored on this device.',
      'recent.empty': 'No replies yet. Replies to unread DMs will appear here.',
      'recent.incomingLabel': 'Customer',
      'recent.replyLabel': 'Reply',
      'recent.basedOn': 'Evidence:',
      'recent.status.sent': 'Sent',
      'recent.status.failed': 'Send unconfirmed',
      'recent.status.skipped': 'Skipped',
      'leads.title': 'Contact details',
      'leads.desc': 'All contact details the AI detected in customer replies; stored only on this device. Scroll inside the table to view them.',
      'leads.empty': 'No customer contact details yet.',
      'leads.nickname': 'Nickname',
      'leads.contact': 'Contact details',
      'leads.time': 'Time',
      'mode.ai': 'AI wording',
      'mode.fallback': 'Fallback',
      'wechat.title': 'WeChat notifications',
      'wechat.desc': 'Send new contact details to a bound personal WeChat through the official ClawBot channel. Authorization stays on this device.',
      'wechat.autoNotify': 'Notify on new contact details',
      'wechat.autoNotifyDesc': 'Send a WeChat notification when a new contact detail is collected. Turning this off keeps the local lead table.',
      'wechat.connect': 'Connect WeChat',
      'wechat.reconnect': 'Bind again',
      'wechat.test': 'Send test notification',
      'wechat.testing': 'Sending…',
      'wechat.connecting': 'Creating QR code…',
      'wechat.qrTitle': 'Scan to bind WeChat',
      'wechat.qrDesc': 'Scan this QR code with the WeChat account that should receive notifications. If ClawBot is not enabled, open Me → Settings → Plugins in WeChat first. If the code expires, click Bind again.',
      'wechat.qrScanned': 'Scanned. Confirm on your phone.',
      'wechat.verifyTitle': 'Enter the number shown in WeChat',
      'wechat.verifyPlaceholder': 'Numeric code',
      'wechat.verifySubmit': 'Submit number',
      'wechat.verifySubmitting': 'Submitting…',
      'wechat.waitingInbound': 'Binding succeeded. Open the new ClawBot chat in WeChat and send it any message (for example “你好”) to activate the notification session.',
      'wechat.connectedDesc': 'WeChat notifications are bound. New contact details are sent to this WeChat ClawBot chat automatically.',
      'wechat.disconnectedDesc': 'Scan to bind a WeChat account and new contacts will be pushed automatically. After the first binding, send any message to the ClawBot bot in WeChat once.',
      'wechat.reactivationHint': 'The WeChat notification session has expired. Send any message to the ClawBot bot in WeChat; this panel will reconnect automatically.',
      'wechat.lastSent': 'Last push: sent',
      'wechat.lastFailed': 'Last push: failed',
      'wechat.lastTest': 'test notification',
      'wechat.lastLead': 'new contact notification',
      'wechat.pendingPrefix': 'Queued notifications: ',
      'wechat.state.disconnected': 'Not connected',
      'wechat.state.waiting_scan': 'Waiting for scan',
      'wechat.state.scanned': 'Scanned, awaiting confirmation',
      'wechat.state.need_verifycode': 'Needs a number',
      'wechat.state.waiting_inbound': 'Waiting for a WeChat message',
      'wechat.state.connected': 'Connected',
      'wechat.state.error': 'Connection failed',
      'preview.title': 'Reply preview',
      'preview.desc': 'Type a pretend DM to see the reply. This only previews; nothing is sent to Douyin. It uses the saved company knowledge and persona. The AI may reword the answer, so review the preview before enabling.',
      'preview.placeholder': 'For example: Are you open this weekend?',
      'preview.button': 'Generate preview',
      'preview.loading': 'Generating…',
      'preview.none': 'No knowledge matched; the fallback reply will be sent',
      'preview.noReply': 'No knowledge matched and no fallback is set, so nothing would be sent.',
      'preview.evidenceLabel': 'Evidence (verbatim excerpt)',
      'preview.contactLabel': 'Recognized contact details',
      'preview.unsaved': 'Save company knowledge and settings before generating a preview.',
      'note.KB_EMPTY': 'The knowledge base is empty.',
      'note.AI_DECLINED': 'The AI found no direct answer in the company knowledge; the fallback was used.',
      'note.AI_INVALID_FALLBACK': 'The AI response broke the required format or its evidence was not verbatim company knowledge; the fallback was used.',
      'note.AI_FAILED_FALLBACK': 'The AI request failed; the fallback was used.',
      'note.AI_UNAVAILABLE_FALLBACK': 'No default model is available; the fallback was used.',
      'note.NO_FALLBACK': 'No knowledge matched and no fallback is set, so nothing was sent.',
      'note.NON_TEXT': 'Only text DMs are answered automatically.',
      'note.REPLY_GENERATION_FAILED': 'Reply generation failed; skipped.',
      'note.SEND_UNCONFIRMED': 'No sent receipt was found; automatic retry was stopped.',
      'note.SEND_FAILED': 'Sending failed; automatic retry was stopped.',
      'notice.kbSaved': 'Company knowledge saved.',
      'notice.draftRestored': 'Restored your unsaved company knowledge draft.',
      'notice.settingsSaved': 'Settings saved.',
      'notice.autoOn': 'Auto-reply is on. Checking for unread DMs.',
      'notice.autoOff': 'Auto-reply is paused.',
      'notice.checkDone': 'Check complete.',
      'notice.checkBusy': 'The previous check is still running. Try again shortly.',
      'notice.wechatQrReady': 'WeChat binding QR code created. Scan it with the WeChat account that should receive notifications.',
      'notice.wechatCodeSent': 'Number submitted. Continue the confirmation on your phone.',
      'notice.wechatTestSent': 'Test notification sent to WeChat.',
      'notice.wechatTestFailed': 'Test notification failed. Check the WeChat notification status here.',
      'notice.wechatNotifyOn': 'WeChat notifications for new contacts are on.',
      'notice.wechatNotifyOff': 'WeChat notifications for new contacts are off.',
      'error.KB_REQUIRED': 'Add your company knowledge first.',
      'error.NOT_CONNECTED': 'Connect Douyin first.',
      'error.AI_REQUIRED': 'Configure an available default model in DSH before turning on auto-reply.',
      'error.KB_REQUIRED_WHILE_ENABLED': 'Turn off auto-reply before clearing the company knowledge.',
      'error.BROWSER_NOT_FOUND': 'Chrome or Edge was not found. Install one and try again.',
      'error.BROWSER_DEPENDENCY_MISSING': 'The browser component is incomplete. Reinstall this plugin.',
      'error.BROWSER_LAUNCH_FAILED': 'Could not launch the browser. Close any window using the plugin profile, then retry.',
      'error.MESSAGES_ENTRY_NOT_FOUND': 'The Messages entry was not found on Douyin. Make sure the page is signed in and loaded.',
      'error.MESSAGES_UI_NOT_READY': 'The message panel did not load. Try again shortly.',
      'error.CONVERSATION_NOT_FOUND': 'The conversation is not in the visible list. The next check will try again.',
      'error.CONVERSATION_SWITCH_UNCONFIRMED': 'Could not confirm the conversation switched, so this reply was skipped to avoid messaging the wrong person.',
      'error.NO_EDITOR': 'The message box was not found, so nothing was sent.',
      'error.SEND_UNCONFIRMED': 'No sent receipt was found. It will not retry automatically, to avoid a duplicate.',
      'error.LOGIN_NAVIGATION_FAILED': 'Could not open Douyin. Check your network and try again.',
      'error.NOT_LOGGED_IN': 'Your Douyin session expired. Click Connect Douyin and scan again.',
      'error.BASELINE_INCOMPLETE': 'Some conversations are not read yet. The baseline will retry automatically.',
      'error.UNEXPECTED': 'Something unexpected happened. Click Check now to retry.',
      'error.INVALID_INPUT': 'Some entered text is not valid. Check it and try again.',
      'error.REQUEST_FAILED': 'The operation failed. Try again shortly.',
      'error.PAYLOAD_TOO_LARGE': 'The submitted content is too large.',
      'error.KB_FIELDS_REQUIRED': 'The customer question and approved answer are both required.',
      'error.FIELD_TOO_LONG': 'Some text is too long. Shorten it and try again.',
      'error.INVALID_INTERVAL': 'The check interval must be a whole number from 10 to 300 seconds.',
      'error.KB_LIMIT': 'A knowledge base can hold up to 100 entries.',
      'error.KB_NOT_FOUND': 'That knowledge entry no longer exists. Refresh and try again.',
      'error.INVALID_REPLY': 'The generated reply was empty or too long, so nothing was sent.',
      'error.AI_UNAVAILABLE': 'AI is unavailable; the approved knowledge text is used instead.',
      'error.AI_FAILED': 'The AI request failed; the approved knowledge text is used instead.',
      'error.DISPOSED': 'The plugin is unloading. Try again shortly.',
      'error.BROWSER_NOT_OPEN': 'The browser is not open. Connect Douyin first.',
      'error.WECHAT_CONNECT_FAILED': 'Could not create the WeChat binding QR code. Check your network and try again.',
      'error.WECHAT_NOT_CONNECTED': 'Connect WeChat notifications first.',
      'error.WECHAT_NEED_ACTIVATION': 'Send any message to the ClawBot bot in WeChat to activate the notification session first.',
      'error.WECHAT_INVALID_CODE': 'Enter the number shown in your WeChat.',
      'error.WECHAT_NOT_WAITING_CODE': 'No verification number is needed right now.',
    }

    const ERROR_CODES = new Set([
      'KB_REQUIRED', 'NOT_CONNECTED', 'KB_REQUIRED_WHILE_ENABLED', 'BROWSER_NOT_FOUND',
      'BROWSER_DEPENDENCY_MISSING', 'BROWSER_LAUNCH_FAILED', 'MESSAGES_ENTRY_NOT_FOUND',
      'MESSAGES_UI_NOT_READY', 'CONVERSATION_NOT_FOUND', 'CONVERSATION_SWITCH_UNCONFIRMED',
      'NO_EDITOR', 'SEND_UNCONFIRMED', 'LOGIN_NAVIGATION_FAILED', 'NOT_LOGGED_IN',
      'AI_REQUIRED', 'BASELINE_INCOMPLETE', 'UNEXPECTED', 'INVALID_INPUT', 'REQUEST_FAILED',
      'PAYLOAD_TOO_LARGE', 'KB_FIELDS_REQUIRED', 'FIELD_TOO_LONG', 'INVALID_INTERVAL',
      'KB_LIMIT', 'KB_NOT_FOUND', 'INVALID_REPLY', 'AI_UNAVAILABLE', 'AI_FAILED',
      'DISPOSED', 'BROWSER_NOT_OPEN',
      'WECHAT_CONNECT_FAILED', 'WECHAT_NOT_CONNECTED', 'WECHAT_NEED_ACTIVATION',
      'WECHAT_INVALID_CODE', 'WECHAT_NOT_WAITING_CODE',
    ])
    const MODE_KEYS = new Set(['ai', 'fallback'])
    const NOTE_CODES = new Set([
      'KB_EMPTY', 'AI_DECLINED', 'AI_INVALID_FALLBACK', 'AI_FAILED_FALLBACK',
      'AI_UNAVAILABLE_FALLBACK', 'NO_FALLBACK', 'NON_TEXT', 'REPLY_GENERATION_FAILED',
      'SEND_UNCONFIRMED', 'SEND_FAILED',
    ])

    const CSS = `
.ddm-page { display:flex; flex-direction:column; width:100%; height:100%; min-width:0; min-height:0; overflow:hidden; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-base); font-size:14px; line-height:1.55; }
.ddm-scroll { flex:1; min-height:0; overflow-y:auto; overflow-x:hidden; container-type:inline-size; scrollbar-gutter:stable; }
.ddm-content { width:100%; max-width:1120px; margin:0 auto; padding:28px clamp(20px, 4cqw, 44px) 48px; box-sizing:border-box; display:flex; flex-direction:column; gap:18px; min-height:100%; }
html[data-platform='darwin'] .ddm-content { padding-top:calc(28px + var(--dsh-frame-top-clearance, 0px)); }
.ddm-header { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; flex-wrap:wrap; }
.ddm-heading { min-width:0; max-width:640px; }
.ddm-title { margin:0; font-size:22px; line-height:30px; font-weight:600; letter-spacing:-.01em; }
.ddm-subtitle { margin:5px 0 0; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.ddm-controls { display:flex; align-items:center; justify-content:flex-end; gap:9px; flex-wrap:wrap; }
.ddm-pill { display:inline-flex; align-items:center; gap:6px; height:26px; padding:0 10px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); font-size:12px; color:var(--dsw-alias-label-secondary); white-space:nowrap; max-width:100%; }
.ddm-dot { width:6px; height:6px; border-radius:50%; background:var(--dsw-alias-state-idle-primary); flex:none; }
.ddm-pill[data-tone='good'] .ddm-dot { background:var(--dsw-alias-state-success-primary); }
.ddm-pill[data-tone='warn'] .ddm-dot { background:var(--dsw-alias-state-warn-primary); }
.ddm-pill[data-tone='bad'] .ddm-dot { background:var(--dsw-alias-state-error-primary); }
.ddm-pill[data-tone='info'] .ddm-dot { background:var(--dsw-alias-brand-primary); }
.ddm-switch-wrap { display:inline-flex; align-items:center; gap:8px; font-size:13px; font-weight:600; user-select:none; white-space:nowrap; }
.ddm-switch { position:relative; flex:none; width:40px; height:23px; padding:0; border-radius:999px; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); cursor:pointer; transition:background .15s, border-color .15s; }
.ddm-switch[data-on='true'] { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); }
.ddm-knob { position:absolute; top:3px; left:3px; width:15px; height:15px; border-radius:50%; background:var(--dsw-alias-label-secondary); transition:left .15s, background .15s; }
.ddm-switch[data-on='true'] .ddm-knob { left:20px; background:var(--dsw-alias-bg-base); }
.ddm-switch:disabled { opacity:.5; cursor:default; }
.ddm-btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; height:32px; padding:0 12px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12.5px; line-height:18px; font-weight:500; white-space:nowrap; cursor:pointer; transition:background .15s, border-color .15s, color .15s; }
.ddm-btn[data-primary='true'] { border-color:var(--dsw-alias-label-primary); background:var(--dsw-alias-label-primary); color:var(--dsw-alias-bg-base); font-weight:600; }
.ddm-btn[data-quiet='true'] { border-color:transparent; color:var(--dsw-alias-label-secondary); }
.ddm-btn[data-danger='true'] { border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent); color:var(--dsw-alias-state-error-primary); }
.ddm-btn[data-small='true'] { height:28px; padding:0 9px; font-size:12px; border-radius:7px; }
.ddm-btn[data-icon='true'] { width:28px; padding:0; }
.ddm-btn:disabled { opacity:.48; cursor:default; }
.ddm-btn:focus-visible, .ddm-switch:focus-visible, .ddm-disclosure:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
@media (hover:hover) {
  .ddm-btn:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
  .ddm-btn[data-primary='true']:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-label-primary) 86%, var(--dsw-alias-bg-base)); }
  .ddm-btn[data-danger='true']:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 13%, transparent); }
  .ddm-btn[data-quiet='true']:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
}
.ddm-callout { display:flex; align-items:flex-start; gap:10px; padding:11px 14px; border-radius:10px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.ddm-callout > svg { flex:none; margin-top:2px; }
.ddm-callout[data-tone='good'] { border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 6%, var(--dsw-alias-bg-layer-1)); }
.ddm-callout[data-tone='good'] > svg { color:var(--dsw-alias-state-success-primary); }
.ddm-callout[data-tone='warn'] { border-color:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-layer-1)); }
.ddm-callout[data-tone='warn'] > svg { color:var(--dsw-alias-state-warn-primary); }
.ddm-callout[data-tone='bad'] { border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-state-error-primary); }
.ddm-callout[data-tone='bad'] > svg { color:var(--dsw-alias-state-error-primary); }
.ddm-callout[data-tone='info'] > svg { color:var(--dsw-alias-brand-primary); }
.ddm-steps { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; }
.ddm-step { display:flex; align-items:center; gap:11px; min-width:0; padding:12px 14px; border-radius:12px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); }
.ddm-step[data-next='true'] { border-color:color-mix(in srgb, var(--dsw-alias-label-primary) 32%, var(--dsw-alias-border-l1)); background:color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-layer-1)); }
.ddm-step-index { flex:none; width:24px; height:24px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:1px solid var(--dsw-alias-border-l2); color:var(--dsw-alias-label-secondary); font-size:12px; font-weight:600; box-sizing:border-box; }
.ddm-step[data-next='true'] .ddm-step-index { border-color:var(--dsw-alias-label-primary); color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-base); }
.ddm-step[data-done='true'] .ddm-step-index { border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 38%, transparent); color:var(--dsw-alias-state-success-primary); background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); }
.ddm-step-text { display:flex; flex-direction:column; min-width:0; }
.ddm-step-title { font-size:13px; line-height:19px; font-weight:600; }
.ddm-step[data-done='true']:not([data-next='true']) .ddm-step-title { font-weight:500; }
.ddm-step-desc { font-size:12px; line-height:17px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ddm-grid { display:grid; grid-template-columns:minmax(0, 1fr) minmax(300px, 358px); gap:18px; align-items:start; }
.ddm-results { display:grid; grid-template-columns:minmax(0, 1.18fr) minmax(0, .82fr); gap:18px; align-items:start; }
.ddm-stack { display:flex; flex-direction:column; gap:18px; min-width:0; }
.ddm-card { min-width:0; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-layer-1); }
.ddm-card-pad { padding:18px 20px; }
.ddm-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px; }
.ddm-card-heading { min-width:0; }
.ddm-card-title { margin:0; font-size:15px; line-height:22px; font-weight:600; }
.ddm-card-desc { margin:4px 0 0; font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); }
.ddm-kb-item { padding:14px 0; border-top:1px solid var(--dsw-alias-border-l1); }
.ddm-kb-item:first-child { border-top:0; padding-top:2px; }
.ddm-kb-top { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.ddm-kb-q { min-width:0; font-size:14px; line-height:21px; font-weight:600; overflow-wrap:anywhere; }
.ddm-kb-actions { display:flex; flex:none; gap:2px; }
.ddm-kb-a { margin:6px 0 0; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); white-space:pre-wrap; overflow-wrap:anywhere; }
.ddm-tags { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
.ddm-tag { display:inline-flex; align-items:center; max-width:100%; height:22px; padding:0 8px; border-radius:6px; background:color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); color:var(--dsw-alias-label-secondary); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; box-sizing:border-box; }
.ddm-editor { margin:0 0 16px; padding:16px; border-radius:12px; border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, var(--dsw-alias-border-l1)); background:var(--dsw-alias-bg-base); display:flex; flex-direction:column; gap:12px; }
.ddm-editor-head { display:flex; align-items:center; justify-content:space-between; gap:10px; }
.ddm-editor-title { margin:0; font-size:14px; line-height:21px; font-weight:600; }
.ddm-knowledge-editor { min-height:310px; font-size:13.5px; line-height:22px; }
.ddm-knowledge-meta { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.ddm-char-count { font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); font-variant-numeric:tabular-nums; }
.ddm-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
.ddm-label { font-size:12px; line-height:18px; font-weight:600; color:var(--dsw-alias-label-secondary); }
.ddm-hint { margin:0; font-size:11.5px; line-height:17px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ddm-input, .ddm-textarea { width:100%; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); padding:8px 10px; font:inherit; font-size:13px; line-height:20px; outline:none; transition:border-color .15s, box-shadow .15s; }
.ddm-input { height:36px; }
.ddm-textarea { min-height:78px; resize:vertical; }
.ddm-input::placeholder, .ddm-textarea::placeholder { color:var(--dsw-alias-label-secondary); opacity:.72; }
.ddm-input:focus, .ddm-textarea:focus { border-color:var(--dsw-alias-brand-primary); box-shadow:0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent); }
.ddm-input:disabled, .ddm-textarea:disabled { opacity:.6; cursor:default; }
.ddm-form-actions { display:flex; justify-content:flex-end; align-items:center; gap:8px; flex-wrap:wrap; }
.ddm-inline-saved { font-size:12px; line-height:18px; color:var(--dsw-alias-state-success-primary); }
.ddm-inline-error { margin:0; font-size:12px; line-height:18px; color:var(--dsw-alias-state-error-primary); overflow-wrap:anywhere; }
.ddm-empty { display:flex; flex-direction:column; align-items:center; text-align:center; padding:28px 16px 32px; gap:6px; }
.ddm-empty-icon { width:48px; height:48px; border-radius:14px; display:flex; align-items:center; justify-content:center; margin-bottom:6px; color:var(--dsw-alias-brand-primary); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent); }
.ddm-empty-title { margin:0; font-size:14px; line-height:21px; font-weight:600; }
.ddm-empty-desc { margin:0 0 8px; max-width:370px; font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.ddm-confirm { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-top:9px; padding:8px 10px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent); font-size:12px; line-height:18px; color:var(--dsw-alias-state-error-primary); }
.ddm-settings { display:flex; flex-direction:column; gap:16px; }
.ddm-model { display:inline-flex; align-items:center; gap:6px; font-size:11.5px; line-height:18px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ddm-model .ddm-dot { background:var(--dsw-alias-state-idle-primary); }
.ddm-model[data-on='true'] .ddm-dot { background:var(--dsw-alias-state-success-primary); }
.ddm-disclosure { display:flex; align-items:center; justify-content:space-between; width:100%; gap:8px; padding:7px 0; border:0; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; text-align:left; }
.ddm-disclosure:disabled { opacity:.5; cursor:default; }
.ddm-advanced { display:flex; flex-direction:column; gap:14px; padding-top:2px; }
.ddm-setting-switch { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; }
.ddm-setting-switch-text { display:flex; flex-direction:column; gap:4px; min-width:0; }
.ddm-setting-switch .ddm-switch { flex:none; margin-top:2px; }
.ddm-interval-row { display:flex; align-items:center; gap:8px; }
.ddm-interval-row .ddm-input { width:92px; text-align:center; }
.ddm-footnote { font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); margin:0; }
.ddm-logs { display:flex; flex-direction:column; }
.ddm-log { display:flex; flex-direction:column; gap:5px; padding:13px 0; border-top:1px solid var(--dsw-alias-border-l1); }
.ddm-log:first-child { border-top:0; padding-top:0; }
.ddm-log-top { display:flex; align-items:center; gap:7px; flex-wrap:wrap; font-size:12px; color:var(--dsw-alias-label-secondary); }
.ddm-log-contact { color:var(--dsw-alias-label-primary); font-weight:600; overflow-wrap:anywhere; }
.ddm-log-time { margin-left:auto; white-space:nowrap; font-size:11.5px; }
.ddm-log-status { display:inline-flex; align-items:center; height:20px; padding:0 7px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); font-size:11px; line-height:18px; white-space:nowrap; }
.ddm-log-status[data-status='sent'] { color:var(--dsw-alias-state-success-primary); border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent); }
.ddm-log-status[data-status='failed'] { color:var(--dsw-alias-state-error-primary); border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent); }
.ddm-log-status[data-status='skipped'] { color:var(--dsw-alias-state-warn-primary); border-color:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent); }
.ddm-log-line { font-size:12.5px; line-height:19px; overflow-wrap:anywhere; }
.ddm-log-label { color:var(--dsw-alias-label-secondary); margin-right:6px; font-size:11.5px; }
.ddm-log-reply { padding:7px 10px; border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent); }
.ddm-log-meta { font-size:11.5px; line-height:17px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ddm-leads-scroll { max-height:340px; overflow-y:auto; padding-right:4px; scrollbar-gutter:stable; }
.ddm-leads-table { width:100%; border-collapse:collapse; table-layout:fixed; }
.ddm-leads-table th { position:sticky; top:0; z-index:1; background:var(--dsw-alias-bg-layer-1); padding:0 10px 8px 0; text-align:left; font-size:11.5px; line-height:17px; font-weight:600; color:var(--dsw-alias-label-secondary); border-bottom:1px solid var(--dsw-alias-border-l1); }
.ddm-leads-table td { padding:10px 10px 10px 0; vertical-align:top; font-size:12.5px; line-height:19px; border-bottom:1px solid var(--dsw-alias-border-l1); white-space:pre-wrap; overflow-wrap:anywhere; }
.ddm-leads-table tr:last-child td { border-bottom:0; }
.ddm-leads-table th:nth-child(1), .ddm-leads-table td:nth-child(1) { width:24%; }
.ddm-leads-table th:nth-child(2), .ddm-leads-table td:nth-child(2) { width:46%; }
.ddm-leads-table th:nth-child(3), .ddm-leads-table td:nth-child(3) { width:30%; }
.ddm-lead-nickname { font-weight:600; color:var(--dsw-alias-label-primary); }
.ddm-lead-contact { color:var(--dsw-alias-label-primary); font-variant-numeric:tabular-nums; }
.ddm-leads-table td.ddm-lead-time { color:var(--dsw-alias-label-secondary); font-size:11.5px; line-height:18px; white-space:nowrap; font-variant-numeric:tabular-nums; }
.ddm-wechat-body { display:flex; flex-direction:column; gap:12px; }
.ddm-wechat-status { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.ddm-wechat-qr { display:flex; align-items:flex-start; gap:16px; flex-wrap:wrap; }
.ddm-wechat-qr img { width:208px; height:208px; flex:none; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; display:block; }
.ddm-wechat-qr-copy { flex:1; min-width:200px; display:flex; flex-direction:column; gap:8px; }
.ddm-wechat-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.ddm-wechat-verify { display:flex; flex-direction:column; gap:6px; max-width:330px; }
.ddm-wechat-verify-row { display:flex; align-items:center; gap:8px; }
.ddm-wechat-verify-row .ddm-input { flex:1; min-width:0; }
.ddm-wechat-waiting { display:flex; align-items:flex-start; gap:8px; margin:0; font-size:12.5px; line-height:19px; color:var(--dsw-alias-label-secondary); }
.ddm-wechat-waiting .ddm-spinner { margin-top:2px; }
.ddm-wechat-last { margin:0; font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ddm-wechat-last[data-status='sent'] { color:var(--dsw-alias-state-success-primary); }
.ddm-wechat-last[data-status='failed'] { color:var(--dsw-alias-state-error-primary); }
.ddm-preview-row { display:flex; align-items:stretch; gap:10px; }
.ddm-preview-row .ddm-input { flex:1; min-width:0; }
.ddm-preview-result { display:flex; flex-direction:column; gap:8px; margin-top:14px; padding:14px 16px; border-radius:12px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-base); }
.ddm-preview-meta { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:11.5px; line-height:17px; color:var(--dsw-alias-label-secondary); }
.ddm-preview-reply { font-size:13.5px; line-height:21px; white-space:pre-wrap; overflow-wrap:anywhere; }
.ddm-preview-empty { font-size:12px; line-height:18px; color:var(--dsw-alias-label-secondary); }
.ddm-preview-sources { display:flex; flex-direction:column; gap:5px; padding-top:9px; border-top:1px solid var(--dsw-alias-border-l1); }
.ddm-preview-contact { display:flex; flex-direction:column; gap:4px; padding-top:9px; border-top:1px solid var(--dsw-alias-border-l1); font-size:12.5px; line-height:19px; white-space:pre-wrap; overflow-wrap:anywhere; }
.ddm-preview-source { display:flex; flex-direction:column; gap:2px; }
.ddm-preview-source-q { font-size:11.5px; line-height:17px; color:var(--dsw-alias-label-secondary); }
.ddm-preview-source-a { font-size:12.5px; line-height:19px; white-space:pre-wrap; overflow-wrap:anywhere; }
.ddm-notice { display:flex; align-items:flex-start; gap:8px; padding:9px 12px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:12.5px; line-height:19px; }
.ddm-notice[data-tone='ok'] { border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 34%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-state-success-primary); }
.ddm-notice[data-tone='error'] { border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 34%, transparent); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); color:var(--dsw-alias-state-error-primary); }
.ddm-notice > svg { flex:none; margin-top:2px; }
.ddm-loading { flex:1; display:flex; align-items:center; justify-content:center; flex-direction:column; gap:10px; padding:48px 24px; color:var(--dsw-alias-label-secondary); font-size:13px; text-align:center; }
.ddm-spinner { display:inline-block; width:18px; height:18px; flex:none; border-radius:50%; border:2px solid color-mix(in srgb, var(--dsw-alias-label-secondary) 26%, transparent); border-top-color:var(--dsw-alias-brand-primary); animation:ddm-spin .8s linear infinite; box-sizing:border-box; }
.ddm-spinner-sm { width:13px; height:13px; }
.ddm-spinner-xs { width:12px; height:12px; border-width:1.5px; }
@keyframes ddm-spin { to { transform:rotate(360deg); } }
@container (max-width: 900px) {
  .ddm-grid, .ddm-results { grid-template-columns:minmax(0, 1fr); }
}
@container (max-width: 760px) {
  .ddm-steps { grid-template-columns:1fr; }
}
@container (max-width: 680px) {
  .ddm-content { padding-left:20px; padding-right:20px; }
  .ddm-preview-row { flex-direction:column; }
  .ddm-preview-row .ddm-btn { align-self:flex-start; }
  .ddm-kb-top { flex-direction:column; gap:4px; }
  .ddm-controls { justify-content:flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .ddm-spinner { animation:none; }
  .ddm-switch, .ddm-knob, .ddm-btn, .ddm-input, .ddm-textarea { transition:none; }
}
`

    async function api(path, options = {}) {
      const init = { method: options.method || 'GET', credentials: 'same-origin', headers: {}, ...options }
      if (init.body !== undefined) {
        init.headers = { ...init.headers, 'content-type': 'application/json' }
        if (typeof init.body !== 'string') init.body = JSON.stringify(init.body)
      }
      let response
      try {
        response = await fetch(API + path, init)
      } catch {
        const error = new Error('network request failed')
        error.code = 'REQUEST_FAILED'
        throw error
      }
      let payload = null
      try { payload = await response.json() } catch { payload = null }
      if (!response.ok || payload?.ok === false) {
        const error = new Error(String(payload?.error || `HTTP ${response.status}`))
        error.code = typeof payload?.code === 'string' ? payload.code : 'REQUEST_FAILED'
        error.detail = String(payload?.detail || '')
        error.status = response.status
        throw error
      }
      return payload
    }

    function apiErrorText(t, error) {
      const code = error && typeof error.code === 'string' && ERROR_CODES.has(error.code) ? error.code : 'UNEXPECTED'
      return t('error.' + code)
    }

    function draftFromConfig(config) {
      return {
        persona: String(config?.persona || ''),
        fallback: String(config?.fallback || ''),
        allowlist: String(config?.allowlist || ''),
        collectContacts: config?.collectContacts !== false,
        intervalSec: String(config?.intervalSec ?? 15),
      }
    }

    function formatTime(at) {
      if (!at) return ''
      try {
        return new Intl.DateTimeFormat(undefined, {
          month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
        }).format(new Date(at))
      } catch {
        return new Date(at).toLocaleString()
      }
    }

    function CheckGlyph({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block' } },
        h('path', { d: 'M5 12.5l4.2 4.2L19 7', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function ChevronGlyph({ open = false }) {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block', flex: 'none', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' } },
        h('path', { d: 'm6 9 6 6 6-6', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function RefreshGlyph({ size = 14 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block' } },
        h('path', { d: 'M20 7v5h-5M4 17v-5h5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('path', { d: 'M6.1 8.4A7 7 0 0 1 19 10M17.9 15.6A7 7 0 0 1 5 14', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }))
    }

    function SidebarIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block' } },
        h('path', { d: 'M5 5.25h14A2.75 2.75 0 0 1 21.75 8v6.25A2.75 2.75 0 0 1 19 17H13l-4.6 3.75V17H5a2.75 2.75 0 0 1-2.75-2.75V8A2.75 2.75 0 0 1 5 5.25Z', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round' }),
        h('circle', { cx: 8.4, cy: 11.1, r: 1.15, fill: 'currentColor' }),
        h('circle', { cx: 12, cy: 11.1, r: 1.15, fill: 'currentColor' }),
        h('circle', { cx: 15.6, cy: 11.1, r: 1.15, fill: 'currentColor' }))
    }

    function NoticeGlyph({ tone }) {
      if (tone === 'good' || tone === 'ok') return CheckGlyph({ size: 17 })
      if (tone === 'bad' || tone === 'error' || tone === 'warn') {
        return h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block' } },
          h('path', { d: 'M12 3.8 21 19.5H3L12 3.8Z', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' }),
          h('path', { d: 'M12 9.5v4.7', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
          h('circle', { cx: 12, cy: 16.6, r: 0.95, fill: 'currentColor' }))
      }
      return h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', style: { display: 'block' } },
        h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.7 }),
        h('path', { d: 'M12 10.7v5.2', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        h('circle', { cx: 12, cy: 7.8, r: 1, fill: 'currentColor' }))
    }

    function CardHead({ title, desc, action, t }) {
      return h('div', { className: 'ddm-card-head' },
        h('div', { className: 'ddm-card-heading' },
          h('h2', { className: 'ddm-card-title' }, title),
          desc ? h('p', { className: 'ddm-card-desc' }, desc) : null),
        action || null)
    }

    function Step({ index, done, pending, next, title, desc }) {
      return h('div', {
        className: 'ddm-step',
        'data-done': done ? 'true' : 'false',
        'data-next': next ? 'true' : 'false',
      },
        h('span', { className: 'ddm-step-index', 'aria-hidden': 'true' },
          pending ? h('span', { className: 'ddm-spinner ddm-spinner-sm' }) : done ? CheckGlyph({ size: 14 }) : String(index)),
        h('span', { className: 'ddm-step-text' },
          h('span', { className: 'ddm-step-title' }, title),
          h('span', { className: 'ddm-step-desc' }, desc)))
    }

    class ErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }

      static getDerivedStateFromError(error) {
        return { error }
      }

      render() {
        if (this.state.error) {
          const t = typeof this.props.t === 'function' ? this.props.t : key => key
          return h(React.Fragment, null,
            h('style', null, CSS),
            h('div', { className: 'ddm-page' },
              h('div', { className: 'ddm-content' },
                h('div', { className: 'ddm-callout', 'data-tone': 'bad', role: 'alert' },
                  NoticeGlyph({ tone: 'bad' }),
                  h('span', null, t('renderError') + ' ' + String(this.state.error?.message || this.state.error))))))
        }
        return this.props.children
      }
    }

    function Panel({ t }) {
      const translate = typeof t === 'function' ? t : key => key
      const [status, setStatus] = React.useState(null)
      const [config, setConfig] = React.useState(null)
      const [settings, setSettings] = React.useState({ persona: '', fallback: '', allowlist: '', collectContacts: true, intervalSec: '15' })
      const [dirty, setDirty] = React.useState(false)
      const [busy, setBusy] = React.useState('')
      const [notice, setNotice] = React.useState(null)
      const [loadError, setLoadError] = React.useState('')
      const [knowledgeDraft, setKnowledgeDraft] = React.useState('')
      const [knowledgeDirty, setKnowledgeDirty] = React.useState(false)
      const [knowledgeSaved, setKnowledgeSaved] = React.useState(false)
      const [advanced, setAdvanced] = React.useState(false)
      const [wechatCode, setWechatCode] = React.useState('')
      const [previewText, setPreviewText] = React.useState('')
      const [preview, setPreview] = React.useState(null)
      const [justSaved, setJustSaved] = React.useState(false)
      const [settingsError, setSettingsError] = React.useState('')
      const previewResultRef = React.useRef(null)
      const configRef = React.useRef(null)
      const dirtyRef = React.useRef(false)
      const knowledgeDirtyRef = React.useRef(false)
      configRef.current = config
      dirtyRef.current = dirty
      knowledgeDirtyRef.current = knowledgeDirty

      const notify = (message, tone = 'ok') => setNotice({ message, tone, id: Date.now() + Math.random() })

      const restoreLocalDraft = savedKnowledge => {
        let local = ''
        try { local = window.localStorage.getItem(KNOWLEDGE_DRAFT_KEY) || '' } catch { local = '' }
        if (!local || !local.trim() || local === String(savedKnowledge || '')) return
        knowledgeDirtyRef.current = true
        setKnowledgeDraft(local)
        setKnowledgeDirty(true)
        setKnowledgeSaved(false)
        setPreview(null)
        notify(translate('notice.draftRestored'), 'info')
      }

      const loadAll = async () => {
        try {
          const [nextStatus, nextConfig] = await Promise.all([api('/status'), api('/config')])
          setStatus(nextStatus)
          applyConfig(nextConfig.config)
          restoreLocalDraft(nextConfig.config.knowledge)
          setLoadError('')
        } catch (error) {
          setLoadError(apiErrorText(translate, error))
        }
      }

      React.useEffect(() => {
        let alive = true
        Promise.all([api('/status'), api('/config')]).then(([nextStatus, nextConfig]) => {
          if (!alive) return
          setStatus(nextStatus)
          applyConfig(nextConfig.config)
          restoreLocalDraft(nextConfig.config.knowledge)
          setLoadError('')
        }).catch(error => {
          if (alive) setLoadError(apiErrorText(translate, error))
        })
        return () => { alive = false }
      }, [t])

      React.useEffect(() => {
        let alive = true
        let timer = null
        const tick = async () => {
          try {
            const nextStatus = await api('/status')
            if (!alive) return
            setStatus(nextStatus)
            setLoadError('')
            const known = configRef.current
            if (known && nextStatus?.config?.revision !== known.revision) {
              const nextConfig = await api('/config')
              if (!alive) return
              applyConfig(nextConfig.config)
            }
          } catch (error) {
            if (alive) setLoadError(apiErrorText(translate, error))
          } finally {
            if (alive) timer = setTimeout(tick, 3200)
          }
        }
        timer = setTimeout(tick, 3200)
        return () => { alive = false; if (timer) clearTimeout(timer) }
      }, [t])

      React.useEffect(() => {
        if (!notice || notice.tone === 'error') return
        const timer = setTimeout(() => setNotice(current => current && current.id === notice.id ? null : current), 4200)
        return () => clearTimeout(timer)
      }, [notice])

      React.useEffect(() => {
        if (!preview || !previewResultRef.current) return
        try {
          previewResultRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        } catch {
          // Older embedded browsers may not support smooth scrolling options.
        }
      }, [preview])

      React.useEffect(() => {
        if (!knowledgeDirty) return
        try {
          window.localStorage.setItem(KNOWLEDGE_DRAFT_KEY, knowledgeDraft)
        } catch {
          // Private browsing or disabled storage: saving still works, only draft recovery is unavailable.
        }
      }, [knowledgeDirty, knowledgeDraft])

      const withBusy = async (key, action) => {
        if (busy) return
        setBusy(key)
        try {
          await action()
        } catch (error) {
          notify(apiErrorText(translate, error), 'error')
        } finally {
          setBusy('')
        }
      }

      const updateDraft = (field, value) => {
        setSettings(current => ({ ...current, [field]: value }))
        setDirty(true)
        setJustSaved(false)
        setSettingsError('')
        setPreview(null)
      }

      const applyConfig = nextConfig => {
        setConfig(nextConfig)
        if (!dirtyRef.current) setSettings(draftFromConfig(nextConfig))
        if (!knowledgeDirtyRef.current) setKnowledgeDraft(String(nextConfig.knowledge || ''))
        setPreview(null)
      }

      const handleConnect = () => withBusy('connect', async () => {
        setNotice(null)
        const result = await api('/connect', { method: 'POST', body: {} })
        if (result.status) setStatus(result.status)
      })

      const handleToggle = () => withBusy('toggle', async () => {
        const nextEnabled = !(config?.enabled === true)
        if (nextEnabled && !String(config?.knowledge || '').trim()) {
          notify(translate('error.KB_REQUIRED'), 'error')
          return
        }
        if (nextEnabled && !(status?.connection?.loggedIn === true)) {
          notify(translate('error.NOT_CONNECTED'), 'error')
          return
        }
        if (nextEnabled && !(status?.model?.available === true)) {
          notify(translate('error.AI_REQUIRED'), 'error')
          return
        }
        const result = await api('/config', { method: 'POST', body: { enabled: nextEnabled } })
        applyConfig(result.config)
        setStatus(result.status)
        setPreview(null)
        notify(translate(nextEnabled ? 'notice.autoOn' : 'notice.autoOff'), nextEnabled ? 'ok' : 'info')
      })

      const handleCheck = () => withBusy('check', async () => {
        const result = await api('/check', { method: 'POST', body: {} })
        if (result.status) setStatus(result.status)
        const outcome = result.result || {}
        if (outcome.busy) {
          notify(translate('notice.checkBusy'), 'info')
        } else if (outcome.ok === false) {
          notify(apiErrorText(translate, { code: outcome.errorCode }), 'error')
        } else {
          notify(translate('notice.checkDone'), 'ok')
        }
      })

      const handleSaveSettings = async () => {
        if (busy) return
        const interval = Number(settings.intervalSec)
        if (!Number.isInteger(interval) || interval < 10 || interval > 300) {
          const message = translate('error.INVALID_INTERVAL')
          setSettingsError(message)
          notify(message, 'error')
          return
        }
        setBusy('save-settings')
        setSettingsError('')
        try {
          const result = await api('/config', {
            method: 'POST',
            body: {
              persona: settings.persona,
              fallback: settings.fallback,
              allowlist: settings.allowlist,
              collectContacts: settings.collectContacts === true,
              intervalSec: interval,
            },
          })
          setConfig(result.config)
          setStatus(result.status)
          setSettings(draftFromConfig(result.config))
          dirtyRef.current = false
          setDirty(false)
          setJustSaved(true)
          setPreview(null)
          notify(translate('notice.settingsSaved'), 'ok')
        } catch (error) {
          const message = apiErrorText(translate, error)
          setSettingsError(message)
          notify(message, 'error')
        } finally {
          setBusy('')
        }
      }

      const updateKnowledgeDraft = value => {
        setKnowledgeDraft(value)
        setKnowledgeDirty(true)
        setKnowledgeSaved(false)
        setPreview(null)
      }

      const handleSaveKnowledge = () => withBusy('save-knowledge', async () => {
        const result = await api('/config', { method: 'POST', body: { knowledge: knowledgeDraft } })
        setConfig(result.config)
        if (result.status) setStatus(result.status)
        setKnowledgeDraft(String(result.config.knowledge || ''))
        knowledgeDirtyRef.current = false
        setKnowledgeDirty(false)
        setKnowledgeSaved(true)
        setPreview(null)
        try { window.localStorage.removeItem(KNOWLEDGE_DRAFT_KEY) } catch { /* storage may be unavailable */ }
        notify(translate('notice.kbSaved'), 'ok')
      })

      const discardKnowledgeDraft = () => {
        knowledgeDirtyRef.current = false
        setKnowledgeDirty(false)
        setKnowledgeSaved(false)
        setKnowledgeDraft(String(config?.knowledge || ''))
        setPreview(null)
        try { window.localStorage.removeItem(KNOWLEDGE_DRAFT_KEY) } catch { /* storage may be unavailable */ }
      }

      const handlePreview = () => withBusy('preview', async () => {
        const text = previewText.trim()
        if (!text) {
          notify(translate('error.INVALID_INPUT'), 'error')
          return
        }
        const result = await api('/preview', { method: 'POST', body: { text } })
        setPreview(result.result)
      })

      const handleWechatConnect = () => withBusy('wechat-connect', async () => {
        const result = await api('/wechat/connect', { method: 'POST', body: {} })
        if (result.status) setStatus(result.status)
        setWechatCode('')
        notify(translate('notice.wechatQrReady'), 'info')
      })

      const handleWechatVerifyCode = () => withBusy('wechat-code', async () => {
        const code = wechatCode.trim()
        if (!/^\d{1,12}$/u.test(code)) {
          notify(translate('error.WECHAT_INVALID_CODE'), 'error')
          return
        }
        const result = await api('/wechat/verify-code', { method: 'POST', body: { code } })
        if (result.status) setStatus(result.status)
        setWechatCode('')
        notify(translate('notice.wechatCodeSent'), 'info')
      })

      const handleWechatTest = () => withBusy('wechat-test', async () => {
        const result = await api('/wechat/test', { method: 'POST', body: {} })
        if (result.status) setStatus(result.status)
        if (result.result?.ok) notify(translate('notice.wechatTestSent'), 'ok')
        else notify(translate('notice.wechatTestFailed'), 'error')
      })

      const handleWechatNotifyToggle = () => withBusy('wechat-toggle', async () => {
        const next = config?.wechatNotify === false
        const result = await api('/config', { method: 'POST', body: { wechatNotify: next } })
        setConfig(result.config)
        if (result.status) setStatus(result.status)
        notify(translate(next ? 'notice.wechatNotifyOn' : 'notice.wechatNotifyOff'), next ? 'ok' : 'info')
      })

      if (!status || !config) {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'ddm-page' },
            h('div', { className: 'ddm-loading', role: 'status' },
              loadError ? null : h('span', { className: 'ddm-spinner' }),
              loadError ? h('span', null, loadError) : h('span', null, translate('loading')),
              loadError ? h('button', { type: 'button', className: 'ddm-btn', onClick: loadAll }, translate('retry')) : null)))
      }

      const connection = status.connection || {}
      const engine = status.engine || {}
      const knowledge = String(config.knowledge || '')
      const knowledgeLength = knowledge.trim().length
      const hasKnowledge = knowledgeLength > 0
      const enabled = config.enabled === true
      const modelAvailable = status.model?.available === true
      const logs = Array.isArray(status.logs) ? status.logs.slice(0, 8) : []
      const leads = Array.isArray(status.leads) ? status.leads : []
      const wechat = status.wechat && typeof status.wechat === 'object' ? status.wechat : {}
      const loggedIn = connection.loggedIn === true
      const connecting = connection.connecting === true || busy === 'connect'
      const baselineDone = enabled && engine.baselineReady === true
      const baselinePending = enabled && engine.baselineReady !== true

      let pillTone = 'idle'
      let pillLabel = translate('status.notConnected')
      if (connecting) {
        pillTone = 'info'; pillLabel = translate('status.connecting')
      } else if (status.error) {
        pillTone = 'bad'; pillLabel = translate('status.error')
      } else if (!loggedIn) {
        pillTone = 'idle'; pillLabel = translate('status.notConnected')
      } else if (!modelAvailable) {
        pillTone = 'warn'; pillLabel = translate(enabled ? 'status.modelUnavailable' : 'status.needsModel')
      } else if (baselinePending) {
        pillTone = 'info'; pillLabel = translate('status.starting')
      } else if (enabled) {
        pillTone = 'good'; pillLabel = translate(engine.running ? 'status.checking' : 'status.running')
      } else {
        pillTone = 'good'
        pillLabel = translate('status.connected') + (connection.nickname ? ' · ' + connection.nickname : '')
      }

      let banner = null
      if (status.error && status.error.code !== 'BASELINE_INCOMPLETE') {
        banner = { tone: 'bad', text: apiErrorText(translate, { code: status.error.code }) }
      } else if (connecting) {
        banner = { tone: 'info', text: translate('banner.connecting') }
      } else if (!loggedIn && connection.browserOpen) {
        banner = { tone: 'warn', text: translate('banner.loginWait') }
      } else if (!loggedIn) {
        banner = { tone: 'info', text: translate('banner.notConnected') }
      } else if (!hasKnowledge) {
        banner = { tone: 'warn', text: translate('banner.kbRequired') }
      } else if (!modelAvailable) {
        banner = { tone: 'warn', text: translate(enabled ? 'banner.aiLostWhileOn' : 'banner.aiRequired') }
      } else if (baselinePending) {
        banner = { tone: 'info', text: translate('banner.baseline') }
      } else if (enabled) {
        banner = { tone: 'good', text: translate('banner.autoOn') }
      } else {
        banner = { tone: 'info', text: translate('banner.readyOff') }
      }

      const connectLabel = connecting ? translate('connect.working') : loggedIn ? translate('connect.open') : translate('connect.login')
      const header = h('header', { className: 'ddm-header' },
        h('div', { className: 'ddm-heading' },
          h('h1', { className: 'ddm-title' }, translate('title')),
          h('p', { className: 'ddm-subtitle' }, translate('subtitle'))),
        h('div', { className: 'ddm-controls' },
          h('span', { className: 'ddm-pill', 'data-tone': pillTone }, h('span', { className: 'ddm-dot', 'aria-hidden': 'true' }), pillLabel),
          enabled ? h('button', {
            type: 'button', className: 'ddm-btn', onClick: handleCheck,
            disabled: busy !== '' || engine.running === true,
          },
            busy === 'check' || engine.running ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : RefreshGlyph({ size: 14 }),
            translate(busy === 'check' || engine.running ? 'check.running' : 'check.now')) : null,
          h('button', {
            type: 'button', className: 'ddm-btn',
            'data-primary': loggedIn ? undefined : 'true',
            onClick: handleConnect,
            disabled: busy !== '' || connecting,
          },
            connecting ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
            connectLabel),
          h('div', { className: 'ddm-switch-wrap' },
            h('span', null, translate('autoReply')),
            h('button', {
              type: 'button', role: 'switch', className: 'ddm-switch',
              'aria-checked': enabled, 'aria-label': translate('autoReply'),
              'data-on': enabled ? 'true' : 'false',
              onClick: handleToggle, disabled: busy === 'toggle' || connecting,
            }, h('span', { className: 'ddm-knob', 'aria-hidden': 'true' })))))

      const noticeBar = notice ? h('div', {
        className: 'ddm-notice', 'data-tone': notice.tone === 'ok' ? 'ok' : notice.tone === 'error' ? 'error' : 'info',
        role: notice.tone === 'error' ? 'alert' : 'status',
      }, NoticeGlyph({ tone: notice.tone }), h('span', null, notice.message)) : null

      const pollErrorBar = loadError ? h('div', { className: 'ddm-notice', 'data-tone': 'error', role: 'alert' },
        NoticeGlyph({ tone: 'error' }), h('span', null, loadError)) : null

      const callout = h('div', { className: 'ddm-callout', 'data-tone': banner.tone, role: 'status' },
        NoticeGlyph({ tone: banner.tone }), h('span', null, banner.text))

      let nextStep = 0
      if (!loggedIn) nextStep = 1
      else if (!hasKnowledge) nextStep = 2
      else if (!enabled || !baselineDone) nextStep = 3

      const steps = h('div', { className: 'ddm-steps', 'aria-label': translate('steps.label') },
        Step({
          index: 1, done: loggedIn, next: nextStep === 1, title: translate('step.connect'),
          desc: loggedIn && connection.nickname ? translate('step.linkedAs') + ' ' + connection.nickname : translate('step.connectDesc'),
        }),
        Step({
          index: 2, done: hasKnowledge, next: nextStep === 2, title: translate('step.kb'),
          desc: hasKnowledge ? String(knowledgeLength) + ' ' + translate('step.kbUnit') : translate('step.kbDesc'),
        }),
        Step({
          index: 3, done: baselineDone, pending: baselinePending, next: nextStep === 3, title: translate('step.on'),
          desc: !modelAvailable && !enabled
            ? translate('step.modelRequired')
            : baselinePending ? translate('status.starting') : translate('step.onDesc'),
        }))

      const kbCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('kb.title') },
        CardHead({ t: translate, title: translate('kb.title'), desc: translate('kb.subtitle') }),
        h('div', { className: 'ddm-field' },
          h('label', { className: 'ddm-label', htmlFor: 'ddm-knowledge-editor' }, translate('kb.editorLabel')),
          h('textarea', {
            id: 'ddm-knowledge-editor',
            className: 'ddm-textarea ddm-knowledge-editor', rows: 14,
            value: knowledgeDraft, placeholder: translate('kb.placeholder'), maxLength: 30000,
            'aria-label': translate('kb.editorLabel'), disabled: busy === 'save-knowledge',
            onChange: event => updateKnowledgeDraft(event.target.value),
          })),
        h('div', { className: 'ddm-knowledge-meta' },
          h('span', { className: 'ddm-char-count' }, String(knowledgeDraft.length) + ' / 30000 ' + translate('kb.charUnit')),
          h('span', { className: 'ddm-form-actions' },
            knowledgeDirty
              ? h('span', { className: 'ddm-hint' }, translate('kb.unsaved'))
              : knowledgeSaved
                ? h('span', { className: 'ddm-inline-saved', role: 'status' }, translate('kb.savedInline'))
                : h('span', { className: 'ddm-hint' }, translate('kb.charLimitNote')),
            knowledgeDirty ? h('button', {
              type: 'button', className: 'ddm-btn', 'data-quiet': 'true',
              onClick: discardKnowledgeDraft, disabled: busy === 'save-knowledge',
            }, translate('kb.discard')) : null,
            h('button', {
              type: 'button', className: 'ddm-btn', 'data-primary': 'true',
              onClick: handleSaveKnowledge, disabled: busy !== '' || !knowledgeDirty,
            },
              busy === 'save-knowledge' ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
              translate('kb.save')))))

      const modelLabel = modelAvailable
        ? translate('settings.aiReady') + (status.model.model ? ' · ' + status.model.model : '')
        : translate('settings.aiUnavailable')

      const settingsCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('settings.title') },
        CardHead({ t: translate, title: translate('settings.title'), desc: translate('settings.desc') }),
        h('div', { className: 'ddm-settings' },
          h('label', { className: 'ddm-field' },
            h('span', { className: 'ddm-label' }, translate('settings.personaLabel')),
            h('span', { className: 'ddm-hint' }, translate('settings.personaDesc')),
            h('textarea', {
              className: 'ddm-textarea', rows: 5, value: settings.persona, maxLength: 2000,
              placeholder: translate('settings.personaPlaceholder'), 'aria-label': translate('settings.personaLabel'),
              disabled: busy !== '',
              onChange: event => updateDraft('persona', event.target.value),
            })),
          h('label', { className: 'ddm-field' },
            h('span', { className: 'ddm-label' }, translate('settings.fallbackLabel')),
            h('span', { className: 'ddm-hint' }, translate('settings.fallbackDesc')),
            h('textarea', {
              className: 'ddm-textarea', rows: 2, value: settings.fallback, maxLength: 300,
              placeholder: translate('settings.fallbackPlaceholder'), 'aria-label': translate('settings.fallbackLabel'),
              disabled: busy !== '',
              onChange: event => updateDraft('fallback', event.target.value),
            })),
          h('div', { className: 'ddm-setting-switch' },
            h('div', { className: 'ddm-setting-switch-text' },
              h('span', { className: 'ddm-label' }, translate('settings.collectLabel')),
              h('span', { className: 'ddm-hint' }, translate('settings.collectDesc'))),
            h('button', {
              type: 'button', role: 'switch', className: 'ddm-switch',
              'aria-checked': settings.collectContacts === true,
              'aria-label': translate('settings.collectLabel'),
              'data-on': settings.collectContacts === true ? 'true' : 'false',
              disabled: busy !== '',
              onClick: () => updateDraft('collectContacts', settings.collectContacts !== true),
            }, h('span', { className: 'ddm-knob', 'aria-hidden': 'true' }))),
          h('div', null,
            h('button', {
              type: 'button', className: 'ddm-disclosure', 'aria-expanded': advanced,
              disabled: busy !== '',
              onClick: () => setAdvanced(value => !value),
            }, h('span', null, translate(advanced ? 'settings.advancedClose' : 'settings.advancedOpen')), ChevronGlyph({ open: advanced })),
            advanced ? h('div', { className: 'ddm-advanced' },
              h('label', { className: 'ddm-field' },
                h('span', { className: 'ddm-label' }, translate('settings.allowlistLabel')),
                h('input', {
                  className: 'ddm-input', type: 'text', value: settings.allowlist, maxLength: 1000,
                  placeholder: translate('settings.allowlistPlaceholder'), 'aria-label': translate('settings.allowlistLabel'),
                  disabled: busy !== '',
                  onChange: event => updateDraft('allowlist', event.target.value),
                }),
                h('span', { className: 'ddm-hint' }, translate('settings.allowlistDesc'))),
              h('label', { className: 'ddm-field' },
                h('span', { className: 'ddm-label' }, translate('settings.intervalLabel')),
                h('span', { className: 'ddm-interval-row' },
                  h('input', {
                    className: 'ddm-input', type: 'number', min: 10, max: 300, step: 1, value: settings.intervalSec,
                    'aria-label': translate('settings.intervalLabel'), inputMode: 'numeric',
                    disabled: busy !== '',
                    onChange: event => updateDraft('intervalSec', event.target.value),
                  }),
                  h('span', { className: 'ddm-hint' }, translate('settings.intervalUnit'))),
                h('span', { className: 'ddm-hint' }, translate('settings.intervalDesc')))) : null),
          h('div', { className: 'ddm-model', 'data-on': status.model?.available ? 'true' : 'false' },
            h('span', { className: 'ddm-dot', 'aria-hidden': 'true' }), modelLabel),
          h('p', { className: 'ddm-footnote' }, translate('settings.safetyNote')),
          settingsError ? h('p', { className: 'ddm-inline-error', role: 'alert' }, settingsError) : null,
          h('div', { className: 'ddm-form-actions' },
            dirty
              ? h('span', { className: 'ddm-hint' }, translate('settings.unsaved'))
              : justSaved ? h('span', { className: 'ddm-inline-saved', role: 'status' }, translate('notice.settingsSaved')) : null,
            h('button', {
              type: 'button', className: 'ddm-btn', 'data-primary': 'true', onClick: handleSaveSettings,
              disabled: busy !== '' || !dirty,
            },
              busy === 'save-settings' ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
              translate('settings.save')))))

      const logList = logs.length === 0
        ? h('p', { className: 'ddm-footnote' }, translate('recent.empty'))
        : h('div', { className: 'ddm-logs' }, logs.map(log => {
            const statusKey = ['sent', 'failed', 'skipped'].includes(log.status) ? log.status : 'skipped'
            const modeKey = MODE_KEYS.has(log.mode) ? log.mode : ''
            const metaParts = []
            if (log.evidence) metaParts.push(translate('recent.basedOn') + ' ' + log.evidence)
            if (modeKey) metaParts.push(translate('mode.' + modeKey))
            if (log.noteCode && NOTE_CODES.has(log.noteCode)) metaParts.push(translate('note.' + log.noteCode))
            else if (log.note) metaParts.push(log.note)
            return h('div', { className: 'ddm-log', key: log.id },
              h('div', { className: 'ddm-log-top' },
                h('span', { className: 'ddm-log-contact' }, log.contact || '—'),
                h('span', { className: 'ddm-log-status', 'data-status': statusKey }, translate('recent.status.' + statusKey)),
                h('span', { className: 'ddm-log-time' }, formatTime(log.at))),
              h('div', { className: 'ddm-log-line' }, h('span', { className: 'ddm-log-label' }, translate('recent.incomingLabel')), log.incoming || '—'),
              log.reply ? h('div', { className: 'ddm-log-line ddm-log-reply' }, h('span', { className: 'ddm-log-label' }, translate('recent.replyLabel')), log.reply) : null,
              metaParts.length ? h('div', { className: 'ddm-log-meta' }, metaParts.join(' · ')) : null)
          }))

      const recentCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('recent.title') },
        CardHead({ t: translate, title: translate('recent.title'), desc: translate('recent.desc') }),
        logList)

      const leadsBody = leads.length === 0
        ? h('p', { className: 'ddm-footnote' }, translate('leads.empty'))
        : h('div', { className: 'ddm-leads-scroll' },
            h('table', { className: 'ddm-leads-table', 'aria-label': translate('leads.title') },
              h('thead', null, h('tr', null,
                h('th', { scope: 'col' }, translate('leads.nickname')),
                h('th', { scope: 'col' }, translate('leads.contact')),
                h('th', { scope: 'col' }, translate('leads.time')))),
              h('tbody', null, leads.map(lead => h('tr', { key: String(lead.id || (lead.nickname + ':' + lead.contact)) },
                h('td', { className: 'ddm-lead-nickname' }, lead.nickname || '—'),
                h('td', { className: 'ddm-lead-contact' }, lead.contact || '—'),
                h('td', { className: 'ddm-lead-time' }, formatTime(lead.at) || '—'))))))
      const leadsCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('leads.title') },
        CardHead({ t: translate, title: translate('leads.title'), desc: translate('leads.desc') }),
        leadsBody)

      const wechatQrStates = ['waiting_scan', 'scanned', 'need_verifycode']
      const wechatState = ['disconnected', ...wechatQrStates, 'waiting_inbound', 'connected', 'error'].includes(wechat.state)
        ? wechat.state : 'disconnected'
      const wechatConnected = wechat.state === 'connected' && wechat.connected === true
      const wechatNotifyOn = config.wechatNotify !== false
      const showWechatQr = wechatQrStates.includes(wechatState) && typeof wechat.qrDataUrl === 'string'
        && wechat.qrDataUrl.startsWith('data:image/')
      const wechatTone = wechatState === 'connected' ? 'good' : wechatState === 'error' ? 'bad' : wechatState === 'disconnected' ? 'idle' : 'info'
      const wechatConnectBusy = busy === 'wechat-connect'
      const wechatReconnectButton = h('button', {
        type: 'button', className: 'ddm-btn', 'data-quiet': 'true', onClick: handleWechatConnect, disabled: busy !== '',
      },
        wechatConnectBusy ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
        translate(wechatConnectBusy ? 'wechat.connecting' : 'wechat.reconnect'))
      const wechatConnectButton = h('button', {
        type: 'button', className: 'ddm-btn', 'data-primary': wechat.configured ? undefined : 'true',
        onClick: handleWechatConnect, disabled: busy !== '',
      },
        wechatConnectBusy ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
        translate(wechatConnectBusy ? 'wechat.connecting' : wechat.configured ? 'wechat.reconnect' : 'wechat.connect'))

      let wechatContent = null
      if (showWechatQr) {
        wechatContent = h('div', { className: 'ddm-wechat-qr' },
          h('img', { src: wechat.qrDataUrl, alt: translate('wechat.qrTitle'), width: 208, height: 208 }),
          h('div', { className: 'ddm-wechat-qr-copy' },
            h('span', { className: 'ddm-label' }, translate('wechat.qrTitle')),
            h('p', { className: 'ddm-hint' }, translate('wechat.qrDesc')),
            wechatState === 'scanned' ? h('p', { className: 'ddm-hint' }, translate('wechat.qrScanned')) : null,
            wechatState === 'need_verifycode' ? h('div', { className: 'ddm-wechat-verify' },
              h('label', { className: 'ddm-label', htmlFor: 'ddm-wechat-code' }, translate('wechat.verifyTitle')),
              wechat.verifyCodeError ? h('p', { className: 'ddm-inline-error', role: 'alert' }, wechat.verifyCodeError) : null,
              h('div', { className: 'ddm-wechat-verify-row' },
                h('input', {
                  id: 'ddm-wechat-code', className: 'ddm-input', type: 'text', inputMode: 'numeric',
                  value: wechatCode, maxLength: 12, placeholder: translate('wechat.verifyPlaceholder'),
                  'aria-label': translate('wechat.verifyTitle'), disabled: busy !== '',
                  onChange: event => setWechatCode(event.target.value.replace(/\D/gu, '')),
                  onKeyDown: event => {
                    if (event.key === 'Enter' && busy === '' && wechatCode.trim()) handleWechatVerifyCode()
                  },
                }),
                h('button', {
                  type: 'button', className: 'ddm-btn', onClick: handleWechatVerifyCode,
                  disabled: busy !== '' || !wechatCode.trim(),
                },
                  busy === 'wechat-code' ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
                  translate(busy === 'wechat-code' ? 'wechat.verifySubmitting' : 'wechat.verifySubmit'))) ) : null,
            h('div', { className: 'ddm-wechat-actions' }, wechatReconnectButton)))
      } else if (wechatState === 'waiting_inbound') {
        wechatContent = h(React.Fragment, null,
          h('p', { className: 'ddm-wechat-waiting' },
            h('span', { className: 'ddm-spinner ddm-spinner-sm', 'aria-hidden': 'true' }),
            h('span', null, translate(wechat.error ? 'wechat.reactivationHint' : 'wechat.waitingInbound'))),
          h('div', { className: 'ddm-wechat-actions' }, wechatReconnectButton))
      } else if (wechatConnected) {
        wechatContent = h(React.Fragment, null,
          h('p', { className: 'ddm-hint' }, translate('wechat.connectedDesc')),
          wechat.error ? h('p', { className: 'ddm-inline-error', role: 'alert' }, wechat.error) : null,
          h('div', { className: 'ddm-wechat-actions' },
            h('button', {
              type: 'button', className: 'ddm-btn', 'data-primary': 'true', onClick: handleWechatTest, disabled: busy !== '',
            },
              busy === 'wechat-test' ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
              translate(busy === 'wechat-test' ? 'wechat.testing' : 'wechat.test')),
            wechatReconnectButton))
      } else {
        wechatContent = h(React.Fragment, null,
          wechat.error
            ? h('p', { className: 'ddm-inline-error', role: 'alert' }, wechat.error)
            : h('p', { className: 'ddm-hint' }, translate('wechat.disconnectedDesc')),
          h('div', { className: 'ddm-wechat-actions' }, wechatConnectButton))
      }

      const wechatLast = wechat.lastNotification && typeof wechat.lastNotification === 'object' ? wechat.lastNotification : null
      const wechatLastNode = wechatLast ? h('p', {
        className: 'ddm-wechat-last', 'data-status': wechatLast.status === 'sent' ? 'sent' : 'failed', role: 'status',
      }, [
        translate(wechatLast.status === 'sent' ? 'wechat.lastSent' : 'wechat.lastFailed'),
        translate(wechatLast.kind === 'test' ? 'wechat.lastTest' : 'wechat.lastLead'),
        wechatLast.at ? formatTime(wechatLast.at) : '',
        wechatLast.error || '',
      ].filter(Boolean).join(' · ')) : null
      const wechatPending = Number(wechat.pendingCount) > 0
        ? h('p', { className: 'ddm-hint' }, translate('wechat.pendingPrefix') + ' ' + String(wechat.pendingCount))
        : null
      const wechatCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('wechat.title') },
        CardHead({ t: translate, title: translate('wechat.title'), desc: translate('wechat.desc') }),
        h('div', { className: 'ddm-wechat-body' },
          h('div', { className: 'ddm-wechat-status' },
            h('span', { className: 'ddm-pill', 'data-tone': wechatTone },
              h('span', { className: 'ddm-dot', 'aria-hidden': 'true' }),
              translate('wechat.state.' + wechatState))),
          wechatContent,
          wechatLastNode,
          wechatPending,
          h('div', { className: 'ddm-setting-switch' },
            h('div', { className: 'ddm-setting-switch-text' },
              h('span', { className: 'ddm-label' }, translate('wechat.autoNotify')),
              h('span', { className: 'ddm-hint' }, translate('wechat.autoNotifyDesc'))),
            h('button', {
              type: 'button', role: 'switch', className: 'ddm-switch',
              'aria-checked': wechatNotifyOn, 'aria-label': translate('wechat.autoNotify'),
              'data-on': wechatNotifyOn ? 'true' : 'false', disabled: busy !== '',
              onClick: handleWechatNotifyToggle,
            }, h('span', { className: 'ddm-knob', 'aria-hidden': 'true' })))))

      const previewMode = preview && MODE_KEYS.has(preview.mode) ? translate('mode.' + preview.mode) : ''
      const previewNote = preview
        ? (preview.noteCode && NOTE_CODES.has(preview.noteCode) ? translate('note.' + preview.noteCode) : String(preview.note || ''))
        : ''
      const previewMetaParts = []
      if (previewMode) previewMetaParts.push(previewMode)
      if (preview && preview.mode === 'fallback' && preview.reply) previewMetaParts.push(translate('preview.none'))
      if (previewNote) previewMetaParts.push(previewNote)

      const previewResult = preview ? h('div', { className: 'ddm-preview-result', role: 'status', ref: previewResultRef },
        previewMetaParts.length ? h('div', { className: 'ddm-preview-meta' },
          previewMetaParts.map((part, index) => h('span', { key: String(index) }, part))) : null,
        preview.reply
          ? h('div', { className: 'ddm-preview-reply' }, preview.reply)
          : h('div', { className: 'ddm-preview-empty' }, translate('preview.noReply')),
        preview.evidence ? h('div', { className: 'ddm-preview-sources' },
          h('span', { className: 'ddm-label' }, translate('preview.evidenceLabel')),
          h('div', { className: 'ddm-preview-source-a' }, preview.evidence)) : null,
        preview.contact ? h('div', { className: 'ddm-preview-contact' },
          h('span', { className: 'ddm-label' }, translate('preview.contactLabel')),
          h('div', null, preview.contact)) : null) : null

      const previewBlocked = knowledgeDirty || dirty
      const previewDisabled = busy !== '' || !previewText.trim() || previewBlocked || !hasKnowledge

      const previewCard = h('section', { className: 'ddm-card ddm-card-pad', 'aria-label': translate('preview.title') },
        CardHead({ t: translate, title: translate('preview.title'), desc: translate('preview.desc') }),
        h('div', { className: 'ddm-preview-row' },
          h('input', {
            className: 'ddm-input', type: 'text', value: previewText, maxLength: 1000, disabled: busy === 'preview',
            placeholder: translate('preview.placeholder'), 'aria-label': translate('preview.title'),
            onChange: event => { setPreviewText(event.target.value); setPreview(null) },
            onKeyDown: event => {
              if (event.key === 'Enter' && !event.nativeEvent?.isComposing && !previewDisabled) handlePreview()
            },
          }),
          h('button', { type: 'button', className: 'ddm-btn', 'data-primary': 'true', onClick: handlePreview, disabled: previewDisabled },
            busy === 'preview' ? h('span', { className: 'ddm-spinner ddm-spinner-xs', 'aria-hidden': 'true' }) : null,
            translate(busy === 'preview' ? 'preview.loading' : 'preview.button'))),
        previewBlocked
          ? h('p', { className: 'ddm-hint', style: { marginTop: '8px' } }, translate('preview.unsaved'))
          : !hasKnowledge ? h('p', { className: 'ddm-hint', style: { marginTop: '8px' } }, translate('banner.kbRequired')) : null,
        previewResult)

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'ddm-page' },
          h('div', { className: 'ddm-scroll' },
            h('div', { className: 'ddm-content' },
              header,
              noticeBar,
              pollErrorBar,
              callout,
              steps,
              h('div', { className: 'ddm-grid' },
                h('div', { className: 'ddm-stack' }, kbCard, previewCard),
                h('div', { className: 'ddm-stack' }, settingsCard)),
              h('div', { className: 'ddm-results' },
                h('div', { className: 'ddm-stack' }, wechatCard, leadsCard),
                recentCard)))))
    }

    function SafePanel(props) {
      return h(ErrorBoundary, { t: props.t }, h(Panel, props))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots
        const locale = (typeof ctx.get === 'function' ? ctx.get('locale') : undefined) || ctx.locale
        if (!slots) return
        if (locale) {
          ctx.effect(() => locale.register(NS, { zh: ZH, en: EN }), 'douyin-dm: locale')
        }
        const t = locale ? locale.bind(NS) : key => key
        slots.inject('sidebar.panellist', () => slots.register({
          name: 'sidebar.panellist',
          id: 'douyin-dm',
          order: 35,
          locale: NS,
          label: () => t('nav'),
        }, SidebarIcon))
        slots.inject('main', () => slots.register({
          name: 'main',
          key: 'douyin-dm',
          locale: NS,
        }, SafePanel))
      },
    }
  },
})
