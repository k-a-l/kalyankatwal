// Sign-in / setup pages: show-password toggles, copy buttons, and no double submits.
document.querySelectorAll("[data-show-pass]").forEach(b => b.addEventListener("click", () => {
  const i = b.previousElementSibling; i.type = i.type === "password" ? "text" : "password"; b.textContent = i.type === "password" ? "Show" : "Hide";
}));
document.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Select and copy the codes above"; }
}));
document.querySelectorAll("form").forEach(f => f.addEventListener("submit", () => {
  const b = f.querySelector("button[type=submit]"); if (b) setTimeout(() => { b.disabled = true; b.dataset.busy = "1"; }, 0);
}));
