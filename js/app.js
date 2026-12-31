const sampleImages = [
  {
    id: "img_001",
    title: "Misty Mountain Sunrise",
    imgUrl: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#nature", "#sunrise", "#mountain", "#landscape"],
    seoTitle: "Misty Mountain Sunrise HD Wallpaper",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  },
  {
    id: "img_002",
    title: "Minimal Desk Setup",
    imgUrl: "https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#minimal", "#desk", "#workspace", "#tech"],
    seoTitle: "Minimal Desk Setup Aesthetic Wallpaper",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  },
  {
    id: "img_003",
    title: "Quiet Forest Path",
    imgUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#forest", "#nature", "#green", "#calm"],
    seoTitle: "Quiet Forest Path Nature Photo",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  },
  {
    id: "img_004",
    title: "Soft Ocean Waves",
    imgUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#ocean", "#beach", "#waves", "#travel"],
    seoTitle: "Soft Ocean Waves Beach Wallpaper",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  },
  {
    id: "img_005",
    title: "Night City Lights",
    imgUrl: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#city", "#night", "#urban", "#lights"],
    seoTitle: "Night City Lights Urban Photography",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  },
  {
    id: "img_006",
    title: "Coffee & Morning Light",
    imgUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
    hashtags: ["#coffee", "#morning", "#lifestyle", "#aesthetic"],
    seoTitle: "Coffee Morning Light Aesthetic Photo",
    sourceName: "Unsplash",
    credit: "© Unsplash Contributor",
    copyright: "© Unsplash Contributor",
    usage: "Licensed / Embed-allowed"
  }
];

const BUILDER_DONE_KEY = "babee_builder_done";
const USER_PREFS_KEY = "babee_user_prefs";

let images = JSON.parse(localStorage.getItem("babee_images") || "null") || sampleImages;
let userPrefs = JSON.parse(localStorage.getItem(USER_PREFS_KEY) || "null") || {
  age: "",
  gender: "",
  hashtags: []
};
let searchQuery = "";

const gridEl = document.getElementById("imageGrid");
const searchInput = document.getElementById("searchInput");
const prefBar = document.getElementById("prefBar");
const prefSummary = document.getElementById("prefSummary");
const changePrefBtn = document.getElementById("changePrefBtn");

const builderModal = document.getElementById("builderModal");
const builderStepLabel = document.getElementById("builderStepLabel");
const builderCloseBtn = document.getElementById("builderCloseBtn");

const stepAge = document.getElementById("stepAge");
const stepGender = document.getElementById("stepGender");
const stepTags = document.getElementById("stepTags");

const ageInput = document.getElementById("ageInput");
const ageNextBtn = document.getElementById("ageNextBtn");
const genderGrid = document.getElementById("genderGrid");
const genderNextBtn = document.getElementById("genderNextBtn");
const builderTags = document.getElementById("builderTags");
const builderTagHint = document.getElementById("builderTagHint");
const tagsFinishBtn = document.getElementById("tagsFinishBtn");

const detailModal = document.getElementById("detailModal");
const detailImg = document.getElementById("detailImg");
const detailTitle = document.getElementById("detailTitle");
const detailTags = document.getElementById("detailTags");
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
  const allTags = collectAllTags();
  builderTags.innerHTML = "";

  allTags.forEach(tag => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "builder-tag-chip" + (draftTags.has(tag) ? " selected" : "");
    btn.textContent = tag;
    btn.onclick = () => {
      if (draftTags.has(tag)) {
        draftTags.delete(tag);
      } else {
        if (draftTags.size >= 7) return;
        draftTags.add(tag);
      }
      renderBuilderTags();
    };
    builderTags.appendChild(btn);
  });

  const count = draftTags.size;
  builderTagHint.textContent = `${count} selected · pick 3–7 to shape your feed.`;
  builderTagHint.style.color = count >= 3 && count <= 7 ? "#86efac" : "var(--muted)";
}

function setBuilderStep(step) {
  stepAge.classList.add("hidden");
  stepGender.classList.add("hidden");
  stepTags.classList.add("hidden");

  if (step === 1) {
    stepAge.classList.remove("hidden");
    builderStepLabel.textContent = "1 / 3";
  } else if (step === 2) {
    stepGender.classList.remove("hidden");
    builderStepLabel.textContent = "2 / 3";
  } else {
    stepTags.classList.remove("hidden");
    builderStepLabel.textContent = "3 / 3";
  }
}

function openBuilder() {
  draftAge = userPrefs.age || "";
  draftGender = userPrefs.gender || "";
  draftTags = new Set((userPrefs.hashtags || []).map(t => t.toLowerCase()));

  ageInput.value = draftAge;
  renderBuilderTags();

  document.querySelectorAll(".gender-chip").forEach(chip => {
    chip.classList.toggle("selected", chip.dataset.gender === draftGender);
  });

  setBuilderStep(1);
  builderModal.classList.remove("hidden");
}

function finishBuilder() {
  userPrefs = {
    age: draftAge || "",
    gender: draftGender || "",
    hashtags: Array.from(draftTags)
  };

  localStorage.setItem(USER_PREFS_KEY, JSON.stringify(userPrefs));
  localStorage.setItem(BUILDER_DONE_KEY, "1");
  builderModal.classList.add("hidden");
  updatePrefBar();
  renderGrid();
}

function updatePrefBar() {
  const parts = [];
  if (userPrefs.age) parts.push(`Age ${userPrefs.age}`);
  if (userPrefs.gender) parts.push(userPrefs.gender);
  if (userPrefs.hashtags?.length) parts.push(userPrefs.hashtags.join(" "));

  if (!parts.length) {
    prefBar.classList.add("hidden");
    return;
  }
  prefBar.classList.remove("hidden");
  prefSummary.textContent = "Your feed: " + parts.join(" · ");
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

changePrefBtn.addEventListener("click", openBuilder);

// --- Feed Filtering & Rendering ---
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

  // Apply builder hashtag preference if selected
  if (selectedTags.length) {
    const matched = list.filter(img =>
      (img.hashtags || []).some(t => selectedTags.includes(t.toLowerCase()))
    );
    // If builder tags match nothing, fall back to full list so feed isn't empty
    if (matched.length) list = matched;
  }

  return list;
}

function renderGrid() {
  const list = getFilteredImages();
  gridEl.innerHTML = "";

  list.forEach(img => {
    const tile = document.createElement("div");
    tile.className = "photo-tile";

    tile.innerHTML = `
      <img src="${img.imgUrl}" alt="${img.title}" loading="lazy" />
      <button class="float-dl-btn" title="Download">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M12 3v12"></path>
          <path d="m7 10 5 5 5-5"></path>
          <path d="M5 21h14"></path>
        </svg>
        Download
      </button>
    `;

    tile.querySelector("img").addEventListener("click", () => openDetailModal(img));

    tile.querySelector(".float-dl-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openDownloadModal(img);
    });

    gridEl.appendChild(tile);
  });
}

function openDetailModal(img) {
  activeDetailImg = img;
  detailImg.src = img.imgUrl;
  detailImg.alt = img.title;
  detailTitle.textContent = img.title;
  detailTags.innerHTML = (img.hashtags || []).map(t => `<span>${t}</span>`).join("");
  detailModal.classList.remove("hidden");
}

detailCreditBtn.addEventListener("click", () => {
  if (!activeDetailImg) return;
  const img = activeDetailImg;
  creditBody.innerHTML = `
    <p><strong>Source:</strong> ${img.sourceName || "BaBee"}</p>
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

function openDownloadModal(img) {
  pendingDownloadUrl = img.imgUrl;
  unlockDownloadBtn.disabled = true;
  unlockDownloadBtn.textContent = "Download Now";
  countdownText.textContent = "Please wait 5 seconds...";

  downloadModal.classList.remove("hidden");

  let seconds = 5;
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

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderGrid();
});

// Init
updatePrefBar();
renderGrid();

if (!localStorage.getItem(BUILDER_DONE_KEY)) {
  openBuilder();
}
