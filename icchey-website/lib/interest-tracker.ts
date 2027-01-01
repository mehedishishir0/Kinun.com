const STORAGE_KEY = "icchey_guest_interests";
const MAX_CATEGORIES = 8;
const MAX_KEYWORDS = 6;

interface StoredInterests {
  cats: string[];
  keywords: string[];
}

function readInterests(): StoredInterests {
  if (typeof window === "undefined") return { cats: [], keywords: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { cats: [], keywords: [] };
    const parsed = JSON.parse(raw) as Partial<StoredInterests>;
    return {
      cats: Array.isArray(parsed.cats)
        ? parsed.cats.filter((s): s is string => typeof s === "string")
        : [],
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.filter((s): s is string => typeof s === "string")
        : [],
    };
  } catch {
    return { cats: [], keywords: [] };
  }
}

function writeInterests(next: StoredInterests): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota / private-browsing errors
  }
}

export function recordCategoryInterest(categorySlug: string): void {
  const clean = categorySlug.trim().toLowerCase();
  if (!clean) return;
  const curr = readInterests();
  const nextCats = [clean, ...curr.cats.filter((c) => c !== clean)].slice(
    0,
    MAX_CATEGORIES
  );
  writeInterests({ ...curr, cats: nextCats });
}

export function recordSearchInterest(query: string): void {
  const clean = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (clean.length < 2) return;
  const curr = readInterests();
  const nextKeywords = [
    clean,
    ...curr.keywords.filter((k) => k !== clean),
  ].slice(0, MAX_KEYWORDS);
  writeInterests({ ...curr, keywords: nextKeywords });
}

export function getGuestInterestQueryParams(): URLSearchParams {
  const curr = readInterests();
  const params = new URLSearchParams();
  if (curr.cats.length > 0) params.set("cats", curr.cats.join(","));
  if (curr.keywords.length > 0) params.set("q", curr.keywords.join(","));
  return params;
}
