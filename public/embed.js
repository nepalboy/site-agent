// nepaliboy.com AI search widget.
// Usage: <script src="https://agents.nepaliboy.com/embed.js"
//               data-endpoint="https://site-agent.<account>.workers.dev/ask"
//               defer></script>
// Adds an "Ask AI" panel under the existing navbar search.
(function () {
  const script = document.currentScript;
  const endpoint = script.dataset.endpoint;
  if (!endpoint) return;

  const style = document.createElement("style");
  style.textContent = `
    #site-agent-panel{position:fixed;inset:auto 16px 16px auto;width:min(420px,calc(100vw - 32px));
      max-height:70vh;overflow:auto;background:#111827;color:#f9fafb;border-radius:16px;
      box-shadow:0 20px 50px rgba(0,0,0,.45);padding:16px;z-index:9999;font:15px/1.5 system-ui}
    #site-agent-panel h3{margin:0 0 8px;font-size:16px}
    #site-agent-panel .answer{white-space:pre-wrap;margin-bottom:12px}
    #site-agent-panel a{color:#93c5fd}
    #site-agent-panel .result{border-top:1px solid #374151;padding:8px 0}
    #site-agent-panel .result p{margin:2px 0;color:#d1d5db;font-size:13px}
    #site-agent-close{float:right;background:none;border:0;color:#9ca3af;font-size:18px;cursor:pointer}`;
  document.head.appendChild(style);

  window.askSiteAgent = async function (question) {
    let panel = document.getElementById("site-agent-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "site-agent-panel";
      document.body.appendChild(panel);
    }
    panel.innerHTML = "<h3>🏔️ Ask Everest</h3><div class='answer'>Thinking…</div>";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      const esc = (s) =>
        s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
      panel.innerHTML =
        `<button id="site-agent-close" aria-label="Close">✕</button>` +
        `<h3>🏔️ Ask Everest</h3><div class="answer">${esc(data.answer || data.error || "")}</div>` +
        (data.results || [])
          .map(
            (r) =>
              `<div class="result"><a href="${esc(r.url)}">${esc(r.title)}</a><p>${esc(r.description.slice(0, 160))}…</p></div>`
          )
          .join("");
      panel.querySelector("#site-agent-close").onclick = () => panel.remove();
    } catch (e) {
      panel.innerHTML = "<h3>🏔️ Ask Everest</h3><div class='answer'>Search agent is unavailable right now.</div>";
    }
  };
})();
