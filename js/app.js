const CATEGORY_MAP = {
  "Nature": ["#nature", "#forest", "#green", "#mountain"],
  "Minimal": ["#minimal", "#desk", "#workspace"],
  "Urban": ["#city", "#urban", "#night", "#lights"],
  "Travel": ["#travel", "#beach", "#ocean", "#waves"],
  "Aesthetic": ["#aesthetic", "#lifestyle", "#morning", "#coffee"],
  "Tech": ["#tech", "#workspace"],
  "Calm": ["#calm", "#green", "#ocean"],
  "Sunrise": ["#sunrise", "#nature"]
};

const BUILDER_DONE_KEY = "babee_builder_done";
const USER_PREFS_KEY = "babee_user_prefs";

let images = JSON.parse(localStorage.getItem("babee_images") || "null") || [];
let imagesLoadedFromGitHub = false;
let userPrefs = JSON.parse(localStorage.getItem(USER_PREFS_KEY) || "null") || {
  age: "",
  gender: "",
  hashtags: []
};
let searchQuery = "";
let feedOffset = 0;
let feedList = [];
const FEED_PAGE_SIZE = 4;

const gridEl = document.getElementById("imageGrid");
const searchInput = document.getElementById("searchInput");
const searchSuggest = document.getElementById("searchSuggest") || (() => {
  const el = document.createElement("div");
  el.id = "searchSuggest";
  el.className = "search-suggest hidden";
  if (searchInput && searchInput.parentNode) searchInput.parentNode.appendChild(el);
  return el;
})();
const personalizeBtn = document.getElementById("personalizeBtn") || {
  classList: { add(){}, remove(){}, toggle(){} },
  addEventListener(){},
  style: {}
};
const prefSummary = { textContent: "" };
const changePrefBtn = personalizeBtn;

const builderModal = document.getElementById("builderModal") || {
  classList: { add(){}, remove(){}, toggle(){} },
  querySelector(){ return null; }
};
const builderStepLabel = document.getElementById("builderStepLabel") || null; // optional
const builderCloseBtn = document.getElementById("builderCloseBtn") || null;

const stepAge = document.getElementById("stepAge");
const stepGender = document.getElementById("stepGender");
const stepTags = document.getElementById("stepTags");

const ageInput = document.getElementById("ageInput") || null;
const ageNextBtn = document.getElementById("ageNextBtn") || null;
const genderGrid = document.getElementById("genderGrid") || null;
const genderNextBtn = document.getElementById("genderNextBtn") || null;
const builderTags = null;
const categoryRow1 = document.getElementById("categoryRow1") || null;
const categoryRow2 = document.getElementById("categoryRow2") || null;
const builderTagHint = document.getElementById("builderTagHint") || null;
const tagsFinishBtn = document.getElementById("tagsFinishBtn") || null;

const detailModal = document.getElementById("detailModal");
const detailImg = document.getElementById("detailImg");
const detailTitle = document.getElementById("detailTitle");
const detailTags = document.getElementById("detailTags");
const detailSourceSmall = document.getElementById("detailSourceSmall");
const relatedGrid = document.getElementById("relatedGrid");
const detailCreditBtn = document.getElementById("detailCreditBtn");
const detailDownloadBtn = document.getElementById("detailDownloadBtn");

const creditModal = document.getElementById("creditModal");
const creditBody = document.getElementById("creditBody");

const downloadModal = document.getElementById("downloadModal");
const countdownText = document.getElementById("countdownText");
const unlockDownloadBtn = document.getElementById("unlockDownloadBtn");

let activeDetailImg = null;
let pendingDownloadUrl = "";
let countdownTimer = null;
let draftAge = "";
let draftGender = "";
let draftTags = new Set();

// --- Builder Flow ---
function collectAllTags() {
  const set = new Set();
  images.forEach(img => {
    (img.hashtags || []).forEach(t => set.add(t.toLowerCase()));
  });
  return Array.from(set);
}

function renderBuilderTags() {
  const cats = Object.keys(CATEGORY_MAP);
  if (!images.length) {
    if (categoryRow1) categoryRow1.innerHTML = '<span class="builder-sub">No images yet — categories will appear after publishing.</span>';
    if (categoryRow2) categoryRow2.innerHTML = '';
    return;
  }
  const half = Math.ceil(cats.length / 2);
  const row1 = cats.slice(0, half);
  const row2 = cats.slice(half);

  function drawRow(container, list) {
    if (!container) return;
    container.innerHTML = "";
    list.forEach(cat => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "builder-tag-chip" + (draftTags.has(cat) ? " selected" : "");
      btn.textContent = cat;
      btn.onclick = () => {
        if (draftTags.has(cat)) draftTags.delete(cat);
        else if (draftTags.size < 7) draftTags.add(cat);
        renderBuilderTags();
      };
      container.appendChild(btn);
    });
  }

  drawRow(categoryRow1, row1);
  drawRow(categoryRow2, row2);

  const count = draftTags.size;
  if (builderTagHint) {
    builderTagHint.textContent = `${count} selected · pick 3–7 categories.`;
    builderTagHint.style.color = count >= 3 && count <= 7 ? "#86efac" : "var(--muted)";
  }
}

function setBuilderStep(step) {
  stepAge.classList.add("hidden");
  stepGender.classList.add("hidden");
  stepTags.classList.add("hidden");

  if (step === 1) {
    stepAge.classList.remove("hidden");
    if (builderStepLabel) builderStepLabel.textContent = "Personalize";
  } else if (step === 2) {
    stepGender.classList.remove("hidden");
    if (builderStepLabel) builderStepLabel.textContent = "Personalize";
  } else {
    stepTags.classList.remove("hidden");
    if (builderStepLabel) builderStepLabel.textContent = "Personalize";
  }
}

function openBuilder() {
  draftAge = userPrefs.age || "";
  draftGender = userPrefs.gender || "";
  draftTags = new Set();
  const saved = userPrefs.categories || [];
  if (saved.length) {
    saved.forEach(c => draftTags.add(c));
  }

  ageInput.value = draftAge;
  renderBuilderTags();

  document.querySelectorAll(".gender-chip").forEach(chip => {
    chip.classList.toggle("selected", chip.dataset.gender === draftGender);
  });

  setBuilderStep(1);
  builderModal.classList.remove("hidden");
}

function finishBuilder() {
  const selectedCats = Array.from(draftTags);
  const mappedHashtags = new Set();
  selectedCats.forEach(cat => {
    (CATEGORY_MAP[cat] || []).forEach(t => mappedHashtags.add(t.toLowerCase()));
  });

  userPrefs = {
    age: draftAge || "",
    gender: draftGender || "",
    categories: selectedCats,
    hashtags: Array.from(mappedHashtags)
  };

  localStorage.setItem(USER_PREFS_KEY, JSON.stringify(userPrefs));
  localStorage.setItem(BUILDER_DONE_KEY, "1");
  builderModal.classList.add("hidden");
  updatePrefBar();
  renderGrid();
}

function updatePrefBar() {
  if (!personalizeBtn) return;
  if (personalizeBtn) personalizeBtn.classList.remove("hidden");
}

// Builder events
ageNextBtn.addEventListener("click", () => {
  draftAge = ageInput.value.trim();
  setBuilderStep(2);
});

document.querySelector('[data-skip-step="age"]').addEventListener("click", () => {
  draftAge = "";
  setBuilderStep(2);
});

genderGrid.addEventListener("click", (e) => {
  const chip = e.target.closest(".gender-chip");
  if (!chip) return;
  draftGender = chip.dataset.gender === draftGender ? "" : chip.dataset.gender;
  document.querySelectorAll(".gender-chip").forEach(c => {
    c.classList.toggle("selected", c.dataset.gender === draftGender);
  });
});

genderNextBtn.addEventListener("click", () => {
  setBuilderStep(3);
});

document.querySelector('[data-skip-step="gender"]').addEventListener("click", () => {
  draftGender = "";
  setBuilderStep(3);
});

document.querySelector('[data-skip-step="tags"]').addEventListener("click", () => {
  draftTags = new Set();
  finishBuilder();
});

tagsFinishBtn.addEventListener("click", () => {
  if (draftTags.size < 3 || draftTags.size > 7) {
    alert("Please select 3 to 7 hashtags, or tap Skip.");
    return;
  }
  finishBuilder();
});

builderCloseBtn.addEventListener("click", () => {
  // Close/skip whole builder
  finishBuilder();
});

if (changePrefBtn) changePrefBtn.addEventListener("click", openBuilder);

// --- Feed Filtering & Rendering ---

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}


// ===== Categories mapping (for user feed) =====
const CATEGORY_TAG_MAP = {
  "Ladies": ["#actress", "#indianactress", "#bollywood", "#model", "#glamour"],
  "Girls": ["#girl", "#fashion", "#photoshoot", "#model"],
  "Women": ["#women", "#actress", "#indianactress"],
  "Fashion": ["#fashion", "#style", "#saree", "#outfit", "#photoshoot"],
  "Fitness": ["#fitness", "#workout", "#gym"],
  "Cooking": ["#cooking", "#food", "#recipe"],
  "Islamic": ["#islamic", "#islam", "#quran"],
  "Hinduism": ["#hindu", "#hinduism", "#devotional"],
  "Men": ["#men", "#actor", "#male", "#model"]
};

function getUserSelectedCategories() {
  try {
    return JSON.parse(localStorage.getItem("babee_user_categories") || "[]");
  } catch (e) { return []; }
}

function getCategoryMatchTags() {
  const cats = getUserSelectedCategories();
  const tags = new Set();
  cats.forEach(c => (CATEGORY_TAG_MAP[c] || []).forEach(t => tags.add(t.toLowerCase())));
  return Array.from(tags);
}

function getFilteredImages() {
  const q = searchQuery.trim().toLowerCase().replace(/^#/, "");
  const selectedTags = (userPrefs.hashtags || []).map(t => t.toLowerCase());

  let list = images.filter(img => {
    if (!q) return true;
    const titleMatch = (img.title || "").toLowerCase().includes(q);
    const seoMatch = (img.seoTitle || "").toLowerCase().includes(q);
    const tagMatch = (img.hashtags || []).some(t =>
      t.toLowerCase().replace(/^#/, "").includes(q)
    );
    return titleMatch || seoMatch || tagMatch;
  });

  if (selectedTags.length) {
    const matched = list.filter(img =>
      (img.hashtags || []).some(t => selectedTags.includes(t.toLowerCase()))
    );
    if (matched.length) list = matched;
  }

  // Category filter from user's saved categories
  const catTags = getCategoryMatchTags();
  if (catTags.length) {
    const matched = list.filter(img =>
      (img.hashtags || []).some(t => catTags.includes(t.toLowerCase()))
    );
    if (matched.length) list = matched;
  }

  return list;
}


// Live data fetch from GitHub repo
async function fetchImagesFromGitHub() {
  if (imagesLoadedFromGitHub) return;
  try {
    const url = "https://raw.githubusercontent.com/babeemedia/babeemedia/main/data/images.json";
    const res = await fetch(url + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("GitHub fetch failed");
    const data = await res.json();
    if (Array.isArray(data)) {
      images = data;
      localStorage.setItem("babee_images", JSON.stringify(images));
      imagesLoadedFromGitHub = true;
    }
  } catch (err) {
    console.warn("Could not load live images.json:", err);
  }
}

function createPhotoTile(img) {
  const tile = document.createElement("div");
  tile.className = "photo-tile loading";
  tile.innerHTML = `
    <div class="tile-skeleton"></div>
    <div class="tile-spinner"></div>
    <img src="${img.imgUrl}" alt="${img.title}" loading="lazy" draggable="false" />
    <button class="float-dl-btn" title="Download">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <path d="M12 3v12"></path>
        <path d="m7 10 5 5 5-5"></path>
        <path d="M5 21h14"></path>
      </svg>
      Download
    </button>
  `;
  const imgEl = tile.querySelector("img");
  imgEl.addEventListener("load", () => { tile.classList.remove("loading"); tile.classList.add("loaded"); });
  imgEl.addEventListener("error", () => { tile.classList.remove("loading"); tile.classList.add("loaded", "img-error"); });
  if (imgEl.complete) { tile.classList.remove("loading"); tile.classList.add("loaded"); }
  imgEl.addEventListener("click", () => openDetailModal(img));
  tile.querySelector(".float-dl-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    openDownloadModal(img);
  });
  return tile;
}

function preloadImages(urls) {
  return Promise.all(urls.map(src => new Promise(resolve => {
    const im = new Image();
    im.onload = im.onerror = () => resolve();
    im.src = src;
  })));
}

function createPlaceholderCard(img) {
  const tile = document.createElement("div");
  tile.className = "photo-tile loading";
  tile.dataset.imgId = img.id;
  tile.innerHTML = `
    <div class="tile-skeleton"></div>
    <img data-src="${img.imgUrl}" alt="${img.title}" draggable="false" />
    <button class="float-dl-btn" title="Download">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <path d="M12 3v12"></path>
        <path d="m7 10 5 5 5-5"></path>
        <path d="M5 21h14"></path>
      </svg>
      Download
    </button>
  `;
  return tile;
}

function revealTile(tile, img) {
  const imgEl = tile.querySelector("img");
  imgEl.onload = () => {
    tile.classList.remove("loading");
    tile.classList.add("loaded");
  };
  imgEl.onerror = () => {
    tile.classList.remove("loading");
    tile.classList.add("loaded", "img-error");
  };
  imgEl.src = img.imgUrl;
  if (imgEl.complete && imgEl.naturalWidth > 0) {
    tile.classList.remove("loading");
    tile.classList.add("loaded");
  }

  imgEl.addEventListener("click", () => openDetailModal(img));
  tile.querySelector(".float-dl-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    openDownloadModal(img);
  });
}

const FEED_BATCH_SIZE = 4; // 2 cards per line × 2 lines

function appendNextBatch() {
  if (feedOffset >= feedList.length) return;

  const batch = feedList.slice(feedOffset, feedOffset + FEED_BATCH_SIZE);
  feedOffset += batch.length;

  // Placeholder cards (2 lines × 2 columns)
  const tiles = [];
  batch.forEach(img => {
    const tile = createPlaceholderCard(img);
    gridEl.appendChild(tile);
    tiles.push({ tile, img });
  });

  // Preload this batch (4 images) in parallel
  const promises = tiles.map(({ tile, img }) => new Promise(resolve => {
    const probe = new Image();
    probe.onload = () => { revealTile(tile, img); resolve(); };
    probe.onerror = () => { revealTile(tile, img); resolve(); };
    probe.src = img.imgUrl;
  }));

  // After this batch fully loads, load the next 4
  Promise.all(promises).then(() => {
    // small delay so user can see the completed batch
    setTimeout(() => {
      appendNextBatch();
    }, 400);
  });
}

function updateSentinel() {
  const sentinel = document.getElementById("scrollSentinel");
  if (!sentinel) return;
  if (feedOffset >= feedList.length) {
    sentinel.textContent = feedList.length ? "You've reached the end." : "";
    sentinel.classList.add("done");
  } else {
    sentinel.textContent = "Loading more...";
    sentinel.classList.remove("done");
  }
}

function renderTagCard() {
  const old = document.getElementById("searchTagCard");
  if (old) old.remove();

  const q = searchQuery.trim();
  if (!q) return;

  const tagRaw = q.replace(/^#/, "");
  const normTag = tagRaw.toLowerCase().replace(/[-_\s.]+/g, "");

  const matched = (images || []).filter(img =>
    (img.hashtags || []).some(t => t.toLowerCase().replace(/^#/, "").replace(/[-_\s.]+/g, "") === normTag)
  );

  const shuffled = [...matched].sort(() => Math.random() - 0.5);
  const thumbs = shuffled.slice(0, 3).map(x => x.imgUrl);

  const collageHtml = thumbs.length
    ? `<div class="tag-collage">
         ${thumbs.map((src, i) => `<img class="tag-collage-img tag-collage-${i}" src="${src}" alt="${tagRaw}" />`).join("")}
       </div>`
    : `<div class="tag-collage tag-collage-empty"></div>`;

  const countText = matched.length
    ? `${matched.length} photo${matched.length === 1 ? "" : "s"}`
    : "No photos";

  const card = document.createElement("div");
  card.id = "searchTagCard";
  card.className = "search-tag-card";
  card.innerHTML = `
    <a class="search-tag-link" href="./tag.html?tag=${encodeURIComponent(tagRaw)}">
      ${collageHtml}
      <div class="tag-meta">
        <span class="tag-name">#${tagRaw} Tags</span>
        <span class="tag-count">${countText}</span>
      </div>
    </a>
  `;
  gridEl.parentNode.insertBefore(card, gridEl);
}

function renderGrid(reset = true) {
  if (reset) {
    renderTagCard();
    // shuffle only when no search/tags
    feedList = getFilteredImages();
    if (!searchQuery && !(userPrefs.hashtags || []).length) {
      feedList = shuffleArray(feedList);
    }
    feedOffset = 0;
    gridEl.innerHTML = "";
  }

  if (!feedList.length) {
    gridEl.innerHTML = `<div class="feed-empty">No images yet. Check back soon.</div>`;
    updateSentinel();
    return;
  }

  appendNextBatch();
}

function setupInfiniteScroll() {
  let sentinel = document.getElementById("scrollSentinel");
  if (!sentinel) {
    sentinel = document.createElement("div");
    sentinel.id = "scrollSentinel";
    sentinel.className = "scroll-sentinel";
    gridEl.parentNode.appendChild(sentinel);
  }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) {
      if (feedOffset < feedList.length) appendNextBatch();
    }
  }, { rootMargin: "300px" });
  observer.observe(sentinel);
}

function openDetailModal(img) {
  window.location.href = "./view.html?id=" + encodeURIComponent(img.id);
}

detailCreditBtn.addEventListener("click", () => {
  if (!activeDetailImg) return;
  const img = activeDetailImg;
  creditBody.innerHTML = `
    <p><strong>Source:</strong> ${(img.sourceName && img.sourceName.trim()) ? img.sourceName : "Collected"}</p>
    <p><strong>Credit:</strong> ${img.credit || img.copyright || "© BaBee"}</p>
    <p><strong>Copyright:</strong> ${img.copyright || "© BaBee"}</p>
    <p><strong>Usage:</strong> ${img.usage || "Licensed / Embed-allowed"}</p>
  `;
  creditModal.classList.remove("hidden");
});

detailDownloadBtn.addEventListener("click", () => {
  if (!activeDetailImg) return;
  openDownloadModal(activeDetailImg);
});

let adTimer1 = null;
let adTimer2 = null;

function injectAdSlot(slotId, html) {
  const slot = document.getElementById(slotId);
  if (!slot) return;
  slot.innerHTML = html;
  // HTML-এ থাকা script ট্যাগগুলোকে execute করার জন্য
  slot.querySelectorAll("script").forEach(old => {
    const s = document.createElement("script");
    [...old.attributes].forEach(a => s.setAttribute(a.name, a.value));
    s.text = old.textContent;
    old.replaceWith(s);
  });
}

const AD_320x50 = `<script>
  atOptions = {
    'key' : '3cec4bd4aa702105face9d9c4d0ad39e',
    'format' : 'iframe',
    'height' : 50,
    'width' : 320,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bicea.org/22/3cec4bd4aa702105face9d9c4d0ad39e"></script>`;

const AD_300x250 = `<script>
  atOptions = {
    'key' : 'fc2ab2b85c7b3d75517e9f869d34920b',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bicea.org/22/fc2ab2b85c7b3d75517e9f869d34920b"></script>`;

function openDownloadModal(img) {
  pendingDownloadUrl = img.imgUrl;
  unlockDownloadBtn.disabled = true;
  unlockDownloadBtn.textContent = "Download Now";
  countdownText.textContent = "Loading ads...";

  const slot1 = document.getElementById("adSlot1");
  const slot2 = document.getElementById("adSlot2");
  if (slot1) slot1.innerHTML = "";
  if (slot2) slot2.innerHTML = "";
  if (slot1) slot1.classList.add("ad-hidden");
  if (slot2) slot2.classList.add("ad-hidden");

  clearTimeout(adTimer1);
  clearTimeout(adTimer2);
  clearInterval(countdownTimer);

  downloadModal.classList.remove("hidden");

  // Ad 1 (320x50) inject
  injectAdSlot("adSlot1", AD_320x50);
  if (slot1) slot1.classList.remove("ad-hidden");

  // Ad 2 (300x250) inject after 2.5s
  adTimer2 = setTimeout(() => {
    injectAdSlot("adSlot2", AD_300x250);
    if (slot2) slot2.classList.remove("ad-hidden");

    // Ads loaded -> start 5s countdown
    let seconds = 10;
    countdownText.textContent = `Please wait ${seconds} seconds...`;
    clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      seconds--;
      if (seconds > 0) {
        countdownText.textContent = `Please wait ${seconds} second${seconds > 1 ? "s" : ""}...`;
      } else {
        clearInterval(countdownTimer);
        countdownText.textContent = "Download unlocked!";
        unlockDownloadBtn.disabled = false;
      }
    }, 1000);
  }, 2500);
}

unlockDownloadBtn.addEventListener("click", async () => {
  if (!pendingDownloadUrl) return;
  try {
    const res = await fetch(pendingDownloadUrl);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "babee-photo.jpg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    window.open(pendingDownloadUrl, "_blank");
  }
  downloadModal.classList.add("hidden");
});

document.querySelectorAll("[data-close]").forEach(btn => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-close");
    document.getElementById(id).classList.add("hidden");
    clearInterval(countdownTimer);
  });
});

[detailModal, creditModal, downloadModal].forEach(modal => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.add("hidden");
      clearInterval(countdownTimer);
    }
  });
});

function showSearchSuggestions(q) {
  if (!q) { searchSuggest.classList.add("hidden"); searchSuggest.innerHTML = ""; return; }
  const lower = q.toLowerCase();
  const seen = new Set();
  const items = [];
  images.forEach(img => {
    const title = img.title || "";
    if (title.toLowerCase().includes(lower) && !seen.has(title)) {
      seen.add(title); items.push({ type: "title", text: title });
    }
    (img.hashtags || []).forEach(t => {
      if (t.toLowerCase().includes(lower) && !seen.has(t)) {
        seen.add(t); items.push({ type: "tag", text: t });
      }
    });
  });
  const top = items.slice(0, 8);
  if (!top.length) { searchSuggest.classList.add("hidden"); return; }
  searchSuggest.innerHTML = top.map(it =>
    `<button type="button" class="suggest-item" data-value="${it.text}">${it.text}</button>`
  ).join("");
  searchSuggest.classList.remove("hidden");
  searchSuggest.querySelectorAll(".suggest-item").forEach(btn => {
    btn.addEventListener("click", () => {
      searchInput.value = btn.dataset.value;
      searchQuery = btn.dataset.value;
      searchSuggest.classList.add("hidden");
      renderGrid(true);
    });
  });
}

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  showSearchSuggestions(searchQuery);
  renderGrid(true);
});

searchInput.addEventListener("blur", () => {
  setTimeout(() => searchSuggest.classList.add("hidden"), 150);
});
searchInput.addEventListener("focus", () => {
  if (searchQuery) showSearchSuggestions(searchQuery);
});

// Init
// ---- Prevent long-press / right-click saving & dragging images ----
document.addEventListener("contextmenu", (e) => {
  if (e.target && (e.target.tagName === "IMG" || e.target.closest(".photo-tile, .related-tile, .detail-img-wrap"))) {
    e.preventDefault();
  }
});

document.addEventListener("dragstart", (e) => {
  if (e.target && e.target.tagName === "IMG") {
    e.preventDefault();
  }
});

// Extra safety for older mobile browsers
document.querySelectorAll("img").forEach((img) => {
  img.setAttribute("draggable", "false");
});

// Load live data first, then render
(async function startApp() {
  await fetchImagesFromGitHub();
  if (typeof updatePrefBar === "function") updatePrefBar();
  renderGrid(true);
  setupInfiniteScroll();
  // Builder survey auto-open disabled — user can open via "Personalize" button
  if (personalizeBtn) personalizeBtn.classList.remove("hidden");
})();

// Block long-press context menu on images
document.addEventListener("contextmenu", (e) => {
  if (e.target && e.target.tagName === "IMG") {
    e.preventDefault();
    return false;
  }
});
document.addEventListener("dragstart", (e) => {
  if (e.target && e.target.tagName === "IMG") {
    e.preventDefault();
  }
});
document.querySelectorAll("img").forEach(img => img.setAttribute("draggable", "false"));
