const params = new URLSearchParams(window.location.search);
const tagParam = (params.get("tag") || "").replace(/^#/, "").trim();

const tagTitle = document.getElementById("tagTitle");
const tagCount = document.getElementById("tagCount");
const gallery = document.getElementById("tagGallery");

function normalize(s) {
  return String(s || "").toLowerCase().replace(/^#/, "").replace(/[-_\s.]+/g, "");
}

function openDetailModal(img, allMatched) {
  const modal = document.getElementById("detailModal");
  if (!modal) return;

  document.getElementById("detailImg").src = img.imgUrl;
  document.getElementById("detailImg").alt = img.title || "";
  document.getElementById("detailTitle").textContent = img.title || "";
  document.getElementById("detailSource").textContent = img.sourceName ? `© ${img.sourceName}` : "Collected";

  const relatedGrid = document.getElementById("relatedGrid");
  if (relatedGrid) {
    const others = (allMatched || []).filter(x => x.id !== img.id).slice(0, 12);
    if (!others.length) {
      relatedGrid.innerHTML = `<div class="related-empty">No related images.</div>`;
    } else {
      relatedGrid.innerHTML = "";
      others.forEach(rel => {
        const tile = document.createElement("div");
        tile.className = "related-tile";
        tile.innerHTML = `<img src="${rel.imgUrl}" alt="${rel.title}" loading="lazy" />`;
        tile.addEventListener("click", () => openDetailModal(rel, allMatched));
        relatedGrid.appendChild(tile);
      });
    }
  }

  const dlBtn = modal.querySelector(".detail-dl-btn");
  if (dlBtn) dlBtn.onclick = () => {
    modal.classList.add("hidden");
    openDownloadModal(img.imgUrl);
  };

  modal.classList.remove("hidden");
  const bottomHalf = modal.querySelector(".detail-bottom-half");
  if (bottomHalf) bottomHalf.scrollTop = 0;
}

function openDownloadModal(url) {
  // 5s countdown + 2 ad slots
  const modal = document.getElementById("downloadModal");
  const btn = document.getElementById("unlockDownloadBtn");
  const txt = document.getElementById("countdownText");
  btn.disabled = true;
  btn.textContent = "Download Now";
  txt.textContent = "Please wait 5 seconds...";
  modal.classList.remove("hidden");

  // inject ad codes
  document.getElementById("adSlot1").innerHTML = `<script>
    atOptions = { 'key' : '3cec4bd4aa702105face9d9c4d0ad39e', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };
  </script><script data-cfasync="false" src="https://bicea.org/22/3cec4bd4aa702105face9d9c4d0ad39e"></script>`;
  document.getElementById("adSlot2").innerHTML = `<script>
    atOptions = { 'key' : 'fc2ab2b85c7b3d75517e9f869d34920b', 'format' : 'iframe', 'height' : 250, 'width' : 300, 'params' : {} };
  </script><script data-cfasync="false" src="https://bicea.org/22/fc2ab2b85c7b3d75517e9f869d34920b"></script>`;

  let s = 5;
  const timer = setInterval(() => {
    s--;
    if (s > 0) txt.textContent = `Please wait ${s} second${s > 1 ? "s" : ""}...`;
    else {
      clearInterval(timer);
      txt.textContent = "Download unlocked!";
      btn.disabled = false;
    }
  }, 1000);

  window.__pendingUrl = url;
  window.__countdownTimer = timer;
}

document.addEventListener("click", async (e) => {
  if (e.target.id === "unlockDownloadBtn") {
    const url = window.__pendingUrl;
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "babee-photo.jpg";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      window.open(url, "_blank");
    }
    document.getElementById("downloadModal").classList.add("hidden");
    clearInterval(window.__countdownTimer);
  }
  if (e.target.dataset && e.target.dataset.close === "downloadModal") {
    document.getElementById("downloadModal").classList.add("hidden");
    clearInterval(window.__countdownTimer);
  }
});

async function loadTagPage() {
  if (!tagParam) {
    tagTitle.textContent = "No tag selected";
    return;
  }
  const display = "#" + tagParam;
  tagTitle.textContent = display;
  document.title = `${display} Photos — BaBee`;

  try {
    const res = await fetch("https://raw.githubusercontent.com/babeemedia/babeemedia/main/data/images.json?t=" + Date.now(), { cache: "no-store" });
    const images = await res.json();
    const normTag = normalize(tagParam);
    const matched = (images || []).filter(img =>
      (img.hashtags || []).some(t => normalize(t) === normTag)
    );

    tagCount.textContent = `${matched.length} photo${matched.length === 1 ? "" : "s"}`;

    if (!matched.length) {
      gallery.innerHTML = `<p class="bio-gallery-empty">No images found for this tag.</p>`;
      return;
    }

    matched.forEach(img => {
      const tile = document.createElement("div");
      tile.className = "bio-gallery-tile";
      tile.innerHTML = `
        <img src="${img.imgUrl}" alt="${img.title}" loading="lazy" draggable="false" />
        <button class="bio-dl-btn">Download</button>
      `;
      tile.querySelector(".bio-dl-btn").addEventListener("click", (e) => { e.stopPropagation(); openDownloadModal(img.imgUrl); });
      tile.querySelector("img").addEventListener("click", () => openDetailModal(img, matched));
      gallery.appendChild(tile);
    });
  } catch (err) {
    gallery.innerHTML = `<p class="bio-gallery-empty">Failed to load images.</p>`;
  }
}

loadTagPage();


document.addEventListener("click", (e) => {
  if (e.target.id === "detailModalClose" || (e.target.dataset && e.target.dataset.close === "detailModal")) {
    const modal = document.getElementById("detailModal");
    if (modal) modal.classList.add("hidden");
  }
});
