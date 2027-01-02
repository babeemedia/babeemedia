import json, re, sys
from pathlib import Path

NAME_FIXES = {
    "Leya Kırşan": "Leya Kirsan",
    "Leya Kirsan": "Leya Kirsan",
    "LeyaKirsan": "LeyaKirsan",
    "LeyaKırşan": "LeyaKirsan",
    "leyakirsan": "Leya Kirsan",
    "Leya": "Leya Kirsan",
}

BRAND_IMAGES = {
    "img_1798856024930": ("Sola Pakistan", "Model in Glasses & Burgundy Sweater Perched on Leather Sofa"),
    "img_1798855999283": ("Sola Pakistan", "Model in Burgundy Cable-Knit Sweater & Flared Denim Jeans"),
    "img_1798855850698": ("YOU Official", "Full-Length Charcoal Draped Maxi Dress & Boots Editorial"),
    "img_1798855819138": ("YOU Official", "Model in Taupe Cross-Front Knit Maxi Dress Against Concrete Wall"),
}

BAD_SOURCE_PATTERNS = [
    r'pinterest',
    r'pic_re_touch',
    r'instagram\s*\(@?[^)]*\)',
    r'@[a-zA-Z0-9_.]+',
]

def clean_source_name(s):
    s = str(s or "").strip()
    for pat in BAD_SOURCE_PATTERNS:
        s = re.sub(pat, '', s, flags=re.I).strip()
    return s.strip()

def fix_name(s):
    s = str(s or "").strip()
    for k, v in NAME_FIXES.items():
        if k.lower() in s.lower():
            return v
    return s

def normalize_tag(tag):
    t = str(tag or "").strip().lower()
    if not t: return ""
    t = t.lstrip("#")
    t = re.sub(r'[^a-z0-9]+', '', t)
    if not t: return ""
    return "#" + t

def merge_broken_tags(tags):
    fixed = []
    i = 0
    while i < len(tags):
        t = tags[i]
        if i + 1 < len(tags) and t == "#blu" and tags[i+1] == "#eyeshadow":
            fixed.append("#blueeyeshadow")
            i += 2
            continue
        fixed.append(t)
        i += 1
    return fixed

def clean_entry(e):
    img_id = e.get("id", "")

    if img_id in BRAND_IMAGES:
        brand, title = BRAND_IMAGES[img_id]
        e["sourceName"] = brand
        e["credit"] = f"© {brand}"
        e["copyright"] = f"© {brand}"
        if not e.get("title") or "model" in e.get("title", "").lower():
            e["title"] = title
        if not e.get("seoTitle") or "model" in e.get("seoTitle", "").lower():
            e["seoTitle"] = title + " HD Wallpaper"
    else:
        src = clean_source_name(e.get("sourceName", ""))
        if not src:
            src = clean_source_name(e.get("credit", "").replace("©", "").strip())
        if not src:
            # title থেকে নাম বের করার চেষ্টা
            title = str(e.get("title", "")).strip()
            # প্রথম ২–৩ শব্দ নাও (যেমন "Leya Kırşan Radiant Smile..." → "Leya Kırşan")
            parts = title.split()
            if len(parts) >= 2:
                candidate = " ".join(parts[:2])
                if candidate.lower().startswith(("leya", "nora", "disha", "preity", "sunny", "radhikka", "medha", "krushna", "bhagyashri", "sharvari", "ali", "lena", "liya", "kathryn")):
                    src = candidate
        src = fix_name(src) or "BaBee"
        e["sourceName"] = src
        e["credit"] = f"© {src}"
        e["copyright"] = f"© {src}"

    raw_tags = e.get("hashtags", []) or []
    tags = [normalize_tag(t) for t in raw_tags]
    tags = [t for t in tags if t]
    tags = merge_broken_tags(tags)

    seen = set()
    uniq = []
    for t in tags:
        if t not in seen:
            seen.add(t)
            uniq.append(t)

    if len(uniq) < 3:
        uniq += ["#babee", "#photos", "#wallpaper"][:3 - len(uniq)]
    uniq = uniq[:7]
    e["hashtags"] = uniq
    return e

def main(src_path):
    data = json.loads(Path(src_path).read_text(encoding="utf-8"))
    if isinstance(data, dict):
        data = data.get("images", [])

    cleaned = [clean_entry(e) for e in data]

    ids = [e.get("id") for e in cleaned]
    dup_ids = len(ids) - len(set(ids))
    bad_tags = []
    bad_sources = []
    for e in cleaned:
        for t in e.get("hashtags", []):
            if t != t.lower() or " " in t or not t.startswith("#"):
                bad_tags.append((e.get("id"), t))
        for field in ("sourceName", "credit", "copyright"):
            v = str(e.get(field, "")).lower()
            if any(x in v for x in ("pinterest", "instagram", "pic_re_touch")):
                bad_sources.append((e.get("id"), field, e.get(field)))

    out_path = Path(src_path).with_suffix(".cleaned.json")
    out_path.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Total entries: {len(cleaned)}")
    print(f"Duplicate ids: {dup_ids}")
    print(f"Bad tags: {len(bad_tags)}")
    print(f"Bad sources: {len(bad_sources)}")
    print(f"Cleaned file: {out_path}")

if __name__ == "__main__":
    main(sys.argv[1])
