const BIOS_STORAGE = "babee_bios";
const GITHUB_KEY_STORE = "babee_github_key";
const IMGBB_KEY_STORE = "babee_imgbb_key";
const GITHUB_REPO = "babeemedia/babeemedia";
const BIOS_PATH = "data/bios.json";
const SITEMAP_PATH = "sitemap.xml";
const BRANCH = "main";

// ImgBB key (behind the screen)
const DEFAULT_IMGBB_KEY = "617ed6ef0111aab7a6f33ad850e48bad";

let bios = JSON.parse(localStorage.getItem(BIOS_STORAGE) || "[]");
let currentSha = null;

const editIdEl = document.getElementById("editId");
const formTitleEl = document.getElementById("formTitle");
const nameInput = document.getElementById("nameInput");
const slugInput = document.getElementById("slugInput");
const photoUrlInput = document.getElementById("photoUrlInput");
const taglineInput = document.getElementById("taglineInput");
const bioInput = document.getElementById("bioInput");
const bornInput = document.getElementById("bornInput");
const occupationInput = document.getElementById("occupationInput");
const knownForInput = document.getElementById("knownForInput");
const hashtagsInput = document.getElementById("hashtagsInput");
const tagHint = document.getElementById("tagHint");
const seoTitleInput = document.getElementById("seoTitleInput");
const metaDescInput = document.getElementById("metaDescInput");

const fileInput = document.getElementById("fileInput");
const chooseFileBtn = document.getElementById("chooseFileBtn");
const uploadStatus = document.getElementById("uploadStatus");
const previewWrap = document.getElementById("previewWrap");
const previewImg = document.getElementById("previewImg");

const githubKeyInput = document.getElementById("githubKeyInput");
const saveGithubKeyBtn = document.getElementById("saveGithubKeyBtn");

const bioList = document.getElementById("bioList");
const listCount = document.getElementById("listCount");
const resetFormBtn = document.getElementById("resetFormBtn");
const exportJsonBtn = document.getElementById("exportJsonBtn");
const bioForm = document.getElementById("bioForm");
const toastEl = document.getElementById("toast");

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
}

githubKeyInput.value = sessionStorage.getItem(GITHUB_KEY_STORE) || "";
saveGithubKeyBtn.addEventListener("click", async () => {
  const key = githubKeyInput.value.trim();
  if (!key) { alert("GitHub key required"); return; }
  sessionStorage.setItem(GITHUB_KEY_STORE, key);
  showToast("GitHub key saved ✓");
  await loadBiosFromGithub();
});

function getGithubKey() {
  return githubKeyInput.value.trim() || sessionStorage.getItem(GITHUB_KEY_STORE) || "";
}

function slugify(text) {
  return text.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

nameInput.addEventListener("input", () => {
  if (!editIdEl.value) slugInput.value = slugify(nameInput.value);
});

function parseHashtags(raw) {
  return raw.split(/[\s,]+/).map(t => t.trim()).filter(Boolean)
    .map(t => (t.startsWith("#") ? t : "#" + t));
}

function updateTagHint() {
  const count = parseHashtags(hashtagsInput.value).length;
  tagHint.textContent = `${count} tag${count === 1 ? "" : "s"} (needs 3–7)`;
  tagHint.className = "field-hint" + (count >= 3 && count <= 7 ? " valid" : count > 0 ? " invalid" : "");
}
hashtagsInput.addEventListener("input", updateTagHint);

// ImgBB upload
chooseFileBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  previewImg.src = URL.createObjectURL(file);
  previewWrap.classList.remove("hidden");
  uploadStatus.textContent = file.name;

  const apiKey = DEFAULT_IMGBB_KEY;
  try {
    uploadStatus.textContent = "Uploading...";
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, { method: "POST", body: fd });
    const json = await res.json();
    if (!json.success) throw new Error("Upload failed");
    photoUrlInput.value = json.data.url;
    uploadStatus.textContent = "Uploaded ✓";
  } catch (err) {
    uploadStatus.textContent = "Upload failed";
  }
});

// GitHub helpers
function toBase64Utf8(str) { return btoa(unescape(encodeURIComponent(str))); }
function fromBase64Utf8(b64) { return decodeURIComponent(escape(atob(b64.replace(/\n/g, "")))); }

async function ghGet(path) {
  const key = getGithubKey();
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${path}?ref=${BRANCH}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json" }
  });
  if (res.status === 404) return null;
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "GET failed");
  return { sha: json.sha, content: fromBase64Utf8(json.content) };
}

async function ghPut(path, contentStr, message) {
  const key = getGithubKey();
  let sha = null;
  try {
    const existing = await ghGet(path);
    if (existing) sha = existing.sha;
  } catch (err) { /* ignore */ }

  const body = {
    message,
    content: toBase64Utf8(contentStr),
    branch: BRANCH
  };
  if (sha) body.sha = sha;

  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${path}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "PUT failed");
  return true;
}

// Bio page template
function buildBioPageHtml(b) {
  const bioParas = (b.bio || "").split(/\n\s*\n/).map(p => `<p>${p.trim()}</p>`).join("\n        ");
  const tags = (b.hashtags || []).join(" ");
  const ad320 = `<script>
  atOptions = { 'key' : '3cec4bd4aa702105face9d9c4d0ad39e', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };
</script>
<script data-cfasync="false" src="https://bicea.org/22/3cec4bd4aa702105face9d9c4d0ad39e"></script>`;
  const ad300 = `<script>
  atOptions = { 'key' : 'fc2ab2b85c7b3d75517e9f869d34920b', 'format' : 'iframe', 'height' : 250, 'width' : 300, 'params' : {} };
</script>
<script data-cfasync="false" src="https://bicea.org/22/fc2ab2b85c7b3d75517e9f869d34920b"></script>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${b.seoTitle || (b.name + " — BaBee Bio")}</title>
  <meta name="description" content="${b.metaDescription || b.tagline || ""}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&display=swap" rel="stylesheet" />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
  <link rel="stylesheet" href="../css/style.css?v=18" />
  <link rel="stylesheet" href="../css/bio.css?v=7" />
</head>
<body class="bio-body">
  <header class="site-header">
    <div class="header-inner bio-header">
      <div class="bio-brand-wrap">
        <a href="../index.html" class="brand"><span class="brand-word"><span class="brand-ba">Ba</span><span class="brand-bee">Bee</span></span></a>
        <span class="bio-text">Bio</span>
      </div>
      <div class="bio-header-actions">
        <a href="../bio.html" class="bio-all-btn" title="All Bios">All</a>
      </div>
    </div>
  </header>

  <main class="bio-main">
    <article class="bio-profile">
      <div class="bio-profile-head">
        <img src="${b.photoUrl}" alt="${b.name}" class="bio-profile-photo" draggable="false" />
        <div>
          <h1>${b.name}</h1>
          ${b.tagline ? `<p class="bio-profile-tag">${b.tagline}</p>` : ""}
          <ul class="bio-facts">
            ${b.born ? `<li><strong>Born:</strong> ${b.born}</li>` : ""}
            ${b.occupation ? `<li><strong>Occupation:</strong> ${b.occupation}</li>` : ""}
            ${b.knownFor ? `<li><strong>Known for:</strong> ${b.knownFor}</li>` : ""}
          </ul>
        </div>
      </div>

      <div class="bio-profile-text">
        ${bioParas}
      </div>

      <div class="bio-gallery-head">
        <h2>Gallery</h2>
        <p>${(b.hashtags || []).map(t => `<a class="tag-link" href="../tag.html?tag=${encodeURIComponent(t.replace(/^#/, ""))}">${t}</a>`).join(" ")}</p>
      </div>
      <div id="bioGallery" class="bio-gallery"></div>
    </article>
  </main>

  <!-- Download Modal -->
  <div id="downloadModal" class="modal-backdrop hidden">
    <div class="modal-card">
      <button class="modal-close" data-close="downloadModal">&times;</button>
      <h3>Unlocking Download...</h3>
      <div class="ad-slot ad-banner" id="adSlot1">${ad320}</div>
      <div class="ad-slot ad-rect" id="adSlot2">${ad300}</div>
      <p class="countdown-text" id="countdownText">Please wait 10 seconds...</p>
      <button id="unlockDownloadBtn" class="btn btn-primary" disabled>Download Now</button>
    </div>
  </div>

  <footer class="bio-footer">
    <span>© 2027 BaBee. All rights reserved.</span>
    <span class="bio-footer-tag">Visuals, distilled.</span>
  </footer>

  <script>
    let pendingUrl = "";
    let countdownTimer = null;

    function openDownloadModal(url) {
      pendingUrl = url;
      const modal = document.getElementById("downloadModal");
      const btn = document.getElementById("unlockDownloadBtn");
      const txt = document.getElementById("countdownText");
      btn.disabled = true;
      btn.textContent = "Download Now";
      txt.textContent = "Please wait 10 seconds...";
      modal.classList.remove("hidden");

      let s = 10;
      clearInterval(countdownTimer);
      countdownTimer = setInterval(() => {
        s--;
        if (s > 0) txt.textContent = "Please wait " + s + " second" + (s > 1 ? "s" : "") + "...";
        else {
          clearInterval(countdownTimer);
          txt.textContent = "Download unlocked!";
          btn.disabled = false;
        }
      }, 1000);
    }

    document.getElementById("unlockDownloadBtn").addEventListener("click", async () => {
      if (!pendingUrl) return;
      try {
        const res = await fetch(pendingUrl);
        const blob = await res.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "babee-photo.jpg";
        a.click();
        URL.revokeObjectURL(a.href);
      } catch (err) {
        window.open(pendingUrl, "_blank");
      }
      document.getElementById("downloadModal").classList.add("hidden");
    });

    document.querySelector("[data-close='downloadModal']").addEventListener("click", () => {
      document.getElementById("downloadModal").classList.add("hidden");
      clearInterval(countdownTimer);
    });

    fetch("https://raw.githubusercontent.com/babeemedia/babeemedia/main/data/images.json?t=" + Date.now(), { cache: "no-store" })
      .then(r => r.json()).then(images => {
        function norm(s) {
          return String(s || "").toLowerCase().replace(/^#/, "").replace(/[-_\s.]+/g, "");
        }
        const nameNorm = norm(${JSON.stringify(b.name || "")});
        const slugNorm = norm(${JSON.stringify(b.slug || "")});

        // শুধু বায়োর নামের সাথে মিলে থাকা হ্যাশট্যাগ (জেনেরিক #Bollywood ইত্যাদি বাদ)
        const matched = (images || []).filter(img => {
          const hashes = (img.hashtags || []).map(norm);
          return hashes.some(h =>
            h.includes(nameNorm) || nameNorm.includes(h) ||
            h.includes(slugNorm) || slugNorm.includes(h)
          );
        }).slice(0, 12);
        const gallery = document.getElementById("bioGallery");
        if (!matched.length) {
          gallery.innerHTML = "<p class='bio-gallery-empty'>No images yet.</p>";
          return;
        }
        matched.forEach(img => {
          const tile = document.createElement("div");
          tile.className = "bio-gallery-tile";
          tile.innerHTML = '<img src="' + img.imgUrl + '" alt="' + img.title + '" loading="lazy" draggable="false" />' +
            '<button class="bio-dl-btn">Download</button>';
          tile.querySelector(".bio-dl-btn").addEventListener("click", () => openDownloadModal(img.imgUrl));
          gallery.appendChild(tile);
        });
      });
  </script>
</body>
</html>`;
}

// Sitemap update
async function updateSitemap() {
  let xml = await ghGet(SITEMAP_PATH);
  let content = xml ? xml.content : `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>`;

  for (const b of bios) {
    const url = `https://www.babee.cc.cd/bio/${b.slug}.html`;
    if (!content.includes(url)) {
      content = content.replace("</urlset>", `  <url><loc>${url}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>\n</urlset>`);
    }
  }
  await ghPut(SITEMAP_PATH, content, "Update sitemap with bio pages");
}

// Publish Bio
bioForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const key = getGithubKey();
  if (!key) { alert("GitHub key required"); return; }

  const tags = parseHashtags(hashtagsInput.value);
  if (tags.length < 3 || tags.length > 7) { alert("3–7 hashtags required"); return; }

  const slug = slugify(slugInput.value || nameInput.value);
  const payload = {
    id: editIdEl.value || "bio_" + Date.now(),
    name: nameInput.value.trim(),
    slug,
    photoUrl: photoUrlInput.value.trim(),
    tagline: taglineInput.value.trim(),
    bio: bioInput.value.trim(),
    born: bornInput.value.trim(),
    occupation: occupationInput.value.trim(),
    knownFor: knownForInput.value.trim(),
    hashtags: tags,
    seoTitle: seoTitleInput.value.trim(),
    metaDescription: metaDescInput.value.trim(),
    status: "published",
    createdAt: new Date().toISOString()
  };

  const next = [...bios];
  const idx = next.findIndex(x => x.id === payload.id);
  if (idx >= 0) next[idx] = payload; else next.unshift(payload);

  try {
    // 1. Update data/bios.json
    await ghPut(BIOS_PATH, JSON.stringify(next, null, 2), "Update bios.json via BaBee Bio Admin");

    // 2. Create/update individual bio page
    const pageHtml = buildBioPageHtml(payload);
    await ghPut(`bio/${slug}.html`, pageHtml, `Create/update bio page for ${payload.name}`);

    // 3. Update sitemap.xml
    bios = next;
    localStorage.setItem(BIOS_STORAGE, JSON.stringify(bios));
    await updateSitemap();

    renderList();
    resetForm();
    showToast("Bio published ✓");
  } catch (err) {
    console.error(err);
    alert("Publish failed: " + err.message);
  }
});

function resetForm() {
  editIdEl.value = "";
  formTitleEl.textContent = "Add New Bio";
  bioForm.reset();
  previewWrap.classList.add("hidden");
  uploadStatus.textContent = "No file selected";
  updateTagHint();
}
resetFormBtn.addEventListener("click", resetForm);

function renderList() {
  listCount.textContent = bios.length;
  bioList.innerHTML = "";
  if (!bios.length) {
    bioList.innerHTML = `<div class="list-empty">No bios published yet.</div>`;
    return;
  }
  bios.forEach(b => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <img class="list-thumb" src="${b.photoUrl || ""}" alt="" />
      <div class="list-meta">
        <div class="list-title">${b.name}</div>
        <div class="list-sub">/${b.slug}</div>
      </div>
      <div class="list-actions">
        <button type="button" class="btn btn-ghost btn-sm edit-btn">Edit</button>
        <button type="button" class="btn btn-ghost btn-sm del-btn">Delete</button>
      </div>
    `;
    item.querySelector(".edit-btn").onclick = () => loadForEdit(b.id);
    item.querySelector(".del-btn").onclick = () => deleteBio(b.id);
    bioList.appendChild(item);
  });
}

function loadForEdit(id) {
  const b = bios.find(x => x.id === id);
  if (!b) return;
  editIdEl.value = b.id;
  formTitleEl.textContent = "Edit Bio";
  nameInput.value = b.name;
  slugInput.value = b.slug;
  photoUrlInput.value = b.photoUrl;
  taglineInput.value = b.tagline || "";
  bioInput.value = b.bio || "";
  bornInput.value = b.born || "";
  occupationInput.value = b.occupation || "";
  knownForInput.value = b.knownFor || "";
  hashtagsInput.value = (b.hashtags || []).join(", ");
  seoTitleInput.value = b.seoTitle || "";
  metaDescInput.value = b.metaDescription || "";
  previewImg.src = b.photoUrl;
  previewWrap.classList.remove("hidden");
  updateTagHint();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteBio(id) {
  if (!confirm("Delete this bio and its page?")) return;
  const next = bios.filter(x => x.id !== id);
  try {
    await ghPut(BIOS_PATH, JSON.stringify(next, null, 2), "Delete bio");
    bios = next;
    localStorage.setItem(BIOS_STORAGE, JSON.stringify(bios));
    renderList();
    showToast("Bio deleted");
  } catch (err) {
    alert("Delete failed: " + err.message);
  }
}

exportJsonBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(bios, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "bios.json";
  a.click();
  URL.revokeObjectURL(a.href);
});


async function loadBiosFromGithub() {
  const key = getGithubKey();
  if (!key) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${BIOS_PATH}?ref=${BRANCH}`, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/vnd.github+json"
      }
    });
    if (res.status === 404) {
      bios = [];
      localStorage.setItem(BIOS_STORAGE, "[]");
      renderList();
      return;
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || "Read failed");
    const text = fromBase64Utf8(json.content);
    const parsed = JSON.parse(text || "[]");
    bios = Array.isArray(parsed) ? parsed : [];
    localStorage.setItem(BIOS_STORAGE, JSON.stringify(bios));
    renderList();
  } catch (err) {
    console.error("loadBiosFromGithub error:", err);
  }
}

// Init: পেজ খুললেই GitHub থেকে বায়ো লোড
(async function initBioAdmin() {
  renderList();
  updateTagHint();
  if (sessionStorage.getItem(GITHUB_KEY_STORE)) {
    githubKeyInput.value = sessionStorage.getItem(GITHUB_KEY_STORE);
    await loadBiosFromGithub();
  }
})();

// ---- Bio admin lock screen logic ----
(function initBioLockScreen() {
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
        "https://api.github.com/repos/babeemedia/babeemedia/contents/data/bios.json",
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
