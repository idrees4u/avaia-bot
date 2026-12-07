const THEME_KEY = "avaia_theme";
const CHATS_KEY = "avaia_chats";
const OLD_KEY = "avaia_chat";
const PENDING_KEY = "avaia_pending";

const ICON_TRASH =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
const ICON_COPY =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const ICON_CHECK =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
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

function addMessage(text, who) {
  const el = document.createElement("div");
  el.className = "msg " + who;
  if (who === "bot") {
    el.innerHTML = renderMarkdown(text);
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-btn";
    copyBtn.setAttribute("aria-label", "Copy response");
    copyBtn.title = "Copy response";
    copyBtn.innerHTML = ICON_COPY;
    copyBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const ok = await copyText(text);
      if (!ok) return;
      copyBtn.classList.add("copied");
      copyBtn.innerHTML = ICON_CHECK;
      copyBtn.setAttribute("aria-label", "Copied");
      setTimeout(() => {
        copyBtn.classList.remove("copied");
        copyBtn.innerHTML = ICON_COPY;
        copyBtn.setAttribute("aria-label", "Copy response");
        el.classList.remove("show-copy");
      }, 1500);
    });
    el.appendChild(copyBtn);

    /* Copy only shows when the user asks for it: a tap / click on
       the reply toggles it, a press-and-hold shows it. Tapping a
       link inside the reply still follows the link. */
    let justLongPressed = false;
    let pressTimer = null;
    el.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      if (justLongPressed) {
        justLongPressed = false;
        return;
      }
      document
        .querySelectorAll(".msg.bot.show-copy")
        .forEach((m) => { if (m !== el) m.classList.remove("show-copy"); });
      el.classList.toggle("show-copy");
    });
    el.addEventListener("touchstart", () => {
      pressTimer = setTimeout(() => {
        justLongPressed = true;
        el.classList.add("show-copy");
      }, 450);
    }, { passive: true });
    el.addEventListener("touchend", () => clearTimeout(pressTimer));
    el.addEventListener("touchmove", () => clearTimeout(pressTimer));
    el.addEventListener("contextmenu", () => el.classList.add("show-copy"));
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