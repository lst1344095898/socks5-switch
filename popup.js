const DEFAULT_RULE = {
  id: "rule-default",
  name: "默认规则",
  socksHost: "127.0.0.1",
  socksPort: 1080,
  domains: [".example.corp", ".example.internal", "git.example.internal"]
};

/**
 * @param {{id:string,name:string,socksHost:string,socksPort:number,domains:string[]}} rule
 * @returns {{id:string,name:string,socksHost:string,socksPort:number,domains:string[]}}
 */
function cloneRule(rule) {
  return {
    id: rule.id,
    name: rule.name,
    socksHost: rule.socksHost,
    socksPort: rule.socksPort,
    domains: [...rule.domains]
  };
}

const DEFAULT_STATE = {
  enabled: false,
  forwardAll: false,
  activeRuleId: DEFAULT_RULE.id,
  rules: [cloneRule(DEFAULT_RULE)]
};

let state = {
  enabled: DEFAULT_STATE.enabled,
  forwardAll: DEFAULT_STATE.forwardAll,
  activeRuleId: DEFAULT_STATE.activeRuleId,
  rules: DEFAULT_STATE.rules.map(cloneRule)
};

/**
 * @param {string} text
 * @returns {string[]}
 */
function linesToArray(text) {
  return (text || "")
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * @param {string[]} arr
 * @returns {string}
 */
function arrayToLines(arr) {
  return (arr || []).join("\n");
}

/**
 * @returns {string}
 */
function createRuleId() {
  return `rule-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
}

/**
 * @param {any} raw
 * @param {number} index
 * @returns {{id:string,name:string,socksHost:string,socksPort:number,domains:string[]}}
 */
function sanitizeRule(raw, index) {
  const fallbackId = index === 0 ? DEFAULT_RULE.id : createRuleId();
  return {
    id: typeof raw?.id === "string" && raw.id ? raw.id : fallbackId,
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : `规则 ${index + 1}`,
    socksHost: typeof raw?.socksHost === "string" && raw.socksHost.trim()
      ? raw.socksHost.trim()
      : DEFAULT_RULE.socksHost,
    socksPort: Number.isInteger(raw?.socksPort) ? raw.socksPort : DEFAULT_RULE.socksPort,
    domains: Array.isArray(raw?.domains) && raw.domains.length
      ? raw.domains.map(String).filter(Boolean)
      : [...DEFAULT_RULE.domains]
  };
}

/**
 * @param {any} stored
 * @returns {{enabled:boolean,forwardAll:boolean,activeRuleId:string,rules:ReturnType<typeof sanitizeRule>[]}}
 */
function buildStateFromStorage(stored) {
  const enabled = typeof stored.enabled === "boolean" ? stored.enabled : DEFAULT_STATE.enabled;
  const forwardAll = typeof stored.forwardAll === "boolean" ? stored.forwardAll : DEFAULT_STATE.forwardAll;
  let rules = Array.isArray(stored.rules) ? stored.rules : [];
  if (!rules.length) {
    rules = [{
      ...cloneRule(DEFAULT_RULE),
      socksHost: typeof stored.socksHost === "string" && stored.socksHost.trim()
        ? stored.socksHost.trim()
        : DEFAULT_RULE.socksHost,
      socksPort: Number.isInteger(stored.socksPort) ? stored.socksPort : DEFAULT_RULE.socksPort,
      domains: Array.isArray(stored.domains) && stored.domains.length
        ? stored.domains.map(String).filter(Boolean)
        : [...DEFAULT_RULE.domains]
    }];
  }
  const normalized = rules.map(sanitizeRule);
  const currentId = typeof stored.activeRuleId === "string" && normalized.some(r => r.id === stored.activeRuleId)
    ? stored.activeRuleId
    : normalized[0].id;
  return { enabled, forwardAll, activeRuleId: currentId, rules: normalized };
}

/**
 * @returns {void}
 */
function closeRuleDropdown() {
  const wrapper = document.getElementById("ruleSelect");
  if (wrapper) {
    wrapper.classList.remove("custom-select--open");
  }
}

/**
 * @returns {void}
 */
function toggleRuleDropdown() {
  const wrapper = document.getElementById("ruleSelect");
  if (wrapper) {
    wrapper.classList.toggle("custom-select--open");
  }
}

/**
 * @returns {{wrapper:HTMLElement|null,label:HTMLElement|null,list:HTMLElement|null}}
 */
function getRuleSelectElements() {
  return {
    wrapper: document.getElementById("ruleSelect"),
    label: document.getElementById("ruleSelectLabel"),
    list: document.getElementById("ruleSelectList")
  };
}

/**
 * @returns {void}
 */
function renderRulesOptions() {
  const { label, list } = getRuleSelectElements();
  if (!list || !label) {
    return;
  }
  list.innerHTML = "";
  const active = state.rules.find(rule => rule.id === state.activeRuleId) || state.rules[0];
  if (active) {
    state.activeRuleId = active.id;
    label.textContent = active.name;
  } else {
    label.textContent = "未命名规则";
  }
  state.rules.forEach(rule => {
    const item = document.createElement("li");
    item.className = "custom-select__item";
    if (rule.id === state.activeRuleId) {
      item.classList.add("is-active");
    }
    item.dataset.id = rule.id;
    item.textContent = rule.name;
    list.appendChild(item);
  });
}

/**
 * @returns {void}
 */
function renderActiveRuleDetails() {
  const active = state.rules.find(rule => rule.id === state.activeRuleId) || state.rules[0];
  if (!active) {
    return;
  }
  document.getElementById("host").value = active.socksHost || "";
  document.getElementById("port").value = active.socksPort || "";
  document.getElementById("domains").value = arrayToLines(active.domains);
}

/**
 * @returns {void}
 */
function syncToggle() {
  const toggleInput = document.getElementById("enabled");
  const toggleWrapper = toggleInput?.closest(".switch");
  if (toggleInput) {
    toggleInput.checked = state.enabled;
  }
  if (toggleWrapper) {
    toggleWrapper.classList.toggle("switch--on", Boolean(state.enabled));
  }
}

/**
 * @returns {void}
 */
function syncForwardToggle() {
  const forwardInput = document.getElementById("forwardAll");
  const forwardWrapper = forwardInput?.closest(".switch");
  if (forwardInput) {
    forwardInput.checked = state.forwardAll;
  }
  if (forwardWrapper) {
    forwardWrapper.classList.toggle("switch--on", Boolean(state.forwardAll));
  }
}

/**
 * @returns {{socksHost:string,socksPort:number,domains:string[]}}
 */
function collectFormPayload() {
  const socksHost = document.getElementById("host").value.trim() || DEFAULT_RULE.socksHost;
  const portRaw = parseInt(document.getElementById("port").value, 10);
  const socksPort = Number.isInteger(portRaw) ? portRaw : DEFAULT_RULE.socksPort;
  const domains = linesToArray(document.getElementById("domains").value);
  return { socksHost, socksPort, domains: domains.length ? domains : [...DEFAULT_RULE.domains] };
}

/**
 * @param {string} message
 * @returns {void}
 */
function flashSaveButton(message) {
  const btn = document.getElementById("save");
  const previous = btn.textContent;
  btn.textContent = message;
  setTimeout(() => {
    btn.textContent = previous;
  }, 1100);
}

/**
 * @returns {Promise<void>}
 */
async function load() {
  const stored = await chrome.storage.local.get();
  state = buildStateFromStorage(stored);
  syncToggle();
  syncForwardToggle();
  renderRulesOptions();
  renderActiveRuleDetails();
}

/**
 * @returns {Promise<void>}
 */
async function save() {
  const active = state.rules.find(rule => rule.id === state.activeRuleId);
  if (!active) {
    flashSaveButton("保存失败");
    return;
  }
  const payload = collectFormPayload();
  active.socksHost = payload.socksHost;
  active.socksPort = payload.socksPort;
  active.domains = payload.domains;

  await chrome.storage.local.set({
    activeRuleId: state.activeRuleId,
    rules: state.rules,
    forwardAll: state.forwardAll,
    socksHost: active.socksHost,
    socksPort: active.socksPort,
    domains: active.domains
  });
  flashSaveButton("已保存");
}

/**
 * @returns {void}
 */
function resetSamples() {
  document.getElementById("domains").value = arrayToLines([...DEFAULT_RULE.domains]);
}

/**
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleRuleToggleClick(event) {
  event.stopPropagation();
  renderRulesOptions();
  toggleRuleDropdown();
}

/**
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleRuleListClick(event) {
  const target = event.target.closest(".custom-select__item");
  if (!target) {
    return;
  }
  event.stopPropagation();
  const ruleId = target.dataset.id;
  if (!ruleId) {
    return;
  }
  state.activeRuleId = ruleId;
  renderRulesOptions();
  renderActiveRuleDetails();
  closeRuleDropdown();
}

/**
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleRuleSelectOutside(event) {
  const { wrapper } = getRuleSelectElements();
  if (!wrapper) {
    return;
  }
  if (!wrapper.contains(event.target)) {
    closeRuleDropdown();
  }
}

/**
 * @returns {void}
 */
function handleAddRule() {
  const name = prompt("请输入新规则名称", `规则 ${state.rules.length + 1}`);
  if (!name) {
    return;
  }
  const id = createRuleId();
  const base = collectFormPayload();
  const rule = {
    id,
    name: name.trim(),
    socksHost: base.socksHost,
    socksPort: base.socksPort,
    domains: [...base.domains]
  };
  state.rules.push(rule);
  state.activeRuleId = id;
  renderRulesOptions();
  renderActiveRuleDetails();
  closeRuleDropdown();
}

/**
 * @returns {void}
 */
function handleRenameRule() {
  const active = state.rules.find(rule => rule.id === state.activeRuleId);
  if (!active) {
    return;
  }
  const name = prompt("请输入新的规则名称", active.name);
  if (!name || name.trim() === active.name) {
    return;
  }
  active.name = name.trim();
  renderRulesOptions();
  closeRuleDropdown();
}

/**
 * @returns {void}
 */
function handleDeleteRule() {
  if (state.rules.length <= 1) {
    alert("至少保留一套规则。");
    return;
  }
  const active = state.rules.find(rule => rule.id === state.activeRuleId);
  if (!active) {
    return;
  }
  const confirmed = confirm(`确定删除规则「${active.name}」吗？此操作不可撤销。`);
  if (!confirmed) {
    return;
  }
  state.rules = state.rules.filter(rule => rule.id !== active.id);
  state.activeRuleId = state.rules[0].id;
  renderRulesOptions();
  renderActiveRuleDetails();
  closeRuleDropdown();
}

window.addEventListener("DOMContentLoaded", () => {
  load();
  document.getElementById("enabled").addEventListener("change", async event => {
    state.enabled = event.target.checked;
    const toggleWrapper = event.target.closest(".switch");
    if (toggleWrapper) {
      toggleWrapper.classList.toggle("switch--on", state.enabled);
    }
    await chrome.storage.local.set({ enabled: state.enabled });
  });
  document.getElementById("forwardAll").addEventListener("change", async event => {
    state.forwardAll = event.target.checked;
    const wrapper = event.target.closest(".switch");
    if (wrapper) {
      wrapper.classList.toggle("switch--on", state.forwardAll);
    }
    await chrome.storage.local.set({ forwardAll: state.forwardAll });
  });
  document.getElementById("ruleSelectToggle").addEventListener("click", handleRuleToggleClick);
  document.getElementById("ruleSelectList").addEventListener("click", handleRuleListClick);
  document.addEventListener("click", handleRuleSelectOutside);
  document.getElementById("addRule").addEventListener("click", handleAddRule);
  document.getElementById("renameRule").addEventListener("click", handleRenameRule);
  document.getElementById("deleteRule").addEventListener("click", handleDeleteRule);
  document.getElementById("save").addEventListener("click", save);
  document.getElementById("reset").addEventListener("click", resetSamples);
  document.getElementById("openRuleDetails").addEventListener("click", () => {
    const target = chrome.runtime.getURL("rules-editor.html");
    window.open(target, "rulesEditor", "width=520,height=640,resizable=yes");
  });
});
