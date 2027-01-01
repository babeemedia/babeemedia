const params = new URLSearchParams(window.location.search);
const imgId = params.get("id") || "";

const viewImg = document.getElementById("viewImg");
const viewTitle = document.getElementById("viewTitle");
const viewSource = document.getElementById("viewSource");
const viewTags = document.getElementById("viewTags");
const viewRelated = document.getElementById("viewRelated");
const viewDownloadBtn = document.getElementById("viewDownloadBtn");
const closeBtn = document.getElementById("closeViewBtn");

let allImages = [];
let currentImg = null;

function norm(s) {
  return String(s || "").toLowerCase().replace(/^#/, "").replace(/[-_\s.]+/g, "");
}

function goBack() {
  if (document.referrer) history.back();
  else window.location.href = "./index.html";
}
closeBtn.addEventListener("click", goBack);

function openDownloadModal(url) {
  const modal = document.getElementById("downloadModal");
  const btn = document.getElementById("unlockDownloadBtn");
  const txt = document.getElementById("countdownText");
  btn.disabled = true; btn.textContent = "Download Now";
  txt.textContent = "Please wait 10 seconds...";
  modal.classList.remove("hidden");

  document.getElementById("adSlot1").innerHTML = `<script>
    atOptions = { 'key' : '3cec4bd4aa702105face9d9c4d0ad39e', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };
  </script><script data-cfasync="false" src="https://bicea.org/22/3cec4bd4aa702105face9d9c4d0ad39e"></script>`;
  document.getElementById("adSlot2").innerHTML = `<script>
    atOptions = { 'key' : 'fc2ab2b85c7b3d75517e9f869d34920b', 'format' : 'iframe', 'height' : 250, 'width' : 300, 'params' : {} };
  </script><script data-cfasync="false" src="https://bicea.org/22/fc2ab2b85c7b3d75517e9f869d34920b"></script>`;

  let s = 10;
  clearInterval(window.__timer);
  window.__timer = setInterval(() => {
    s--;
    if (s > 0) txt.textContent = `Please wait ${s} second${s > 1 ? "s" : ""}...`;
    else { clearInterval(window.__timer); txt.textContent = "Download unlocked!"; btn.disabled = false; }
  }, 1000);
  window.__pending = url;
}

viewDownloadBtn.addEventListener("click", () => {
  if (currentImg) openDownloadModal(currentImg.imgUrl);
});

document.addEventListener("click", async (e) => {
  if (e.target.id === "unlockDownloadBtn") {
    const url = window.__pending;
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "babee-photo.jpg";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) { window.open(url, "_blank"); }
    document.getElementById("downloadModal").classList.add("hidden");
    clearInterval(window.__timer);
  }
  if (e.target.dataset && e.target.dataset.close === "downloadModal") {
    document.getElementById("downloadModal").classList.add("hidden");
    clearInterval(window.__timer);
  }
});

function renderCurrent(img) {
  currentImg = img;
  const loader = document.getElementById("viewLoader");
  if (loader) loader.classList.remove("hidden");
  viewImg.classList.remove("loaded");

  viewImg.onload = () => {
    viewImg.classList.add("loaded");
    if (loader) loader.classList.add("hidden");
  };
  viewImg.onerror = () => {
    viewImg.classList.add("loaded");
    if (loader) loader.classList.add("hidden");
  };
  viewImg.src = img.imgUrl;
  viewImg.alt = img.title || "";
  viewTitle.textContent = img.title || "";
  viewSource.textContent = img.sourceName ? `© ${img.sourceName}` : "Collected";

  // tags
  viewTags.innerHTML = (img.hashtags || []).map(t =>
    `<a href="./tag.html?tag=${encodeURIComponent(t.replace(/^#/, ""))}">${t}</a>`
  ).join("");

  // related (same tag matches)
  const imgTags = (img.hashtags || []).map(norm);
  const related = (allImages || []).filter(x =>
    x.id !== img.id && (x.hashtags || []).some(t => imgTags.includes(norm(t)))
  ).slice(0, 12);

  if (!related.length) {
    viewRelated.innerHTML = `<div class="related-empty">No related images.</div>`;
  } else {
    viewRelated.innerHTML = "";
    related.forEach(rel => {
      const tile = document.createElement("div");
      tile.className = "view-related-tile";
      tile.innerHTML = `<img src="${rel.imgUrl}" alt="${rel.title}" loading="lazy" />`;
      tile.addEventListener("click", () => {
        window.location.href = `./view.html?id=${encodeURIComponent(rel.id)}`;
      });
      viewRelated.appendChild(tile);
    });
  }
}

async function init() {
  try {
    const res = await fetch("https://raw.githubusercontent.com/babeemedia/babeemedia/main/data/images.json?t=" + Date.now(), { cache: "no-store" });
    allImages = await res.json();
  } catch (e) {
    allImages = [];
  }
  const found = allImages.find(x => String(x.id) === String(imgId)) || allImages[0];
  if (found) renderCurrent(found);
  else viewTitle.textContent = "Image not found";
}
init();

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
