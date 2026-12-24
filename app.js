const defaultLines = new Array(
  "Of Man's first disobedience, and the fruit",
  "Of that forbidden tree whose mortal taste",
  "Brought death into the World, and all our woe,",
  "With loss of Eden, till one greater Man",
  "Restore us, and regain the blissful seat,",
  "Sing, Heavenly Muse, that, on the secret top",
  "Of Oreb, or of Sinai, didst inspire",
  "That shepherd who first taught the chosen seed",
  "In the beginning how the heavens and earth",
  "Rose out of Chaos: or, if Sion hill",
  "Delight thee more, and Siloa's brook that flowed",
  "Fast by the oracle of God, I thence",
  "Invoke thy aid to my adventurous song,",
  "That with no middle flight intends to soar",
  "Above the Aonian mount, while it pursues",
  "Things unattempted yet in prose or rhyme.",
  "And chiefly Thou, O Spirit, that dost prefer",
  "Before all temples the upright heart and pure,",
  "Instruct me, for Thou know'st; Thou from the first",
  "Wast present, and, with mighty wings outspread,",
  "Dove-like sat'st brooding on the vast Abyss,",
  "And mad'st it pregnant: what in me is dark",
  "Illumine, what is low raise and support;",
  "That, to the highth of this great argument,",
  "I may assert Eternal Providence,",
  "And justify the ways of God to men."
);

const defaultData = { "Book I (冒頭26行)": defaultLines };
const hasFull = (typeof FULL_PARADISE_LOST !== "undefined" && FULL_PARADISE_LOST && Object.keys(FULL_PARADISE_LOST).length > 0);
const bookData = hasFull ? FULL_PARADISE_LOST : defaultData;
let currentBook = Object.keys(bookData).at(0);
let currentLineIndex = 0;

window.onload = function() {
  const savedKey = localStorage.getItem("kunpujuku_gemini_key");
  if (savedKey) document.getElementById("api-key-input").value = savedKey;
  const select = document.getElementById("book-select");
  Object.keys(bookData).forEach(function(bookName) {
    const opt = document.createElement("option");
    opt.value = bookName;
    opt.innerText = bookName + "（全" + bookData[bookName].length + "行）";
    select.appendChild(opt);
  });
  updateVocabCount();
  renderBook();
};

function saveApiKey() {
  const key = document.getElementById("api-key-input").value.trim();
  if (!key) return alert("APIキーを入力してください。");
  localStorage.setItem("kunpujuku_gemini_key", key);
  alert("APIキーをこの端末に保存しました！");
}

function clearApiKey() {
  if (!localStorage.getItem("kunpujuku_gemini_key") && !document.getElementById("api-key-input").value) {
    return alert("保存されているAPIキーはありません。");
  }
  if (confirm("この端末に保存されたAPIキーを削除しますか？")) {
    localStorage.removeItem("kunpujuku_gemini_key");
    document.getElementById("api-key-input").value = "";
    alert("APIキーを削除しました。");
  }
}

function changeBook() {
  currentBook = document.getElementById("book-select").value;
  renderBook();
}

function renderBook() {
  const lines = bookData[currentBook];
  const bookmark = JSON.parse(localStorage.getItem("kunpujuku_bookmark") || "null");
  const container = document.getElementById("reader-container");
  let html = '<h2 class="book-title">' + currentBook + '</h2>';
  lines.forEach(function(text, idx) {
    const isBm = (bookmark && bookmark.book === currentBook && bookmark.line === idx) ? "bookmarked" : "";
    html += '<div class="poem-line ' + isBm + '" id="line-' + idx + '" onclick="selectLine(' + idx + ')"><div class="line-num">' + (idx + 1) + '</div><div class="line-text">' + text + '</div></div>';
  });
  container.innerHTML = html;
}

function formatMarkdown(text) {
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/^### (.*$)/gm, "<h3>$1</h3>")
    .replace(/^## (.*$)/gm, "<h3>$1</h3>")
    .replace(/^---$/gm, "<hr>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/^\* (.*$)/gm, "・$1")
    .replace(/\n/g, "<br>");
}

function getCacheKey(book, idx) {
  return book + "::" + idx;
}

function getCacheStore() {
  try {
    return JSON.parse(localStorage.getItem("kunpujuku_ai_cache") || "{}");
  } catch (e) {
    return {};
  }
}

function saveToCache(book, idx, text) {
  const store = getCacheStore();
  const key = getCacheKey(book, idx);
  delete store[key];
  store[key] = text;
  const keys = Object.keys(store);
  if (keys.length > 100) {
    delete store[keys[0]];
  }
  try {
    localStorage.setItem("kunpujuku_ai_cache", JSON.stringify(store));
  } catch (e) {}
}

function renderAiResponse(rawText, isCached) {
  const resDiv = document.getElementById("ai-response");
  const htmlContent = formatMarkdown(rawText);
  const badgeHtml = isCached
    ? '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; color:#666; background:#f4f1ea; padding:4px 8px; border-radius:4px; margin-bottom:10px;"><span>⚡ 保存済みの解説を表示中（通信ゼロ）</span><button onclick="selectLine(' + currentLineIndex + ', true)" style="background:none; border:1px solid #b08d57; color:#8c6d3f; border-radius:4px; padding:2px 6px; font-size:0.72rem; cursor:pointer;">🔄 再生成</button></div>'
    : "";
  resDiv.innerHTML = badgeHtml + htmlContent;
}

function selectLine(idx, forceRefresh) {
  closeDrawers();
  document.getElementById("line-" + idx).classList.add("active");
  currentLineIndex = idx;
  const lines = bookData[currentBook];
  const targetLine = lines.at(idx);
  const context = lines.slice(Math.max(0, idx - 2), Math.min(lines.length, idx + 3)).join("\n");
  document.getElementById("drawer-title").innerText = currentBook + " - 第" + (idx + 1) + "行";
  document.getElementById("selected-quote").innerText = targetLine;
  document.getElementById("ai-drawer").style.display = "flex";

  const proto = "https" + String.fromCharCode(58, 47, 47);
  const bskyHost = "bsky" + String.fromCharCode(46) + "app";
  const shareText = encodeURIComponent('"' + targetLine + '"\n― Milton, Paradise Lost (' + currentBook + ', Line ' + (idx + 1) + ')\n#薫風塾 #失楽園');
  document.getElementById("bsky-link").href = proto + bskyHost + "/intent/compose?text=" + shareText;

  if (!forceRefresh) {
    const store = getCacheStore();
    const cachedText = store[getCacheKey(currentBook, idx)];
    if (cachedText) {
      renderAiResponse(cachedText, true);
      return;
    }
  }

  const prompt = "あなたは英文学の専門講師です。ミルトン『失楽園』" + currentBook + " 第" + (idx + 1) + "行目を日本の学習者向けに解説してください。挨拶などの前置きは省き、すぐ本題から書いてください。\n【対象行】" + targetLine + "\n【前後文脈】\n" + context + "\n\n以下の3点を簡潔にまとめてください：\n1.【日本語訳】自然な訳と構文のポイント\n2.【重要語彙・古語】押さえるべき単語の意味\n3.【神話・聖書の背景】固有名詞や隠喩の解説";
  callGemini(prompt, { book: currentBook, idx: idx });
}

function askCustomQuestion() {
  const q = document.getElementById("custom-question").value.trim();
  if (!q) return;
  const targetLine = bookData[currentBook].at(currentLineIndex);
  document.getElementById("custom-question").value = "";
  callGemini("『失楽園』" + currentBook + " 第" + (currentLineIndex + 1) + "行「" + targetLine + "」についての質問です。前置きは省き簡潔に答えてください：\n" + q, null);
}

async function callGemini(promptText, cacheTarget) {
  const apiKey = localStorage.getItem("kunpujuku_gemini_key");
  const resDiv = document.getElementById("ai-response");
  if (!apiKey) {
    resDiv.innerHTML = '⚠️ 上部の欄に「Gemini APIキー」を保存すると、ここにAIの解説が表示されます。<br><br><button class="btn btn-outline" onclick="openGuideDrawer()">🔑 APIキーの取得方法を見る</button>';
    return;
  }
  resDiv.innerText = "AIが原書を読み解いています...";
  try {
    const proto = "https" + String.fromCharCode(58, 47, 47);
    const apiHost = "generativelanguage" + String.fromCharCode(46) + "googleapis" + String.fromCharCode(46) + "com";
    const endpoint = proto + apiHost + "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + apiKey;
    const payload = { contents: new Array({ parts: new Array({ text: promptText }) }) };
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.error) {
      resDiv.innerText = "エラー: " + data.error.message;
      return;
    }
    const rawText = data.candidates.at(0).content.parts.at(0).text;
    if (cacheTarget) {
      saveToCache(cacheTarget.book, cacheTarget.idx, rawText);
    }
    renderAiResponse(rawText, false);
  } catch (e) {
    resDiv.innerText = "通信エラーが発生しました。ネットワークやAPIキーを確認してください。";
  }
}

function setBookmark() {
  localStorage.setItem("kunpujuku_bookmark", JSON.stringify({ book: currentBook, line: currentLineIndex }));
  renderBook();
  alert(currentBook + " 第" + (currentLineIndex + 1) + "行にしおりを挟みました！");
}

function jumpToBookmark() {
  const bookmark = JSON.parse(localStorage.getItem("kunpujuku_bookmark") || "null");
  if (!bookmark) return alert("まだしおりが挟まれていません。");
  currentBook = bookmark.book;
  document.getElementById("book-select").value = currentBook;
  renderBook();
  const el = document.getElementById("line-" + bookmark.line);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

function getSavedList() {
  const raw = localStorage.getItem("kunpujuku_vocab");
  return raw ? JSON.parse(raw) : new Array();
}

function saveToVocab() {
  const resDiv = document.getElementById("ai-response");
  const note = resDiv.innerText.replace("⚡ 保存済みの解説を表示中（通信ゼロ）🔄 再生成", "").trim();
  if (!note || note.includes("読み解いています") || note.includes("⚠️")) return alert("AIの解説が表示されてから保存してください。");
  const list = getSavedList();
  list.unshift({ id: Date.now(), ref: currentBook + " - Line " + (currentLineIndex + 1), quote: bookData[currentBook].at(currentLineIndex), note: note });
  localStorage.setItem("kunpujuku_vocab", JSON.stringify(list));
  updateVocabCount();
  alert("学習ノートに保存しました！");
}

function updateVocabCount() {
  document.getElementById("vocab-count").innerText = getSavedList().length;
}

function openVocabDrawer() {
  closeDrawers();
  const list = getSavedList();
  const container = document.getElementById("vocab-list");
  if (list.length === 0) {
    container.innerText = "保存されたノートはまだありません。";
  } else {
    container.innerHTML = list.map(function(item) {
      return '<div class="vocab-item"><div class="vocab-item-head">' + item.ref + '</div><div class="vocab-item-quote">"' + item.quote + '"</div><div class="vocab-item-note">' + item.note + '</div></div>';
    }).join("");
  }
  document.getElementById("vocab-drawer").style.display = "flex";
}

function openGuideDrawer() {
  closeDrawers();
  document.getElementById("guide-drawer").style.display = "flex";
}

function closeDrawers() {
  document.getElementById("ai-drawer").style.display = "none";
  document.getElementById("vocab-drawer").style.display = "none";
  document.getElementById("guide-drawer").style.display = "none";
  document.querySelectorAll(".poem-line").forEach(function(el) { el.classList.remove("active"); });
}
