const problemDisplay = document.getElementById("problem-display");
const solveBtn       = document.getElementById("solve-btn");
const btnIcon        = document.getElementById("btn-icon");
const btnText        = document.getElementById("btn-text");
const statusBox      = document.getElementById("status-box");
const statusDot      = document.getElementById("status-dot");
const footerText     = document.getElementById("footer-text");

function parsePbinfoUrl(url) {
  const match = url.match(/pbinfo\.ro\/probleme\/(\d+)\/([^/?#]+)/);
  if (!match) return null;
  return { problemNumber: match[1], problemName: match[2] };
}

function setStatus(msg, type = "info") {
  statusBox.textContent = msg;
  statusBox.className = `status visible ${type}`;
}

function clearStatus() {
  statusBox.className = "status";
}

function setBtnState(state) {
  solveBtn.disabled = true;
  btnIcon.innerHTML = "";
  switch (state) {
    case "ready":
      solveBtn.disabled = false;
      solveBtn.className = "solve-btn";
      btnIcon.textContent = "⚡";
      btnText.textContent = "Solve";
      break;
    case "loading":
      solveBtn.className = "solve-btn loading";
      const spinner = document.createElement("div");
      spinner.className = "spinner";
      btnIcon.appendChild(spinner);
      btnText.textContent = "Fetching solution…";
      break;
    case "injecting":
      solveBtn.className = "solve-btn loading";
      const spinner2 = document.createElement("div");
      spinner2.className = "spinner";
      btnIcon.appendChild(spinner2);
      btnText.textContent = "Submitting…";
      break;
    case "success":
      solveBtn.className = "solve-btn success";
      btnIcon.textContent = "✓";
      btnText.textContent = "Done!";
      break;
    case "error":
      solveBtn.className = "solve-btn error";
      btnIcon.textContent = "✗";
      btnText.textContent = "Failed";
      solveBtn.disabled = false;
      break;
    case "not-found":
      solveBtn.className = "solve-btn error";
      btnIcon.textContent = "✗";
      btnText.textContent = "Not available";
      solveBtn.disabled = true;
      break;
  }
}

async function fetchSolution(problemNumber) {
  const url =
    `https://raw.githubusercontent.com/codulluiandrei/pbinfo/main` +
    `/pbinfo-${problemNumber}/main.cpp`;

  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} — solution not in repo yet`);
  const code = (await resp.text()).replace(/^\s*\n/gm, "").trim();
  if (!code || code.length < 5) throw new Error("Empty response from GitHub");
  return code;
}

async function init() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab) {
    problemDisplay.textContent = "No active tab";
    problemDisplay.className = "problem-value not-found";
    footerText.textContent = "No tab found";
    return;
  }

  const parsed = parsePbinfoUrl(tab.url || "");

  if (!parsed) {
    problemDisplay.innerHTML = `Not a pbinfo problem page`;
    problemDisplay.className = "problem-value not-found";
    footerText.textContent = "Navigate to a pbinfo problem";
    statusDot.className = "footer-dot";
    return;
  }

  const { problemNumber, problemName } = parsed;
  problemDisplay.innerHTML = `#<span>${problemNumber}</span> — ${problemName.replace(/-/g, " ")}`;
  footerText.textContent = "Checking repository…";
  statusDot.className = "footer-dot";

  // Check on page load whether the solution exists
  let solutionExists = false;
  try {
    const checkResp = await fetch(
      `https://raw.githubusercontent.com/codulluiandrei/pbinfo/main/pbinfo-${problemNumber}/main.cpp`,
      { method: "HEAD" }
    );
    solutionExists = checkResp.ok;
  } catch (_) {
    solutionExists = false;
  }

  if (!solutionExists) {
    statusDot.className = "footer-dot"; // red
    footerText.textContent = "Solution not found";
    setStatus(`No solution for problem #${problemNumber} in the repository.`, "error");
    setBtnState("not-found");
    return;
  }

  statusDot.className = "footer-dot active";
  footerText.textContent = "Ready to solve";
  setBtnState("ready");

  solveBtn.addEventListener("click", async () => {
    clearStatus();
    setBtnState("loading");

    let solutionCode;
    try {
      solutionCode = await fetchSolution(problemNumber);
    } catch (err) {
      setBtnState("error");
      setStatus(`Could not fetch solution: ${err.message}`, "error");
      return;
    }

    setStatus(`Solution fetched (${solutionCode.length} chars). Injecting…`, "info");
    setBtnState("injecting");

    let result;
    try {
      result = await browser.tabs.sendMessage(tab.id, {
        type: "INJECT_SOLUTION",
        code: solutionCode,
      });
    } catch (err) {
      setBtnState("error");
      setStatus(
        `Could not communicate with the page. Try refreshing pbinfo and reopening the extension.\n\n${err.message}`,
        "error"
      );
      return;
    }

    if (result && result.success) {
      setBtnState("success");
      setStatus("Solution injected and submitted! ✓", "success");
      footerText.textContent = "Submitted successfully";
    } else {
      setBtnState("error");
      setStatus(result?.error || "Unknown error while injecting solution.", "error");
    }
  });
}

init();
