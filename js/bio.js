const BIOS_URL = "https://raw.githubusercontent.com/babeemedia/babeemedia/main/data/bios.json";

let bios = [];
const gridEl = document.getElementById("bioGrid");
const searchInput = document.getElementById("bioSearch");

function renderBios() {
  const q = (searchInput?.value || "").trim().toLowerCase();

  const list = bios.filter(b => {
    if (b.status && b.status !== "published") return false;
    if (!q) return true;
    const norm = (s) => String(s || "").toLowerCase().replace(/^#/, "").replace(/[-_\s.]+/g, "");
    const nq = norm(q);
    return (
      norm(b.name).includes(nq) ||
      norm(b.tagline).includes(nq) ||
      norm(b.occupation).includes(nq) ||
      (b.hashtags || []).some(t => norm(t).includes(nq))
    );
  });

  gridEl.innerHTML = "";

  if (!list.length) {
    gridEl.innerHTML = `<div class="bio-empty">No bios yet. Check back soon.</div>`;
    return;
  }

  list.forEach(b => {
    const card = document.createElement("a");
    card.className = "bio-card";
    card.href = `./bio/${b.slug}.html`;

    card.innerHTML = `
      <div class="bio-card-photo">
        <img src="${b.photoUrl || './favicon.svg'}" alt="${b.name}" loading="lazy" draggable="false" />
      </div>
      <div class="bio-card-body">
        <div class="bio-card-name">${b.name}</div>
        <div class="bio-card-tagline">${b.tagline || b.occupation || "Profile"}</div>
      </div>
    `;
    gridEl.appendChild(card);
  });
}

async function loadBios() {
  try {
    const res = await fetch(BIOS_URL + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load bios.json");
    const data = await res.json();
    bios = Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn("Could not fetch bios:", err);
    bios = [];
  }
  renderBios();
}

searchInput?.addEventListener("input", renderBios);

loadBios();
