import catalogJson from '../catalog/models.json';
import type { CatalogModel, ModelCategory, RamTier } from '../types';

const CATALOG: CatalogModel[] = catalogJson.models as CatalogModel[];

export function getAllCatalogModels(): CatalogModel[] {
  return CATALOG;
}

export function getCatalogModelById(id: string): CatalogModel | undefined {
  return CATALOG.find(m => m.id === id);
}

export function modelFitsTier(model: CatalogModel, tier: RamTier): boolean {
  return model.minTier <= tier;
}

export function filterCatalogModels(opts: {
  tier: RamTier;
  showAllTiers: boolean;
  category: ModelCategory | 'all';
  query: string;
}): CatalogModel[] {
  const q = opts.query.trim().toLowerCase();
  const filtered = CATALOG.filter(model => {
    if (!opts.showAllTiers && !modelFitsTier(model, opts.tier)) return false;
    if (opts.category !== 'all' && model.category !== opts.category) return false;
    if (!q) return true;
    return (
      model.name.toLowerCase().includes(q) ||
      model.category.toLowerCase().includes(q) ||
      model.description.toLowerCase().includes(q) ||
      model.whyThisModel.toLowerCase().includes(q)
    );
  });

  // Sort: recommended for current tier first, then fits-tier before above-tier, then size asc
  return filtered.sort((a, b) => {
    const aRec = a.recommendedForTiers?.includes(opts.tier) ? 1 : 0;
    const bRec = b.recommendedForTiers?.includes(opts.tier) ? 1 : 0;
    if (aRec !== bRec) return bRec - aRec;
    const aFits = modelFitsTier(a, opts.tier) ? 1 : 0;
    const bFits = modelFitsTier(b, opts.tier) ? 1 : 0;
    if (aFits !== bFits) return bFits - aFits;
    return a.sizeMb - b.sizeMb;
  });
}

export const CATEGORY_LABELS: Record<ModelCategory, string> = {
  chat: 'Chat',
  coding: 'Coding',
  image: 'Image',
  vision: 'Vision',
  voice: 'Voice',
};
