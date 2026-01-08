const DEFAULT_RULE = {
  id: "rule-default",
  name: "默认规则",
  socksHost: "127.0.0.1",
  socksPort: 1080,
  domains: [
    ".example.corp",
    ".example.internal",
    "git.example.internal"
  ]
};

const DEFAULT_SETTINGS = {
  enabled: false,
  forwardAll: false,
  socksHost: DEFAULT_RULE.socksHost,
  socksPort: DEFAULT_RULE.socksPort,
  domains: [...DEFAULT_RULE.domains],
  activeRuleId: DEFAULT_RULE.id,
  rules: [{ ...DEFAULT_RULE, domains: [...DEFAULT_RULE.domains] }]
};

/**
 * @param {any} raw
 * @param {number} index
 * @returns {{id:string,name:string,socksHost:string,socksPort:number,domains:string[]}}
 */
function normalizeRule(raw, index) {
  const fallbackId = index === 0 ? DEFAULT_RULE.id : `rule-fallback-${index}`;
  return {
    id: typeof raw?.id === "string" && raw.id ? raw.id : fallbackId,
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : `规则 ${index + 1}`,
    socksHost: typeof raw?.socksHost === "string" && raw.socksHost.trim()
      ? raw.socksHost.trim()
      : DEFAULT_RULE.socksHost,
    socksPort: Number.isInteger(raw?.socksPort) ? raw.socksPort : DEFAULT_RULE.socksPort,
    domains: Array.isArray(raw?.domains) && raw.domains.length
      ? raw.domains.map(String).map(s => s.trim()).filter(Boolean)
      : [...DEFAULT_RULE.domains]
  };
}

/**
 * @returns {Promise<{enabled:boolean,forwardAll:boolean,socksHost:string,socksPort:number,domains:string[],rules:any[],activeRuleId:string}>}
 */
async function loadSettings() {
  const stored = await chrome.storage.local.get();
  const enabled = typeof stored.enabled === "boolean" ? stored.enabled : DEFAULT_SETTINGS.enabled;
  const forwardAll = typeof stored.forwardAll === "boolean" ? stored.forwardAll : DEFAULT_SETTINGS.forwardAll;
  let rules = Array.isArray(stored.rules) ? stored.rules : [];
  if (!rules.length) {
    rules = [{
      ...DEFAULT_RULE,
      socksHost: typeof stored.socksHost === "string" && stored.socksHost.trim()
        ? stored.socksHost.trim()
        : DEFAULT_RULE.socksHost,
      socksPort: Number.isInteger(stored.socksPort) ? stored.socksPort : DEFAULT_RULE.socksPort,
      domains: Array.isArray(stored.domains) && stored.domains.length
        ? stored.domains.map(String).map(s => s.trim()).filter(Boolean)
        : [...DEFAULT_RULE.domains]
    }];
  }
  const normalized = rules.map(normalizeRule);
  const activeRuleId = typeof stored.activeRuleId === "string" && normalized.some(rule => rule.id === stored.activeRuleId)
    ? stored.activeRuleId
    : normalized[0].id;
  const activeRule = normalized.find(rule => rule.id === activeRuleId) || normalized[0];
  return {
    enabled,
    forwardAll,
    socksHost: activeRule.socksHost,
    socksPort: Number.isInteger(activeRule.socksPort) ? activeRule.socksPort : DEFAULT_RULE.socksPort,
    domains: Array.isArray(activeRule.domains) ? activeRule.domains : [...DEFAULT_RULE.domains],
    rules: normalized,
    activeRuleId
  };
}

function generatePac(settings) {
  const proxy = `SOCKS5 ${settings.socksHost}:${settings.socksPort}; SOCKS ${settings.socksHost}:${settings.socksPort}; DIRECT`;
  if (settings.forwardAll) {
    return `
      function FindProxyForURL(url, host) {
        return "${proxy}";
      }
    `;
  }
  const conditions = (settings.domains || [])
    .map(d => (d || "").trim())
    .filter(Boolean)
    .map(d => d.startsWith(".") ? `dnsDomainIs(host, "${d}")` : `shExpMatch(host, "${d}")`)
    .join(" || ") || "false";
  return `
    function FindProxyForURL(url, host) {
      if (${conditions}) {
        return "${proxy}";
      }
      return "DIRECT";
    }
  `;
}

async function applyProxyFromSettings() {
  const settings = await loadSettings();
  if (settings.enabled) {
    const pacData = generatePac(settings);
    await chrome.proxy.settings.set({
      value: { mode: "pac_script", pacScript: { data: pacData } },
      scope: "regular"
    });
  } else {
    await chrome.proxy.settings.set({ value: { mode: "direct" }, scope: "regular" });
  }
}

async function enableProxy() {
  const settings = await loadSettings();
  const pacData = generatePac(settings);
  await chrome.proxy.settings.set({
    value: { mode: "pac_script", pacScript: { data: pacData } },
    scope: "regular"
  });
  await chrome.storage.local.set({ enabled: true });
}

async function disableProxy() {
  await chrome.proxy.settings.set({ value: { mode: "direct" }, scope: "regular" });
  await chrome.storage.local.set({ enabled: false });
}

async function toggle() {
  const { enabled } = await chrome.storage.local.get("enabled");
  if (enabled) await disableProxy(); else await enableProxy();
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get();
  const init = {};
  if (typeof existing.enabled !== "boolean") init.enabled = DEFAULT_SETTINGS.enabled;
  if (typeof existing.forwardAll !== "boolean") init.forwardAll = DEFAULT_SETTINGS.forwardAll;
  const normalized = await loadSettings();
  if (!Array.isArray(existing.rules) || !existing.rules.length) {
    init.rules = normalized.rules;
  }
  if (typeof existing.activeRuleId !== "string" || !normalized.rules.some(rule => rule.id === existing.activeRuleId)) {
    init.activeRuleId = normalized.activeRuleId;
  }
  if (!existing.socksHost) init.socksHost = normalized.socksHost;
  if (!Number.isInteger(existing.socksPort)) init.socksPort = normalized.socksPort;
  if (!Array.isArray(existing.domains)) init.domains = normalized.domains;
  if (Object.keys(init).length) await chrome.storage.local.set(init);
  await applyProxyFromSettings();
});

// 使用 default_popup 处理图标点击的 UI，不再监听 action.onClicked

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  if (Object.keys(changes).some(k => ["enabled", "forwardAll", "socksHost", "socksPort", "domains", "rules", "activeRuleId"].includes(k))) {
    await applyProxyFromSettings();
  }
});
