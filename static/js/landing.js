const THEME_KEY = "avaia_theme";
const PENDING_KEY = "avaia_pending";
const LAST_KEY = "avaia_last_greeting";

const GREETINGS = [
  "Hey Anon! Kinda slow, but still replies faster than your ex.",
  "Hey Anon! Ask me anything. I won't leave you on read.",
  "Hey Anon! No question is too silly. I've seen worse.",
  "Hey Anon! Fewer red flags than most group chats.",
  "Hey Anon! Free to use, unlike your last situationship.",
  "Hey Anon! Procrastinating? Same. Ask me something anyway.",
  "Hey Anon! I read your whole message, unlike some people.",
  "Hey Anon! Bug in your code? Let's blame the semicolon.",
  "Hey Anon! Ask away. This is light work.",
  "Hey Anon! I run on a phone, so be nice to me.",
];

const greeting = document.getElementById("greeting");
const promptForm = document.getElementById("prompt-form");
const promptInput = document.getElementById("prompt");
const themeToggle = document.getElementById("theme-toggle");

function pickGreeting() {
  let last = -1;
  try {
    last = parseInt(sessionStorage.getItem(LAST_KEY), 10);
  } catch (e) {}
  let i = Math.floor(Math.random() * GREETINGS.length);
  if (i === last) i = (i + 1) % GREETINGS.length;
  try {
    sessionStorage.setItem(LAST_KEY, String(i));
  } catch (e) {}
  return GREETINGS[i];
}

function goToChat(text) {
  try {
    sessionStorage.setItem(PENDING_KEY, text);
  } catch (e) {}
  window.location.href = "/chat";
}

promptForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = promptInput.value.trim();
  if (text) goToChat(text);
});

document.querySelectorAll(".suggestion").forEach((btn) => {
  btn.addEventListener("click", () => goToChat(btn.dataset.prompt));
});

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(next));
  } catch (e) {}
  applyTheme(next);
});

(function init() {
  /* Thank-you marquee: remove it automatically after 24 hours. */
  const thanks = document.getElementById("thanks-marquee");
  if (thanks) {
    const expires = Date.parse(thanks.dataset.expires || "");
    if (!Number.isNaN(expires) && Date.now() >= expires) thanks.remove();
  }

  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(THEME_KEY));
  } catch (e) {}
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));

  greeting.textContent = pickGreeting();
})();