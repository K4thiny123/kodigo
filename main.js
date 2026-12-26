const STORAGE_KEY = "kodigo.talaan.v1";
const TEMPLATE_KEY = "kodigo.template.v1";
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const GMAIL_RE = /^[a-z0-9._%+-]+@gmail\.com$/i;

const els = {
  template: document.getElementById("template"),
  presets: [...document.querySelectorAll(".chip")],
  reroll: document.getElementById("reroll"),
  generated: document.getElementById("generated-number"),
  gmail: document.getElementById("gmail"),
  status: document.getElementById("gmail-status"),
  result: document.getElementById("result"),
  stamp: document.getElementById("stamp"),
  code: document.getElementById("code"),
  copy: document.getElementById("copy-code"),
  note: document.getElementById("result-note"),
  body: document.getElementById("history-body"),
  empty: document.getElementById("empty"),
  count: document.getElementById("nav-count"),
  export: document.getElementById("export"),
  clear: document.getElementById("clear"),
  toast: document.getElementById("toast"),
};

let currentNumber = "";
let currentCode = "";
let history = loadHistory();
let saveTimer = null;
let toastTimer = null;

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    toast("Hindi ma-save ang talaan (punong storage)");
  }
  renderHistory();
}

function randomChar(set) {
  return set[Math.floor(Math.random() * set.length)];
}

function dateParts() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return {
    YYYY: String(d.getFullYear()),
    YY: String(d.getFullYear()).slice(-2),
    MM: pad(d.getMonth() + 1),
    DD: pad(d.getDate()),
  };
}

function generateNumber(pattern) {
  const source = pattern.trim() || "REF-####";
  const parts = dateParts();
  const digits = "0123456789";
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const alnum = digits + letters;
  let out = "";

  for (let i = 0; i < source.length; i++) {
    const three = source.slice(i, i + 4);
    const two = source.slice(i, i + 2);
    if (parts[three]) {
      out += parts[three];
      i += 3;
      continue;
    }
    if (parts[two]) {
      out += parts[two];
      i += 1;
      continue;
    }
    const ch = source[i];
    if (ch === "#") out += randomChar(digits);
    else if (ch === "A") out += randomChar(letters);
    else if (ch === "X") out += randomChar(alnum);
    else out += ch;
  }
  return out;
}

function makeCode(number, gmail) {
  const text = `${number}|${gmail.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let chars = "";
  let seed = hash >>> 0;
  for (let i = 0; i < 8; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    chars += ALPHABET[seed % ALPHABET.length];
  }
  return `K-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

function setStatus(message, kind = "") {
  els.status.textContent = message;
  els.status.className = "status" + (kind ? ` ${kind}` : "");
}

function hideCode() {
  currentCode = "";
  els.code.textContent = "———— ————";
  els.stamp.textContent = "HINTAY";
  els.stamp.className = "stamp";
  els.result.classList.remove("ready");
  els.copy.disabled = true;
  els.note.textContent = "Ang code ay nakatali sa number at sa Gmail na ginamit.";
}

function showCode(code) {
  currentCode = code;
  els.code.textContent = code;
  els.stamp.textContent = "READY";
  els.stamp.className = "stamp ready";
  els.result.classList.add("ready");
  els.copy.disabled = false;
  els.note.textContent = `Nakatali sa ${currentNumber} · ${els.gmail.value.trim()}`;
}

function recordCode(number, gmail, code) {
  if (history.some((entry) => entry.code === code)) return;
  history.unshift({
    code,
    number,
    gmail: gmail.trim(),
    time: new Date().toLocaleString("tl-PH", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    }),
  });
  saveHistory();
}

function updateGmail() {
  clearTimeout(saveTimer);
  const gmail = els.gmail.value.trim();
  els.gmail.removeAttribute("aria-invalid");

  if (!gmail) {
    setStatus("Ilagay ang Gmail para lumabas ang code.");
    hideCode();
    return;
  }
  if (!GMAIL_RE.test(gmail)) {
    els.gmail.setAttribute("aria-invalid", "true");
    setStatus("Gamitin ang tamang Gmail address (hal. pangalan@gmail.com).", "error");
    hideCode();
    return;
  }

  const code = makeCode(currentNumber, gmail);
  showCode(code);
  setStatus("Ginamit ang Gmail — handa na ang reference code.", "ok");
  saveTimer = setTimeout(() => recordCode(currentNumber, gmail, code), 450);
}

function regenerate() {
  currentNumber = generateNumber(els.template.value);
  els.generated.textContent = currentNumber;
  updateGmail();
}

function syncPresets() {
  els.presets.forEach((chip) => {
    chip.setAttribute("aria-pressed", chip.dataset.template === els.template.value.trim());
  });
}

function renderHistory() {
  els.count.textContent = String(history.length);
  els.body.textContent = "";
  els.empty.hidden = history.length > 0;
  els.export.disabled = history.length === 0;
  els.clear.disabled = history.length === 0;

  history.forEach((entry) => {
    const tr = document.createElement("tr");
    const code = document.createElement("td");
    code.className = "mono";
    code.textContent = entry.code;

    const number = document.createElement("td");
    number.className = "mono";
    number.textContent = entry.number;

    const gmail = document.createElement("td");
    gmail.textContent = entry.gmail;

    const time = document.createElement("td");
    time.className = "time";
    time.textContent = entry.time;

    const action = document.createElement("td");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-ghost row-copy";
    btn.textContent = "Kopya";
    btn.addEventListener("click", () => copyText(entry.code));
    action.appendChild(btn);

    tr.append(code, number, gmail, time, action);
    els.body.appendChild(tr);
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Nakopya: " + text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    toast("Nakopya: " + text);
  }
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2200);
}

els.presets.forEach((chip) => {
  chip.addEventListener("click", () => {
    els.template.value = chip.dataset.template;
    try { localStorage.setItem(TEMPLATE_KEY, els.template.value); } catch {}
    syncPresets();
    regenerate();
  });
});

els.template.addEventListener("input", () => {
  try { localStorage.setItem(TEMPLATE_KEY, els.template.value); } catch {}
  syncPresets();
  regenerate();
});

els.reroll.addEventListener("click", regenerate);
els.gmail.addEventListener("input", updateGmail);
els.copy.addEventListener("click", () => currentCode && copyText(currentCode));

els.export.addEventListener("click", () => {
  const rows = [["code", "number", "gmail", "time"], ...history.map((e) => [e.code, e.number, e.gmail, e.time])];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "kodigo-talaan.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast("Na-download ang CSV");
});

els.clear.addEventListener("click", () => {
  if (history.length && confirm("Burahin lahat ng naitalang code?")) {
    history = [];
    saveHistory();
    toast("Na-clear ang talaan");
  }
});

try {
  const saved = localStorage.getItem(TEMPLATE_KEY);
  if (saved) els.template.value = saved;
} catch {}

syncPresets();
currentNumber = generateNumber(els.template.value);
els.generated.textContent = currentNumber;
hideCode();
renderHistory();
