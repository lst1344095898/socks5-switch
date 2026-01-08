const DEFAULT_RULE = {
  id: "rule-default",
  name: "默认规则",
  domains: [".example.corp", ".example.internal", "git.example.internal"]
};

const state = {
  activeRuleId: null,
  ruleName: "",
  domains: []
};

/**
 * @param {string} text
 * @returns {string[]}
 */
function linesToArray(text) {
  return (text || "")
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(line => line.length > 0);
}

/**
 * @param {string[]} arr
 * @returns {string}
 */
function arrayToLines(arr) {
  return (arr || []).join("\n");
}

/**
 * @param {any} raw
 * @param {number} index
 * @returns {{id:string,name:string,domains:string[]}}
 */
function sanitizeRule(raw, index) {
  const fallbackId = index === 0 ? DEFAULT_RULE.id : `rule-${index}`;
  return {
    id: typeof raw?.id === "string" && raw.id ? raw.id : fallbackId,
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : `规则 ${index + 1}`,
    domains: Array.isArray(raw?.domains) ? raw.domains.map(String).map(s => s.trim()).filter(Boolean) : []
  };
}

async function loadRuleDomains() {
  const stored = await chrome.storage.local.get();
  let rules = Array.isArray(stored.rules) ? stored.rules : [];
  if (!rules.length) {
    rules = [{ ...DEFAULT_RULE, domains: [...DEFAULT_RULE.domains] }];
  }
  const normalized = rules.map(sanitizeRule);
  let activeId = typeof stored.activeRuleId === "string" && normalized.some(rule => rule.id === stored.activeRuleId)
    ? stored.activeRuleId
    : normalized[0].id;
  let activeRule = normalized.find(rule => rule.id === activeId);
  if (!activeRule) {
    activeRule = normalized[0];
    activeId = activeRule.id;
  }
  state.activeRuleId = activeId;
  state.ruleName = activeRule.name;
  state.domains = activeRule.domains;
  document.getElementById("ruleMeta").textContent = `当前规则：${state.ruleName}`;
  document.getElementById("rulesTextarea").value = arrayToLines(state.domains);
}

async function saveDomains() {
  const textarea = document.getElementById("rulesTextarea");
  const saveBtn = document.getElementById("saveBtn");
  const nextDomains = linesToArray(textarea.value);
  const stored = await chrome.storage.local.get();
  const rules = Array.isArray(stored.rules) ? [...stored.rules] : [];
  const index = rules.findIndex(rule => rule.id === state.activeRuleId);

  if (index === -1) {
    rules.push({
      ...DEFAULT_RULE,
      id: state.activeRuleId || DEFAULT_RULE.id,
      name: state.ruleName || DEFAULT_RULE.name,
      domains: nextDomains
    });
  } else {
    rules[index] = {
      ...rules[index],
      domains: nextDomains
    };
  }
  await chrome.storage.local.set({
    rules,
    domains: nextDomains,
    activeRuleId: state.activeRuleId
  });
  const original = saveBtn.textContent;
  saveBtn.textContent = "已保存";
  setTimeout(() => {
    saveBtn.textContent = original;
  }, 1200);
}

window.addEventListener("DOMContentLoaded", () => {
  loadRuleDomains();
  document.getElementById("saveBtn").addEventListener("click", saveDomains);
  document.getElementById("cancelBtn").addEventListener("click", () => window.close());
});
