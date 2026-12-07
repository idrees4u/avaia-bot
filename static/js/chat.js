const THEME_KEY = "avaia_theme";
const CHATS_KEY = "avaia_chats";
const OLD_KEY = "avaia_chat";
const PENDING_KEY = "avaia_pending";

const ICON_TRASH =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
const BRAND_HTML = 'Avaia <span class="accent">Bot <svg class="bot-mark" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2m16 0h2m-7-1v2m-6-2v2"/></svg></span>';

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const openSide = document.getElementById("open-side");
const closeSide = document.getElementById("close-side");
const newChatBtn = document.getElementById("new-chat");
const chatList = document.getElementById("chat-list");
const themeToggle = document.getElementById("theme-toggle");
const themeLabel = document.getElementById("theme-label");
const chatTitle = document.getElementById("chat-title");
const hero = document.getElementById("hero");
const messagesEl = document.getElementById("messages");
const form = document.getElementById("chat-form");
const input = document.getElementById("input");

let state = { chats: [], activeId: null };
let busy = false;

/* ---------- storage ---------- */
function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v === null || v === undefined ? fallback : v;
  } catch (e) {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

function persist() {
  save(CHATS_KEY, state);
}

/* ---------- chats ---------- */
function titleFrom(text) {
  return text.length > 32 ? text.slice(0, 32).trim() + "..." : text;
}

function createChat() {
  const chat = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: "New chat",
    messages: [],
    updated: Date.now(),
  };
  state.chats.unshift(chat);
  state.activeId = chat.id;
  return chat;
}

function activeChat() {
  return state.chats.find((c) => c.id === state.activeId);
}

function selectChat(id) {
  const cur = activeChat();
  if (cur && cur.messages.length === 0 && cur.id !== id) {
    state.chats = state.chats.filter((c) => c.id !== cur.id);
  }
  state.activeId = id;
  persist();
  renderAll();
  closeSidebar();
}

function deleteChat(id) {
  state.chats = state.chats.filter((c) => c.id !== id);
  if (state.activeId === id) {
    state.activeId = state.chats.length ? state.chats[0].id : null;
  }
  if (!activeChat()) createChat();
  persist();
  renderAll();
}

/* ---------- rendering ---------- */
/* Copy the plain response text (not the rendered HTML), with a
   fallback for browsers where navigator.clipboard is unavailable. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      return true;
    } catch (e2) {
      return false;
    }
  }
}

/* ---------- long-press menu for bot replies ---------- */
/* One shared menu, like the menu in a chat app: Reply / Copy /
   Select / Share. It opens where you press, and only one
   message can open it at a time. */
const ICON_REPLY =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>';
const ICON_MENU_COPY =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const ICON_SELECT =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" stroke-dasharray="4 3"/><path d="M9 9h6v6H9z"/></svg>';
const ICON_SHARE =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';

let menuTarget = null; /* { text, el } for the reply the menu is open on */
let lastMenuOpenAt = 0; /* so the tap that ends a long-press can't close it again */
const msgMenu = document.createElement("div");
msgMenu.className = "msg-menu";
msgMenu.hidden = true;
msgMenu.innerHTML =
  '<button type="button" data-action="reply">' + ICON_REPLY + '<span>Reply</span></button>' +
  '<button type="button" data-action="copy">' + ICON_MENU_COPY + '<span>Copy</span></button>' +
  '<button type="button" data-action="select">' + ICON_SELECT + '<span>Select</span></button>' +
  '<button type="button" data-action="share">' + ICON_SHARE + '<span>Share</span></button>';
document.body.appendChild(msgMenu);

function closeMsgMenu() {
  msgMenu.hidden = true;
  menuTarget = null;
}

function openMsgMenu(x, y, target) {
  menuTarget = target;
  lastMenuOpenAt = Date.now();
  /* Clear any text the browser already highlighted while you
     were holding, so its blue handles don't sit over the menu. */
  try {
    window.getSelection().removeAllRanges();
  } catch (e) {}
  msgMenu.hidden = false;
  /* Measure first, then keep the whole card inside the screen. */
  const w = msgMenu.offsetWidth;
  const h = msgMenu.offsetHeight;
  msgMenu.style.left = Math.max(8, Math.min(x, window.innerWidth - w - 8)) + "px";
  msgMenu.style.top = Math.max(8, Math.min(y, window.innerHeight - h - 8)) + "px";
}

msgMenu.addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn || !menuTarget) return;
  const action = btn.dataset.action;
  const { text, el } = menuTarget;
  const label = btn.querySelector("span");
  if (action === "copy") {
    const ok = await copyText(text);
    if (ok) {
      label.textContent = "Copied";
      setTimeout(() => {
        label.textContent = "Copy";
        closeMsgMenu();
      }, 700);
      return;
    }
    closeMsgMenu();
  } else if (action === "select") {
    /* Highlight the whole reply, so the phone's own handles appear. */
    const sel = window.getSelection();
    sel.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.addRange(range);
    closeMsgMenu();
  } else if (action === "share") {
    closeMsgMenu();
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch (err) {}
    } else {
      await copyText(text);
    }
  } else if (action === "reply") {
    /* Reply here means ask a follow-up: jump to the composer. */
    closeMsgMenu();
    input.focus();
  }
});

document.addEventListener("click", (e) => {
  if (Date.now() - lastMenuOpenAt < 600) return;
  if (!msgMenu.hidden && !msgMenu.contains(e.target)) closeMsgMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMsgMenu();
});

function addMessage(text, who) {
  const el = document.createElement("div");
  el.className = "msg " + who;
  if (who === "bot") {
    el.innerHTML = renderMarkdown(text);

    /* The menu opens ONLY on a long press — a normal tap does
       nothing, so it never pops up by accident. Hold for 2 seconds
       (or right-click on desktop). While you are holding, the
       reply can't be selected, so the phone's blue selection
       handles don't appear over the menu. */
    let pressTimer = null;
    let pressX = 0;
    let pressY = 0;
    el.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      pressX = t.clientX;
      pressY = t.clientY;
      el.classList.add("holding");
      pressTimer = setTimeout(() => {
        el.classList.remove("holding");
        openMsgMenu(pressX, pressY, { text, el });
      }, 2000);
    }, { passive: true });
    const cancelHold = () => {
      clearTimeout(pressTimer);
      el.classList.remove("holding");
    };
    el.addEventListener("touchend", cancelHold);
    el.addEventListener("touchcancel", cancelHold);
    el.addEventListener("touchmove", cancelHold);
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      try {
        window.getSelection().removeAllRanges();
      } catch (err) {}
      openMsgMenu(e.clientX, e.clientY, { text, el });
    });
  } else {
    el.textContent = text;
  }
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function showTyping() {
  const el = document.createElement("div");
  el.className = "msg bot typing";
  el.innerHTML = "<span></span><span></span><span></span>";
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return el;
}

function renderChatList() {
  chatList.innerHTML = "";
  [...state.chats]
    .sort((a, b) => b.updated - a.updated)
    .forEach((chat) => {
      const li = document.createElement("li");
      li.className = "chat-row" + (chat.id === state.activeId ? " active" : "");

      const open = document.createElement("button");
      open.className = "chat-item";
      open.textContent = chat.title;
      open.addEventListener("click", () => selectChat(chat.id));

      const del = document.createElement("button");
      del.className = "chat-del";
      del.setAttribute("aria-label", "Delete chat");
      del.innerHTML = ICON_TRASH;
      del.addEventListener("click", () => deleteChat(chat.id));

      li.append(open, del);
      chatList.appendChild(li);
    });
}

function renderMessages() {
  const chat = activeChat();
  messagesEl.innerHTML = "";
  const empty = chat.messages.length === 0;
  hero.hidden = !empty;
  messagesEl.hidden = empty;

  if (empty) {
    chatTitle.innerHTML = BRAND_HTML;
  } else {
    chatTitle.textContent = chat.title;
  }

  chat.messages.forEach((m) => addMessage(m.text, m.role === "user" ? "user" : "bot"));
}

function renderAll() {
  renderChatList();
  renderMessages();
}

/* ---------- sending ---------- */
/* The composer is a <textarea>, so Enter inserts a new line by
   default — it never sends. Sending happens only from the send
   button (form submit). The box grows with the text, up to
   about 6 lines, then scrolls inside itself. */
function autoGrow() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
  /* Only show the scrollbar once the text is tall enough to
     actually scroll — otherwise it sits there on an empty box. */
  input.style.overflowY = input.scrollHeight > 160 ? "auto" : "hidden";
}
input.addEventListener("input", autoGrow);

async function send(text) {
  if (busy) return;
  const chat = activeChat();

  chat.messages.push({ role: "user", text: text });
  if (chat.messages.length === 1) chat.title = titleFrom(text);
  chat.updated = Date.now();
  persist();
  renderAll();

  busy = true;
  input.value = "";
  input.style.height = "auto";
  input.style.overflowY = "hidden";
  const typing = showTyping();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: chat.messages }),
    });
    const data = await res.json();
    typing.remove();

    if (res.ok) {
      chat.messages.push({ role: "model", text: data.reply });
      chat.updated = Date.now();
    } else {
      chat.messages.pop();
    }
    if (state.activeId === chat.id) addMessage(data.reply, "bot");
  } catch (err) {
    typing.remove();
    chat.messages.pop();
    if (state.activeId === chat.id) addMessage("Something went wrong. Try again.", "bot");
  }

  busy = false;
  persist();
  renderChatList();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (text) send(text);
});

document.querySelectorAll(".suggestion").forEach((btn) => {
  btn.addEventListener("click", () => send(btn.dataset.prompt));
});

/* ---------- sidebar ---------- */
function openSidebar() {
  sidebar.classList.add("open");
  overlay.classList.add("show");
  openSide.classList.add("is-open");
  openSide.setAttribute("aria-label", "Close menu");
  openSide.setAttribute("aria-expanded", "true");
}

function closeSidebar() {
  sidebar.classList.remove("open");
  overlay.classList.remove("show");
  openSide.classList.remove("is-open");
  openSide.setAttribute("aria-label", "Open menu");
  openSide.setAttribute("aria-expanded", "false");
}

openSide.addEventListener("click", openSidebar);
closeSide.addEventListener("click", closeSidebar);
overlay.addEventListener("click", closeSidebar);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSidebar();
});

newChatBtn.addEventListener("click", () => {
  const cur = activeChat();
  if (!cur || cur.messages.length > 0) createChat();
  persist();
  renderAll();
  closeSidebar();
  input.focus();
});

/* ---------- theme ---------- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeLabel.textContent = theme === "dark" ? "Light mode" : "Dark mode";
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  save(THEME_KEY, next);
  applyTheme(next);
});

/* ---------- init ---------- */
(function init() {
  /* Thank-you marquee: remove it automatically after 24 hours. */
  const thanks = document.getElementById("thanks-marquee");
  if (thanks) {
    const expires = Date.parse(thanks.dataset.expires || "");
    if (!Number.isNaN(expires) && Date.now() >= expires) thanks.remove();
  }

  const stored = load(CHATS_KEY, null);

  if (stored && Array.isArray(stored.chats)) {
    state = stored;
  } else {
    const old = load(OLD_KEY, []);
    const msgs = Array.isArray(old) ? old.filter((m) => m && m.text) : [];
    if (msgs.length) {
      const chat = createChat();
      chat.messages = msgs;
      chat.title = titleFrom(msgs[0].text);
    }
  }

  if (!activeChat()) {
    if (state.chats.length) state.activeId = state.chats[0].id;
    else createChat();
  }

  const savedTheme = load(THEME_KEY, null);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

  renderAll();

  let pending = null;
  try {
    pending = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch (e) {}

  if (pending) {
    if (activeChat().messages.length > 0) createChat();
    persist();
    renderAll();
    send(pending);
  }
})();