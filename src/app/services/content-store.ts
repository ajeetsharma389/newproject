import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {
  COST_ESTIMATE_ITEMS,
  CmsBackupPayload,
  CmsCategory,
  CmsEntry,
  CmsStatus,
  CostEstimateItem,
  DEFAULT_SITE_PAGES,
  INITIAL_CMS_ENTRIES,
  PatientStage,
  SitePagesConfig,
  ToastMessage,
} from '../models/cms.model';

const ENTRIES_STORAGE_KEY = 'aarav_cms_entries_v1';
const CHECKLIST_STORAGE_KEY = 'aarav_checklist_completed_v1';
const SITE_PAGES_STORAGE_KEY = 'aarav_site_pages_v1';
const COST_ITEMS_STORAGE_KEY = 'aarav_cost_items_v1';

export interface SaveEntryInput {
  id: number | null;
  title: string;
  category: CmsCategory;
  stage: PatientStage;
  meta: string;
  status: CmsStatus;
  body: string;
}

@Injectable({providedIn: 'root'})
export class ContentStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly entriesSignal = signal<CmsEntry[]>(this.loadEntries());
  private readonly sitePagesSignal = signal<SitePagesConfig>(
    this.loadSitePages(),
  );
  private readonly costItemsSignal = signal<CostEstimateItem[]>(
    this.loadCostItems(),
  );
  private readonly completedChecklistIdsSignal = signal<number[]>(
    this.loadCompletedChecklistIds(),
  );
  readonly toast = signal<ToastMessage | null>(null);

  readonly entries = this.entriesSignal.asReadonly();
  readonly sitePages = this.sitePagesSignal.asReadonly();
  readonly costItems = this.costItemsSignal.asReadonly();
  readonly completedChecklistIds = this.completedChecklistIdsSignal.asReadonly();

  readonly publishedEntries = computed(() =>
    this.entriesSignal().filter((item) => item.status === 'Published'),
  );

  readonly publishedGuides = computed(() =>
    this.publishedEntries().filter(
      (item) => item.category === 'Guide' || item.category === 'AI Q&A',
    ),
  );

  readonly publishedChecklists = computed(() =>
    this.publishedEntries().filter((item) => item.category === 'Checklist'),
  );

  readonly publishedCosts = computed(() =>
    this.publishedEntries().filter((item) => item.category === 'INR Cost'),
  );

  readonly draftCount = computed(
    () => this.entriesSignal().filter((item) => item.status === 'Draft').length,
  );

  readonly publishedCount = computed(() => this.publishedEntries().length);

  saveEntry(input: SaveEntryInput): CmsEntry {
    const trimmedTitle = input.title.trim();
    const trimmedBody = input.body.trim();
    const trimmedMeta = input.meta.trim();
    const now = new Date().toISOString();

    let saved: CmsEntry;

    if (input.id === null) {
      saved = {
        id: Date.now(),
        title: trimmedTitle,
        category: input.category,
        stage: input.stage,
        meta: trimmedMeta,
        status: input.status,
        body: trimmedBody,
        updatedAt: now,
      };
      this.entriesSignal.update((list) => [saved, ...list]);
    } else {
      const existing = this.entriesSignal().find((item) => item.id === input.id);
      saved = {
        id: input.id,
        title: trimmedTitle,
        category: input.category,
        stage: input.stage,
        meta: trimmedMeta,
        status: input.status,
        body: trimmedBody,
        updatedAt: now,
      };
      if (existing) {
        this.entriesSignal.update((list) =>
          list.map((item) => (item.id === input.id ? saved : item)),
        );
      } else {
        this.entriesSignal.update((list) => [saved, ...list]);
      }
    }

    this.persistEntries();
    this.showToast(`"${saved.title}" saved as ${saved.status}.`);
    return saved;
  }

  deleteEntry(id: number): CmsEntry | null {
    const current = this.entriesSignal();
    if (current.length <= 1) {
      this.showToast('Keep at least one entry in the content library.', 'error');
      return null;
    }

    const removed = current.find((item) => item.id === id);
    if (!removed) return null;

    const remaining = current.filter((item) => item.id !== id);
    this.entriesSignal.set(remaining);
    this.persistEntries();

    this.completedChecklistIdsSignal.update((ids) =>
      ids.filter((itemId) => itemId !== id),
    );
    this.persistChecklistIds();

    this.toast.set({
      text: 'Entry removed from library.',
      tone: 'info',
      undoEntry: removed,
    });

    return remaining[0];
  }

  restoreEntry(entry: CmsEntry): void {
    const exists = this.entriesSignal().some((item) => item.id === entry.id);
    if (exists) return;

    this.entriesSignal.update((list) => [entry, ...list]);
    this.persistEntries();
    this.showToast(`"${entry.title}" restored to library.`);
  }

  saveSitePages(next: SitePagesConfig, label = 'Page contents'): void {
    this.sitePagesSignal.set({...next});
    this.persistSitePages();
    this.showToast(`${label} saved and published live.`);
  }

  resetSitePages(): SitePagesConfig {
    const defaults = {...DEFAULT_SITE_PAGES};
    this.sitePagesSignal.set(defaults);
    this.persistSitePages();
    this.showToast('Default page contents restored.');
    return defaults;
  }

  saveCostItem(item: CostEstimateItem): CostEstimateItem {
    const cleaned: CostEstimateItem = {
      id: item.id || `cost-${Date.now()}`,
      label: item.label.trim(),
      detail: item.detail.trim(),
      minInr: Math.max(0, Math.round(item.minInr)),
      maxInr: Math.max(Math.round(item.minInr), Math.round(item.maxInr)),
      required: Boolean(item.required),
      defaultSelected: Boolean(item.required || item.defaultSelected),
    };

    const exists = this.costItemsSignal().some((c) => c.id === cleaned.id);
    if (exists) {
      this.costItemsSignal.update((list) =>
        list.map((c) => (c.id === cleaned.id ? cleaned : c)),
      );
    } else {
      this.costItemsSignal.update((list) => [...list, cleaned]);
    }

    this.persistCostItems();
    this.showToast(`"${cleaned.label}" updated in INR estimator.`);
    return cleaned;
  }

  deleteCostItem(id: string): CostEstimateItem | null {
    const current = this.costItemsSignal();
    if (current.length <= 1) {
      this.showToast('Keep at least one item in the INR estimator.', 'error');
      return null;
    }

    const remaining = current.filter((item) => item.id !== id);
    this.costItemsSignal.set(remaining);
    this.persistCostItems();
    this.showToast('Cost item removed from estimator.');
    return remaining[0];
  }

  resetCostItems(): CostEstimateItem[] {
    const defaults = COST_ESTIMATE_ITEMS.map((item) => ({...item}));
    this.costItemsSignal.set(defaults);
    this.persistCostItems();
    this.showToast('Default INR estimator items restored.');
    return defaults;
  }

  toggleChecklistItem(id: number): void {
    this.completedChecklistIdsSignal.update((ids) =>
      ids.includes(id) ? ids.filter((itemId) => itemId !== id) : [...ids, id],
    );
    this.persistChecklistIds();
  }

  resetChecklist(): void {
    this.completedChecklistIdsSignal.set([]);
    this.persistChecklistIds();
  }

  resetLibraryToDefaults(): CmsEntry {
    const defaults = INITIAL_CMS_ENTRIES.map((item) => ({...item}));
    this.entriesSignal.set(defaults);
    this.persistEntries();
    this.showToast('Sample Aarav library restored.');
    return defaults[0];
  }

  createBackupJson(): string {
    const payload: CmsBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: this.entriesSignal(),
      sitePages: this.sitePagesSignal(),
      costItems: this.costItemsSignal(),
    };
    return JSON.stringify(payload, null, 2);
  }

  importBackupJson(raw: string): boolean {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) {
        this.showToast('Invalid JSON backup file.', 'error');
        return false;
      }

      const record = parsed as Record<string, unknown>;
      const entries = record['entries'];
      if (Array.isArray(entries) && entries.length > 0) {
        const validEntries = entries.filter((item): item is CmsEntry =>
          this.isValidEntry(item),
        );
        if (validEntries.length > 0) {
          this.entriesSignal.set(validEntries);
          this.persistEntries();
        }
      }

      const pages = record['sitePages'];
      if (typeof pages === 'object' && pages !== null) {
        const merged: SitePagesConfig = {
          ...DEFAULT_SITE_PAGES,
          ...this.sanitizeSitePages(pages as Record<string, unknown>),
        };
        this.sitePagesSignal.set(merged);
        this.persistSitePages();
      }

      const costs = record['costItems'];
      if (Array.isArray(costs) && costs.length > 0) {
        const validCosts = costs.filter((item): item is CostEstimateItem =>
          this.isValidCostItem(item),
        );
        if (validCosts.length > 0) {
          this.costItemsSignal.set(validCosts);
          this.persistCostItems();
        }
      }

      this.showToast('CMS backup imported and published across all pages.');
      return true;
    } catch {
      this.showToast('Could not read backup file. Please check JSON format.', 'error');
      return false;
    }
  }

  showToast(text: string, tone: 'info' | 'error' = 'info'): void {
    this.toast.set({text, tone});
  }

  dismissToast(): void {
    this.toast.set(null);
  }

  private loadEntries(): CmsEntry[] {
    if (!this.isBrowser) {
      return INITIAL_CMS_ENTRIES.map((item) => ({...item}));
    }

    try {
      const raw = window.localStorage.getItem(ENTRIES_STORAGE_KEY);
      if (!raw) {
        return INITIAL_CMS_ENTRIES.map((item) => ({...item}));
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return INITIAL_CMS_ENTRIES.map((item) => ({...item}));
      }
      const valid = parsed.filter((item): item is CmsEntry =>
        this.isValidEntry(item),
      );
      return valid.length > 0
        ? valid
        : INITIAL_CMS_ENTRIES.map((item) => ({...item}));
    } catch {
      return INITIAL_CMS_ENTRIES.map((item) => ({...item}));
    }
  }

  private loadSitePages(): SitePagesConfig {
    if (!this.isBrowser) return {...DEFAULT_SITE_PAGES};
    try {
      const raw = window.localStorage.getItem(SITE_PAGES_STORAGE_KEY);
      if (!raw) return {...DEFAULT_SITE_PAGES};
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) {
        return {...DEFAULT_SITE_PAGES};
      }
      return {
        ...DEFAULT_SITE_PAGES,
        ...this.sanitizeSitePages(parsed as Record<string, unknown>),
      };
    } catch {
      return {...DEFAULT_SITE_PAGES};
    }
  }

  private loadCostItems(): CostEstimateItem[] {
    if (!this.isBrowser) {
      return COST_ESTIMATE_ITEMS.map((item) => ({...item}));
    }
    try {
      const raw = window.localStorage.getItem(COST_ITEMS_STORAGE_KEY);
      if (!raw) return COST_ESTIMATE_ITEMS.map((item) => ({...item}));
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return COST_ESTIMATE_ITEMS.map((item) => ({...item}));
      }
      const valid = parsed.filter((item): item is CostEstimateItem =>
        this.isValidCostItem(item),
      );
      return valid.length > 0
        ? valid
        : COST_ESTIMATE_ITEMS.map((item) => ({...item}));
    } catch {
      return COST_ESTIMATE_ITEMS.map((item) => ({...item}));
    }
  }

  private loadCompletedChecklistIds(): number[] {
    if (!this.isBrowser) return [];
    try {
      const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id): id is number => typeof id === 'number');
    } catch {
      return [];
    }
  }

  private persistEntries(): void {
    this.saveStorage(ENTRIES_STORAGE_KEY, this.entriesSignal());
  }

  private persistSitePages(): void {
    this.saveStorage(SITE_PAGES_STORAGE_KEY, this.sitePagesSignal());
  }

  private persistCostItems(): void {
    this.saveStorage(COST_ITEMS_STORAGE_KEY, this.costItemsSignal());
  }

  private persistChecklistIds(): void {
    this.saveStorage(CHECKLIST_STORAGE_KEY, this.completedChecklistIdsSignal());
  }

  private saveStorage(key: string, value: unknown): void {
    if (!this.isBrowser) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }

  private sanitizeSitePages(
    record: Record<string, unknown>,
  ): Partial<SitePagesConfig> {
    const keys: (keyof SitePagesConfig)[] = [
      'brandName',
      'brandTagline',
      'portalKicker',
      'portalHeadline',
      'portalDescription',
      'portalPrimaryCta',
      'portalSecondaryCta',
      'diagnosisHeading',
      'diagnosisDescription',
      'clinicsHeading',
      'clinicsDescription',
      'emotionsHeading',
      'emotionsDescription',
      'checklistKicker',
      'checklistHeading',
      'checklistDescription',
      'costsKicker',
      'costsHeading',
      'costsDescription',
      'costsNote',
    ];
    const clean: Partial<SitePagesConfig> = {};
    for (const key of keys) {
      const val = record[key];
      if (typeof val === 'string') {
        clean[key] = val;
      }
    }
    return clean;
  }

  private isValidEntry(value: unknown): value is CmsEntry {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    return (
      typeof record['id'] === 'number' &&
      typeof record['title'] === 'string' &&
      typeof record['category'] === 'string' &&
      typeof record['stage'] === 'string' &&
      typeof record['body'] === 'string' &&
      typeof record['status'] === 'string'
    );
  }

  private isValidCostItem(value: unknown): value is CostEstimateItem {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    return (
      typeof record['id'] === 'string' &&
      typeof record['label'] === 'string' &&
      typeof record['detail'] === 'string' &&
      typeof record['minInr'] === 'number' &&
      typeof record['maxInr'] === 'number'
    );
  }
}
