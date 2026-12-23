async function runAiScan(industry = "Website") {
  const urlInput = document.getElementById("site-url");
  const btn = document.getElementById("scan-btn");
  const resultBox = document.getElementById("result-box");

  if (!urlInput.value.trim()) {
    alert("Please enter your website URL (e.g., example.com)");
    return;
  }

  btn.disabled = true;
  btn.innerText = "Scanning Live Site & Building llms.txt...";
  resultBox.style.display = "none";

  try {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlInput.value.trim(), industry })
    });
    const data = await res.json();

    if (data.error) {
      alert(data.error);
      return;
    }

    document.getElementById("score-value").innerText = data.score;
    document.getElementById("score-summary").innerText = data.summary;
    document.getElementById("llms-output").value = data.llmsTxt;
    document.getElementById("robots-output").value = data.robotsTxt;
    resultBox.style.display = "block";
  } catch (e) {
    alert("Scan failed. Check the URL and try again.");
  } finally {
    btn.disabled = false;
    btn.innerText = "Scan & Generate llms.txt";
  }
}

function downloadFile(textareaId, filename) {
  const text = document.getElementById(textareaId).value;
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function copyBox(textareaId, btnId) {
  const box = document.getElementById(textareaId);
  box.select();
  navigator.clipboard.writeText(box.value);
  const btn = document.getElementById(btnId);
  const orig = btn.innerText;
  btn.innerText = "Copied!";
  setTimeout(() => (btn.innerText = orig), 2000);
}
