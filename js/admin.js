const STORAGE_KEY = "babee_images";
const API_KEY_STORE = "babee_imgbb_key";
const GITHUB_KEY_STORE = "babee_github_key";
const DEFAULT_GITHUB_KEY = "";

// ImgBB API Key behind the screen
const DEFAULT_IMGBB_KEY = "617ed6ef0111aab7a6f33ad850e48bad";

// GitHub Repo & Path configured behind the screen
// Replace GITHUB_OWNER_REPO with your actual GitHub repo before going live
const GITHUB_OWNER_REPO = "babeemedia/babeemedia";
const GITHUB_DATA_PATH = "data/images.json";
const GITHUB_BRANCH = "main";

let images = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let currentSha = null;

const editIdEl = document.getElementById("editId");
const formTitleEl = document.getElementById("formTitle");
const titleInput = document.getElementById("titleInput");
const imgUrlInput = document.getElementById("imgUrlInput");
const hashtagsInput = document.getElementById("hashtagsInput");
const tagHint = document.getElementById("tagHint");
const seoTitleInput = document.getElementById("seoTitleInput");
const sourceNameInput = document.getElementById("sourceNameInput");
const sourceUrlInput = document.getElementById("sourceUrlInput");

const fileInput = document.getElementById("fileInput");
const chooseFileBtn = document.getElementById("chooseFileBtn");
const uploadStatus = document.getElementById("uploadStatus");
const previewWrap = document.getElementById("previewWrap");
const previewImg = document.getElementById("previewImg");

const githubKeyInput = document.getElementById("githubKeyInput");
const saveGithubKeyBtn = document.getElementById("saveGithubKeyBtn");

const adminList = document.getElementById("adminList");
const listCount = document.getElementById("listCount");
const resetFormBtn = document.getElementById("resetFormBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const imageForm = document.getElementById("imageForm");
const toastEl = document.getElementById("toast");

let toastTimer = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2400);
}

// Load saved GitHub key
githubKeyInput.value = sessionStorage.getItem(GITHUB_KEY_STORE) || "";


saveGithubKeyBtn.addEventListener("click", async () => {
  const key = githubKeyInput.value.trim();
  if (!key) {
    alert("GitHub Fine-grained Key is required.");
    githubKeyInput.focus();
    return;
  }

  sessionStorage.setItem(GITHUB_KEY_STORE, key);
  showToast("GitHub key saved successfully ✓");

  if (!GITHUB_OWNER_REPO.includes("your-username")) {
    await githubReadImages(true);
  }
});

function getGithubConfig() {
  return {
    key: githubKeyInput.value.trim() || sessionStorage.getItem(GITHUB_KEY_STORE) || DEFAULT_GITHUB_KEY,
    repo: GITHUB_OWNER_REPO,
    path: GITHUB_DATA_PATH,
    branch: GITHUB_BRANCH
  };
}

function requireGithubKey() {
  const cfg = getGithubConfig();
  if (!cfg.key) {
    alert("GitHub Fine-grained Key is required for read & write.");
    githubKeyInput.focus();
    return null;
  }
  return cfg;
}

function toBase64Utf8(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function fromBase64Utf8(b64) {
  const clean = b64.replace(/\n/g, "");
  return decodeURIComponent(escape(atob(clean)));
}

async function githubReadImages(silent = false) {
  const cfg = requireGithubKey();
  if (!cfg) return;

  try {
    const url = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.path}?ref=${cfg.branch}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        Accept: "application/vnd.github+json"
      }
    });

    if (res.status === 404) {
      images = [];
      currentSha = null;
      saveToStorage();
      renderList();
      return;
    }

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "GitHub read failed");

    currentSha = json.sha;
    const text = fromBase64Utf8(json.content);
    const parsed = JSON.parse(text || "[]");
    images = Array.isArray(parsed) ? parsed : [];
    saveToStorage();
    renderList();
  } catch (err) {
    console.error(err);
    if (!silent) alert("GitHub Read failed: " + err.message);
  }
}

async function githubWriteImages(nextImages) {
  const cfg = requireGithubKey();
  if (!cfg) return false;

  try {
    if (!currentSha) {
      const getUrl = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.path}?ref=${cfg.branch}`;
      const getRes = await fetch(getUrl, {
        headers: {
          Authorization: `Bearer ${cfg.key}`,
          Accept: "application/vnd.github+json"
        }
      });
      if (getRes.ok) {
        const getJson = await getRes.json();
        currentSha = getJson.sha;
      }
    }

    const body = {
      message: "Update images.json via BaBee Admin",
      content: toBase64Utf8(JSON.stringify(nextImages, null, 2)),
      branch: cfg.branch
    };
    if (currentSha) body.sha = currentSha;

    const putUrl = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.path}`;
    const res = await fetch(putUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "GitHub write failed");

    currentSha = json.content?.sha || currentSha;
    return true;
  } catch (err) {
    console.error(err);
    alert("GitHub Write failed: " + err.message);
    return false;
  }
}

// File chooser (ImgBB auto upload)
chooseFileBtn.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  previewImg.src = URL.createObjectURL(file);
  previewWrap.classList.remove("hidden");
  uploadStatus.textContent = file.name;

  const apiKey = localStorage.getItem(API_KEY_STORE) || DEFAULT_IMGBB_KEY;

  try {
    uploadStatus.textContent = "Uploading...";
    const formData = new FormData();
    formData.append("image", file);

    const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: "POST",
      body: formData
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error?.message || "Upload failed");

    imgUrlInput.value = json.data.url;
    uploadStatus.textContent = "Uploaded ✓";
  } catch (err) {
    uploadStatus.textContent = "Upload failed — try again";
    console.error(err);
  }
});

// Hashtags
function parseHashtags(raw) {
  return raw
    .split(/[\s,]+/)
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => (t.startsWith("#") ? t : "#" + t));
}

function updateTagHint() {
  const tags = parseHashtags(hashtagsInput.value);
  const count = tags.length;
  tagHint.textContent = `${count} tag${count === 1 ? "" : "s"} (needs 3–7)`;
  tagHint.className = "field-hint";
  if (count >= 3 && count <= 7) tagHint.classList.add("valid");
  else if (count > 0) tagHint.classList.add("invalid");
}
hashtagsInput.addEventListener("input", updateTagHint);

function renderList() {
  listCount.textContent = images.length;
  adminList.innerHTML = "";

  if (!images.length) {
    adminList.innerHTML = `<div class="list-empty">No images published yet. Add your first image using the form.</div>`;
    return;
  }

  images.forEach(img => {
    const item = document.createElement("div");
    item.className = "list-item";
    const sourceLabel = img.sourceName ? `© ${img.sourceName}` : "© BaBee";
    item.innerHTML = `
      <img class="list-thumb" src="${img.imgUrl}" alt="" />
      <div class="list-meta">
        <div class="list-title">${img.title}</div>
        <div class="list-sub">${sourceLabel} · ${img.hashtags.join(" ")}</div>
      </div>
      <div class="list-actions">
        <button type="button" class="btn btn-ghost btn-sm edit-btn">Edit</button>
        <button type="button" class="btn btn-ghost btn-sm del-btn">Delete</button>
      </div>
    `;
    item.querySelector(".edit-btn").onclick = () => loadForEdit(img.id);
    item.querySelector(".del-btn").onclick = () => deleteImage(img.id);
    adminList.appendChild(item);
  });
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
}

function resetForm() {
  editIdEl.value = "";
  formTitleEl.textContent = "Add New Image";
  imageForm.reset();
  previewWrap.classList.add("hidden");
  uploadStatus.textContent = "No file selected";
  updateTagHint();
}

function loadForEdit(id) {
  if (!requireGithubKey()) return;
  const img = images.find(x => x.id === id);
  if (!img) return;

  editIdEl.value = img.id;
  formTitleEl.textContent = "Edit Image";
  titleInput.value = img.title;
  imgUrlInput.value = img.imgUrl;
  hashtagsInput.value = img.hashtags.join(", ");
  seoTitleInput.value = img.seoTitle || "";
  sourceNameInput.value = img.sourceName || "";
  sourceUrlInput.value = img.sourceUrl || "";

  previewImg.src = img.imgUrl;
  previewWrap.classList.remove("hidden");
  uploadStatus.textContent = "Editing existing image";
  updateTagHint();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteImage(id) {
  if (!requireGithubKey()) return;
  if (!confirm("Delete this image?")) return;

  const next = images.filter(x => x.id !== id);
  const ok = await githubWriteImages(next);
  if (!ok) return;

  images = next;
  saveToStorage();
  renderList();
  showToast("Image deleted");
}

imageForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireGithubKey()) return;

  const imgUrl = imgUrlInput.value.trim();
  if (!imgUrl) {
    alert("Please select and upload an image first.");
    return;
  }

  const tags = parseHashtags(hashtagsInput.value);
  if (tags.length < 3 || tags.length > 7) {
    alert("Please enter 3 to 7 hashtags.");
    hashtagsInput.focus();
    return;
  }

  const sourceName = sourceNameInput.value.trim();
  const sourceUrl = sourceUrlInput.value.trim();

  const payload = {
    id: editIdEl.value || "img_" + Date.now(),
    title: titleInput.value.trim(),
    imgUrl,
    hashtags: tags,
    seoTitle: seoTitleInput.value.trim(),
    sourceName: sourceName || "BaBee",
    sourceUrl,
    credit: sourceName ? `© ${sourceName}` : "© BaBee",
    copyright: sourceName ? `© ${sourceName}` : "© BaBee",
    usage: "Licensed / Embed-allowed"
  };

  const next = [...images];
  const idx = next.findIndex(x => x.id === payload.id);
  if (idx >= 0) next[idx] = payload;
  else next.unshift(payload);

  const ok = await githubWriteImages(next);
  if (!ok) return;

  images = next;
  saveToStorage();
  renderList();
  resetForm();
  showToast("Image published ✓");
});

resetFormBtn.addEventListener("click", resetForm);

exportJsonBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(images, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "images.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

// Auto-load from GitHub on open if key already exists
(async function init() {
  renderList();
  updateTagHint();
  if (sessionStorage.getItem(GITHUB_KEY_STORE)) {
    await githubReadImages(true);
  }
})();

// ---- Admin lock screen logic ----
(function initLockScreen() {
  const lockScreen = document.getElementById("lockScreen");
  const adminContent = document.getElementById("adminContent");
  const lockKeyInput = document.getElementById("lockKeyInput");
  const lockUnlockBtn = document.getElementById("lockUnlockBtn");
  const lockError = document.getElementById("lockError");
  const githubKeyInput = document.getElementById("githubKeyInput");

  if (!lockScreen || !adminContent) return;

  const stored = sessionStorage.getItem("babee_github_key") || "";
  if (stored) {
    lockScreen.classList.add("hidden");
    adminContent.classList.remove("hidden");
    if (githubKeyInput) githubKeyInput.value = stored;
  }

  async function validateKey(key) {
    try {
      const res = await fetch(
        "https://api.github.com/repos/babeemedia/babeemedia/contents/data/images.json",
        { headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json" } }
      );
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  if (lockUnlockBtn) {
    lockUnlockBtn.addEventListener("click", async () => {
      const key = lockKeyInput.value.trim();
      lockError.classList.add("hidden");
      if (!key) { lockError.textContent = "Please enter a key."; lockError.classList.remove("hidden"); return; }

      lockUnlockBtn.disabled = true;
      lockUnlockBtn.textContent = "Checking...";
      const ok = await validateKey(key);
      lockUnlockBtn.disabled = false;
      lockUnlockBtn.textContent = "Unlock";

      if (!ok) { lockError.textContent = "Invalid key. Please try again."; lockError.classList.remove("hidden"); return; }

      sessionStorage.setItem("babee_github_key", key);
      if (githubKeyInput) githubKeyInput.value = key;
      lockScreen.classList.add("hidden");
      adminContent.classList.remove("hidden");
      window.dispatchEvent(new Event("babee-admin-unlocked"));
    });
  }
})();
