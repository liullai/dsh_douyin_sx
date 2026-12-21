import { createServer } from 'node:http'

function initialConversations() {
  return [
    {
      peerId: 'peer-xiaohong', conversationId: 'conv-xiaohong', name: '小红',
      unreadCount: 2,
      messages: [
        { from: 'them', text: '你好', id: 'seed-1' },
        { from: 'them', text: '你们什么时候发货？', id: 'seed-2' },
      ],
    },
    {
      peerId: 'peer-xiaoli', conversationId: 'conv-xiaoli', name: '小李',
      unreadCount: 0,
      messages: [{ from: 'me', text: '您好，已处理。', id: 'seed-3' }],
    },
  ]
}

function pageHtml(state) {
  const snapshot = JSON.stringify(state).replace(/</g, '\\u003c')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Douyin DM fixture</title>
<style>
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; font-family: sans-serif; background: #f7f7f8; }
body { display: flex; flex-direction: column; }
header { height: 58px; display: flex; align-items: center; justify-content: flex-end; gap: 16px; padding: 0 20px; border-bottom: 1px solid #ddd; }
#avatar { width: 32px; height: 32px; border-radius: 50%; background: #aac7ff; }
#open-im { padding: 8px 14px; cursor: pointer; }
.im-panel { flex: 1; min-height: 0; display: flex; margin: 18px; border: 1px solid #ddd; border-radius: 12px; background: #fff; overflow: hidden; }
[hidden] { display: none !important; }
.conversations { width: 240px; flex: none; border-right: 1px solid #eee; display: flex; flex-direction: column; }
.conversations input { margin: 12px; padding: 8px 10px; }
#conversation-list { flex: 1; overflow: auto; }
.ConversationItem { display: block; padding: 12px 14px; border-top: 1px solid #f0f0f0; cursor: pointer; }
.ConversationItemtitle { display: block; font-weight: 600; line-height: 22px; }
.ConversationItempreview { display: block; margin-top: 3px; color: #777; font-size: 12px; }
.ConversationItemUnReadCountim-saas-unreadCountBadge { display: inline-block; margin-top: 3px; padding: 0 6px; border-radius: 9px; background: #fe2c55; color: white; font-size: 11px; line-height: 18px; }
.chat { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.chat-title { height: 46px; display: flex; align-items: center; padding: 0 16px; font-weight: 600; border-bottom: 1px solid #eee; }
#messages { flex: 1; min-height: 0; overflow: auto; padding: 16px; display: flex; flex-direction: column; gap: 9px; }
.MessageItemText { display: flex; max-width: 72%; align-self: flex-start; }
.MessageItemText.isFromMe { align-self: flex-end; }
.MessageItemTextbubbleContent { display: block; padding: 8px 11px; line-height: 20px; border-radius: 10px; background: #f0f1f4; white-space: pre-wrap; }
.MessageItemText.isFromMe .MessageItemTextbubbleContent { background: #dceaff; }
#editor { flex: none; display: block; width: calc(100% - 24px); min-height: 70px; margin: 12px; padding: 9px 11px; resize: none; border: 1px solid #bbb; border-radius: 8px; font: inherit; }
</style>
</head>
<body>
<header>
  <button id="open-im" data-e2e="im-entry" type="button">消息</button>
  <img id="avatar" data-e2e="user-avatar" alt="测试账号" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Ccircle cx='16' cy='16' r='16' fill='%239bbcff'/%3E%3C/svg%3E">
</header>
<section id="im-panel" class="im-panel" hidden>
  <aside class="conversations">
    <input id="conversation-search" type="search" placeholder="搜索会话">
    <div id="conversation-list"></div>
  </aside>
  <div class="chat">
    <div class="chat-title" id="chat-title"></div>
    <div id="messages"></div>
    <textarea id="editor" placeholder="发送消息"></textarea>
  </div>
</section>
<script>
document.cookie = 'sessionid=fixture; path=/';
const STATE = ${snapshot};
const conversations = STATE.conversations;
let selectedPeerId = conversations[0] && conversations[0].peerId ? conversations[0].peerId : '';
const byId = id => document.getElementById(id);
const current = () => conversations.find(item => item.peerId === selectedPeerId) || null;
function renderConversations() {
  const list = byId('conversation-list');
  list.textContent = '';
  for (const conversation of conversations) {
    const row = document.createElement('div');
    row.className = 'ConversationItem';
    row.setAttribute('data-e2e', 'conversation-item');
    row.setAttribute('data-peer-id', conversation.peerId);
    row.setAttribute('data-conversation-id', conversation.conversationId);
    const title = document.createElement('div');
    title.className = 'ConversationItemtitle';
    title.textContent = conversation.name;
    const preview = document.createElement('div');
    preview.className = 'ConversationItempreview';
    const last = conversation.messages[conversation.messages.length - 1];
    preview.textContent = last ? last.text : '暂无消息';
    row.appendChild(title);
    row.appendChild(preview);
    if (conversation.unreadCount > 0) {
      const badge = document.createElement('span');
      badge.className = 'ConversationItemUnReadCountim-saas-unreadCountBadge';
      badge.textContent = String(conversation.unreadCount);
      row.appendChild(badge);
    }
    row.addEventListener('click', () => {
      selectedPeerId = conversation.peerId;
      conversation.unreadCount = 0;
      renderConversations();
      renderChat();
    });
    list.appendChild(row);
  }
}
function renderChat() {
  const conversation = current();
  byId('chat-title').textContent = conversation ? conversation.name : '';
  const box = byId('messages');
  box.textContent = '';
  if (!conversation) return;
  for (const message of conversation.messages) {
    const row = document.createElement('div');
    row.className = 'MessageItemText' + (message.from === 'me' ? ' isFromMe' : '');
    const bubble = document.createElement('div');
    bubble.className = 'MessageItemTextbubbleContent';
    bubble.textContent = message.text;
    row.appendChild(bubble);
    box.appendChild(row);
  }
  box.scrollTop = box.scrollHeight;
}
byId('open-im').addEventListener('click', () => {
  byId('im-panel').hidden = false;
  renderConversations();
  renderChat();
});
byId('editor').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.shiftKey) return;
  event.preventDefault();
  const editor = event.currentTarget;
  const text = editor.value.trim();
  const conversation = current();
  if (!text || !conversation) return;
  conversation.unreadCount = 0;
  conversation.messages.push({ from: 'me', text, id: 'local-' + Date.now() });
  editor.value = '';
  renderConversations();
  renderChat();
  fetch('/__fixture/send', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ peerId: conversation.peerId, text }),
  }).catch(() => {});
});
window.__fixture = {
  pushInbound(peerId, text) {
    const conversation = conversations.find(item => item.peerId === peerId);
    if (!conversation) return Promise.reject(new Error('missing fixture conversation'));
    conversation.unreadCount = (conversation.unreadCount || 0) + 1;
    conversation.messages.push({ from: 'them', text, id: 'local-in-' + Date.now() });
    renderConversations();
    renderChat();
    return fetch('/__fixture/inbound', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ peerId, text }),
    }).then(response => response.json());
  },
};
renderConversations();
</script>
</body>
</html>`
}

/** A tiny local stand-in for the Douyin message page. It deliberately uses
 * the same conversation and bubble selectors as the real-page adaptation, so
 * browser automation and the reply engine can be exercised without an account. */
export async function startFixtureServer() {
  const state = { conversations: initialConversations() }
  let sequence = 100
  const nextId = () => 'fixture-' + (++sequence)
  const json = (res, status, body) => {
    const text = JSON.stringify(body)
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) })
    res.end(text)
  }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'POST' && (url.pathname === '/__fixture/inbound' || url.pathname === '/__fixture/send')) {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { json(res, 400, { ok: false }); return }
      const conversation = state.conversations.find(item => item.peerId === body.peerId)
      if (!conversation || typeof body.text !== 'string') { json(res, 404, { ok: false }); return }
      conversation.messages.push({
        from: url.pathname.endsWith('/inbound') ? 'them' : 'me',
        text: body.text,
        id: nextId(),
      })
      json(res, 200, { ok: true, state })
      return
    }
    if (req.method === 'GET' && url.pathname === '/__fixture/state') {
      json(res, 200, state)
      return
    }
    const html = Buffer.from(pageHtml(state), 'utf8')
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': html.length })
    res.end(html)
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  const url = `http://127.0.0.1:${address.port}`
  return {
    url,
    state,
    async close() {
      await new Promise(resolve => {
        server.close(() => resolve())
        server.closeAllConnections?.()
      })
    },
  }
}
