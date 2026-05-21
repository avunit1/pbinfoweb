// ── Auto-print solution on page load ─────────────────────────────────────────

(async function autoFetch() {
  const match = location.href.match(/pbinfo\.ro\/probleme\/(\d+)\//);
  if (!match) return;
  const problemNumber = match[1];

  const url = `https://raw.githubusercontent.com/codulluiandrei/pbinfo/main/pbinfo-${problemNumber}/main.cpp`;

  console.group(
    "%c⚡ PBInfo Solver%c — fetching #" + problemNumber,
    "color:#60a5fa;font-weight:bold;font-size:13px",
    "color:#94a3b8;font-weight:normal;font-size:13px"
  );
  console.log("%curl%c " + url, "color:#475569;font-weight:bold", "color:#a3e635");

  try {
    const resp = await fetch(url);

    if (!resp.ok) {
      console.warn(
        "%c✗ Solution not found%c — problem #" + problemNumber + " is not in the repository (HTTP " + resp.status + ")",
        "color:#f87171;font-weight:bold;font-size:12px",
        "color:#94a3b8"
      );
      console.groupEnd();
      return;
    }

    const code = (await resp.text()).replace(/^\s*\n/gm, "").trim();

    console.log("%clength%c " + code.length + " chars", "color:#475569;font-weight:bold", "color:#facc15");
    console.log("%ccode\n%c" + code, "color:#475569;font-weight:bold", "color:#e2e8f0;font-family:monospace;white-space:pre");

    window.__pbinfoCachedCode = code;
  } catch (err) {
    console.error("[PBInfo Solver] Fetch error:", err.message);
  }

  console.groupEnd();
})();


// ── Message handler (Solve button) ───────────────────────────────────────────

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type !== "INJECT_SOLUTION") return;
  return new Promise((resolve) => {
    try {
      resolve(injectAndSubmit(msg.code));
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
});


// ─────────────────────────────────────────────

function injectAndSubmit(code) {
  const carrier = document.createElement("div");
  carrier.id = "__pbinfo_solver_code__";
  carrier.style.display = "none";
  carrier.textContent = code;
  document.body.appendChild(carrier);

  const script = document.createElement("script");
  script.textContent = `
    (function() {
      var carrier = document.getElementById("__pbinfo_solver_code__");
      if (!carrier) return;
      var code = carrier.textContent;
      carrier.remove();

      if (typeof Editor === "undefined" || typeof Editor.setValue !== "function") {
        document.dispatchEvent(new CustomEvent("__pbinfo_solver_result__", {
          detail: { success: false, error: "window.Editor not found in page context" }
        }));
        return;
      }

      Editor.focus();
      Editor.setValue(code);
      Editor.refresh();
      console.log("[PBInfo Solver] Injected via page-context script ✓");

      var btn = document.getElementById("btn-submit");
      if (!btn) {
        document.dispatchEvent(new CustomEvent("__pbinfo_solver_result__", {
          detail: { success: false, error: "Submit button #btn-submit not found" }
        }));
        return;
      }

      btn.click();
      document.dispatchEvent(new CustomEvent("__pbinfo_solver_result__", {
        detail: { success: true }
      }));
    })();
  `;

  return new Promise((resolve) => {
    document.addEventListener("__pbinfo_solver_result__", function handler(e) {
      document.removeEventListener("__pbinfo_solver_result__", handler);
      script.remove();
      resolve(e.detail);
    }, { once: true });

    document.head.appendChild(script);
  });
}
