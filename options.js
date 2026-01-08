const DEFAULTS = {
  enabled: false,
  forwardAll: false,
  socksHost: "127.0.0.1",
  socksPort: 1080,
  domains: [
    ".example.corp",
    ".example.internal",
    "git.example.internal"
  ]
};

function linesToArray(text) {
  return (text || "")
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
}

function arrayToLines(arr) {
  return (arr || []).join("\n");
}

async function load() {
  const stored = await chrome.storage.local.get();
  const enabled = typeof stored.enabled === "boolean" ? stored.enabled : DEFAULTS.enabled;
  const forwardAll = typeof stored.forwardAll === "boolean" ? stored.forwardAll : DEFAULTS.forwardAll;
  const socksHost = stored.socksHost || DEFAULTS.socksHost;
  const socksPort = Number.isInteger(stored.socksPort) ? stored.socksPort : DEFAULTS.socksPort;
  const domains = Array.isArray(stored.domains) ? stored.domains : DEFAULTS.domains;

  document.getElementById("enabled").checked = enabled;
  document.getElementById("forwardAll").checked = forwardAll;
  document.getElementById("host").value = socksHost;
  document.getElementById("port").value = socksPort;
  document.getElementById("domains").value = arrayToLines(domains);
}

async function save() {
  const enabled = document.getElementById("enabled").checked;
  const forwardAll = document.getElementById("forwardAll").checked;
  const socksHost = document.getElementById("host").value.trim() || DEFAULTS.socksHost;
  const socksPort = parseInt(document.getElementById("port").value, 10) || DEFAULTS.socksPort;
  const domains = linesToArray(document.getElementById("domains").value);

  await chrome.storage.local.set({ enabled, forwardAll, socksHost, socksPort, domains });
  // 背景页监听 storage 变更会自动应用，无需显式消息
  const btn = document.getElementById("save");
  const old = btn.textContent;
  btn.textContent = "已保存";
  setTimeout(() => (btn.textContent = old), 1200);
}

function resetSamples() {
  document.getElementById("domains").value = arrayToLines(DEFAULTS.domains);
}

window.addEventListener("DOMContentLoaded", () => {
  load();
  document.getElementById("save").addEventListener("click", save);
  document.getElementById("reset").addEventListener("click", resetSamples);
});
