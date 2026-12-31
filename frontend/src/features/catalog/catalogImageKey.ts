export type CatalogCategory = 'massage' | 'skincare' | 'hair';

export type ServiceImageKey =
  | 'massage'
  | 'massage-hot-stone'
  | 'massage-neck-shoulder'
  | 'skincare'
  | 'skincare-deep'
  | 'skincare-gentle'
  | 'hair-spa'
  | 'hair-herbal'
  | 'hair-relax';

export type PackageImageKey =
  | 'package-massage-1'
  | 'package-massage-2'
  | 'package-skincare-1'
  | 'package-skincare-2'
  | 'package-hair-1'
  | 'package-hair-2';

export type CatalogImageKey = ServiceImageKey | PackageImageKey;

export type ServiceImageInput = {
  id?: string | number | null;
  title?: string | null;
  categoryLabel?: string | null;
  imageUrl?: string | null;
};

export type PackageImageInput = {
  id?: string | number | null;
  categoryName?: string | null;
};

export type ResolvedServiceImageSource =
  | { kind: 'custom'; url: string }
  | { kind: 'catalog'; key: ServiceImageKey };

const servicePools: Record<CatalogCategory, readonly ServiceImageKey[]> = {
  massage: ['massage', 'massage-hot-stone', 'massage-neck-shoulder'],
  skincare: ['skincare', 'skincare-deep', 'skincare-gentle'],
  hair: ['hair-spa', 'hair-herbal', 'hair-relax'],
};

const packagePools: Record<CatalogCategory, readonly PackageImageKey[]> = {
  massage: ['package-massage-1', 'package-massage-2'],
  skincare: ['package-skincare-1', 'package-skincare-2'],
  hair: ['package-hair-1', 'package-hair-2'],
};

type KeywordRule = {
  phrases: readonly (readonly string[])[];
  key: ServiceImageKey;
};

const serviceKeywordRules: Record<CatalogCategory, readonly KeywordRule[]> = {
  massage: [
    { phrases: [['da', 'nong']], key: 'massage-hot-stone' },
    { phrases: [['vai'], ['gay'], ['co']], key: 'massage-neck-shoulder' },
    { phrases: [['thu', 'gian'], ['toan', 'than']], key: 'massage' },
  ],
  skincare: [
    { phrases: [['chuyen', 'sau']], key: 'skincare-deep' },
    { phrases: [['diu', 'nhe']], key: 'skincare-gentle' },
    { phrases: [['co', 'ban']], key: 'skincare' },
  ],
  hair: [
    { phrases: [['thao', 'moc'], ['thao', 'duoc']], key: 'hair-herbal' },
    { phrases: [['thu', 'gian']], key: 'hair-relax' },
    { phrases: [['duong', 'sinh']], key: 'hair-spa' },
  ],
};

/** Preserves existing category detection (`massage`, `gội`/`tóc`, otherwise skincare fallback). */
export function detectCatalogCategory(categoryLabel?: string | null): CatalogCategory {
  const name = (typeof categoryLabel === 'string' ? categoryLabel : '').toLocaleLowerCase('vi');
  if (name.includes('massage')) return 'massage';
  if (name.includes('gội') || name.includes('tóc')) return 'hair';
  return 'skincare';
}

/** Strips Vietnamese diacritics, lowercases, and splits into whole alphanumeric words. */
export function tokenizeFoldedWords(text?: string | null): string[] {
  if (typeof text !== 'string' || !text.trim()) return [];
  const folded = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
  return folded.match(/[a-z0-9]+/g) ?? [];
}

function containsWholePhrase(words: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0 || words.length < phrase.length) return false;
  const limit = words.length - phrase.length;
  for (let start = 0; start <= limit; start += 1) {
    let matched = true;
    for (let offset = 0; offset < phrase.length; offset += 1) {
      if (words[start + offset] !== phrase[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

function indexFromId(id: string | number | null | undefined, poolLength: number): number {
  if (typeof id === 'number' && Number.isFinite(id)) {
    return Math.abs(Math.trunc(id)) % poolLength;
  }
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (/^\d+$/.test(trimmed)) {
      let remainder = 0;
      for (const ch of trimmed) {
        remainder = (remainder * 10 + Number(ch)) % poolLength;
      }
      return remainder;
    }
    if (trimmed.length > 0) {
      let hash = 0;
      for (let i = 0; i < trimmed.length; i += 1) {
        hash = (hash * 31 + trimmed.charCodeAt(i)) >>> 0;
      }
      return hash % poolLength;
    }
  }
  return 0;
}

/** Pure deterministic key selector for single services (category first -> whole-word keyword -> id % pool). */
export function selectServiceImageKey(input: Omit<ServiceImageInput, 'imageUrl'>): ServiceImageKey {
  const category = detectCatalogCategory(input.categoryLabel);
  const words = tokenizeFoldedWords(input.title);

  if (words.length > 0) {
    for (const rule of serviceKeywordRules[category]) {
      if (rule.phrases.some(phrase => containsWholePhrase(words, phrase))) {
        return rule.key;
      }
    }
  }

  const pool = servicePools[category];
  return pool[indexFromId(input.id, pool.length)];
}

/** Pure deterministic source resolver prioritizing custom DB image URL over catalog fallback keys. */
export function resolveServiceImageSource(input: ServiceImageInput): ResolvedServiceImageSource {
  const custom = typeof input.imageUrl === 'string' ? input.imageUrl.trim() : '';
  if (custom) {
    return { kind: 'custom', url: custom };
  }
  return { kind: 'catalog', key: selectServiceImageKey(input) };
}

/** Pure deterministic key selector for treatment packages using dedicated `package-*` pools by category and package ID. */
export function selectPackageImageKey(input: PackageImageInput): PackageImageKey {
  const category = detectCatalogCategory(input.categoryName);
  const pool = packagePools[category];
  return pool[indexFromId(input.id, pool.length)];
}
