import {isPlatformBrowser} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {
  CMS_CATEGORIES,
  CategoryFilter,
  CmsCategory,
  CmsEntry,
  CmsStatus,
  CostEstimateItem,
  PATIENT_STAGES,
  PatientStage,
  SitePagesConfig,
} from '../../models/cms.model';
import {AdminAuth} from '../../services/admin-auth';
import {ContentStore} from '../../services/content-store';

interface FilterChip {
  value: CategoryFilter;
  label: string;
}

type CmsTab = 'library' | 'pages' | 'costs';

@Component({
  selector: 'app-cms',
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  templateUrl: './cms.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cms {
  readonly store = inject(ContentStore);
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly titleInput =
    viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private readonly costLabelInput =
    viewChild<ElementRef<HTMLInputElement>>('costLabelInput');
  private readonly importInput =
    viewChild<ElementRef<HTMLInputElement>>('importInput');

  readonly categories = CMS_CATEGORIES;
  readonly stages = PATIENT_STAGES;

  readonly filterChips: readonly FilterChip[] = [
    {value: 'all', label: 'All'},
    {value: 'Guide', label: 'Guides'},
    {value: 'Checklist', label: 'Checklist'},
    {value: 'INR Cost', label: 'INR Costs'},
    {value: 'AI Q&A', label: 'AI Q&A'},
  ];

  readonly activeTab = signal<CmsTab>('library');

  // --- Content Library state ---
  readonly activeId = signal<number | null>(null);
  readonly activeCatFilter = signal<CategoryFilter>('all');
  readonly editorHeading = signal<string>('Edit content');
  readonly editorStatus = signal<CmsStatus>('Published');
  readonly formSubmitted = signal<boolean>(false);

  readonly searchControl = new FormControl<string>('', {nonNullable: true});
  private readonly searchTerm = toSignal(this.searchControl.valueChanges, {
    initialValue: '',
  });

  readonly editorForm = new FormGroup({
    title: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    category: new FormControl<CmsCategory>('Guide', {nonNullable: true}),
    stage: new FormControl<PatientStage>('Just starting out', {
      nonNullable: true,
    }),
    meta: new FormControl<string>('', {nonNullable: true}),
    body: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  readonly previewTitle = signal<string>('Untitled guide');
  readonly previewStage = signal<PatientStage>('Just starting out');
  readonly previewMeta = signal<string>('');
  readonly previewBody = signal<string>(
    'Your plain-language summary will appear here.',
  );
  readonly wordCount = signal<number>(0);

  // --- Page Contents form ---
  readonly pagesForm = new FormGroup({
    brandName: new FormControl<string>('', {nonNullable: true}),
    brandTagline: new FormControl<string>('', {nonNullable: true}),
    portalKicker: new FormControl<string>('', {nonNullable: true}),
    portalHeadline: new FormControl<string>('', {nonNullable: true}),
    portalDescription: new FormControl<string>('', {nonNullable: true}),
    portalPrimaryCta: new FormControl<string>('', {nonNullable: true}),
    portalSecondaryCta: new FormControl<string>('', {nonNullable: true}),
    diagnosisHeading: new FormControl<string>('', {nonNullable: true}),
    diagnosisDescription: new FormControl<string>('', {nonNullable: true}),
    clinicsHeading: new FormControl<string>('', {nonNullable: true}),
    clinicsDescription: new FormControl<string>('', {nonNullable: true}),
    emotionsHeading: new FormControl<string>('', {nonNullable: true}),
    emotionsDescription: new FormControl<string>('', {nonNullable: true}),
    checklistKicker: new FormControl<string>('', {nonNullable: true}),
    checklistHeading: new FormControl<string>('', {nonNullable: true}),
    checklistDescription: new FormControl<string>('', {nonNullable: true}),
    costsKicker: new FormControl<string>('', {nonNullable: true}),
    costsHeading: new FormControl<string>('', {nonNullable: true}),
    costsDescription: new FormControl<string>('', {nonNullable: true}),
    costsNote: new FormControl<string>('', {nonNullable: true}),
  });

  // --- INR Estimator Item form ---
  readonly activeCostId = signal<string | null>(null);
  readonly costHeading = signal<string>('Edit estimator item');
  readonly costFormSubmitted = signal<boolean>(false);

  readonly costForm = new FormGroup({
    label: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    detail: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    minInr: new FormControl<number>(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
    maxInr: new FormControl<number>(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
    required: new FormControl<boolean>(false, {nonNullable: true}),
    defaultSelected: new FormControl<boolean>(false, {nonNullable: true}),
  });

  readonly filteredEntries = computed(() => {
    const filter = this.activeCatFilter();
    const query = this.searchTerm().trim().toLowerCase();

    return this.store.entries().filter((item) => {
      const matchesCat = filter === 'all' || item.category === filter;
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.body.toLowerCase().includes(query) ||
        item.meta.toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  });

  readonly entryCountLabel = computed(() => {
    const count = this.filteredEntries().length;
    return count === 1 ? '1 entry' : `${count} entries`;
  });

  readonly canDelete = computed(
    () => this.activeId() !== null && this.store.entries().length > 1,
  );

  readonly canDeleteCost = computed(
    () => this.activeCostId() !== null && this.store.costItems().length > 1,
  );

  constructor() {
    this.editorForm.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.syncLivePreview());

    const initialEntries = this.store.entries();
    if (initialEntries.length > 0) {
      this.selectEntry(initialEntries[0].id);
    } else {
      this.startNewEntry();
    }

    this.syncPagesForm(this.store.sitePages());

    const initialCosts = this.store.costItems();
    if (initialCosts.length > 0) {
      this.selectCostItem(initialCosts[0].id);
    }
  }

  setTab(tab: CmsTab): void {
    this.activeTab.set(tab);
    if (tab === 'pages') {
      this.syncPagesForm(this.store.sitePages());
    }
  }

  // --- Library Actions ---
  setCategoryFilter(filter: CategoryFilter): void {
    this.activeCatFilter.set(filter);
  }

  clearFilters(): void {
    this.activeCatFilter.set('all');
    this.searchControl.setValue('');
  }

  selectEntry(id: number): void {
    const item = this.store.entries().find((entry) => entry.id === id);
    if (!item) return;

    this.activeId.set(item.id);
    this.editorHeading.set('Edit content');
    this.editorStatus.set(item.status);
    this.formSubmitted.set(false);

    this.editorForm.setValue({
      title: item.title,
      category: item.category,
      stage: item.stage,
      meta: item.meta,
      body: item.body,
    });
    this.editorForm.markAsPristine();
    this.editorForm.markAsUntouched();
    this.syncLivePreview();
  }

  startNewEntry(): void {
    this.activeId.set(null);
    this.editorHeading.set('New content');
    this.editorStatus.set('Draft');
    this.formSubmitted.set(false);

    this.editorForm.setValue({
      title: '',
      category: 'Guide',
      stage: 'Just starting out',
      meta: '',
      body: '',
    });
    this.editorForm.markAsPristine();
    this.editorForm.markAsUntouched();
    this.syncLivePreview();

    setTimeout(() => {
      this.titleInput()?.nativeElement.focus();
    }, 0);
  }

  saveEntry(status: CmsStatus): void {
    this.formSubmitted.set(true);
    const raw = this.editorForm.getRawValue();
    const title = raw.title.trim();
    const body = raw.body.trim();

    if (!title || !body) {
      this.editorForm.markAllAsTouched();
      this.store.showToast(
        'Please add both a title and plain-language content before saving.',
        'error',
      );
      return;
    }

    const saved = this.store.saveEntry({
      id: this.activeId(),
      title,
      category: raw.category,
      stage: raw.stage,
      meta: raw.meta,
      status,
      body,
    });

    this.activeId.set(saved.id);
    this.editorHeading.set('Edit content');
    this.editorStatus.set(saved.status);
    this.editorForm.markAsPristine();
    this.syncLivePreview();
  }

  onSubmit(): void {
    this.saveEntry('Published');
  }

  deleteCurrentEntry(): void {
    const id = this.activeId();
    if (id === null) return;

    const nextEntry = this.store.deleteEntry(id);
    if (nextEntry) {
      this.selectEntry(nextEntry.id);
    }
  }

  undoLastDelete(): void {
    const undoEntry = this.store.toast()?.undoEntry;
    if (!undoEntry) return;
    this.store.restoreEntry(undoEntry);
    this.selectEntry(undoEntry.id);
  }

  resetLibrary(): void {
    const first = this.store.resetLibraryToDefaults();
    this.clearFilters();
    this.selectEntry(first.id);
  }

  isFieldInvalid(controlName: 'title' | 'body'): boolean {
    const control = this.editorForm.controls[controlName];
    const value = control.value.trim();
    return (control.touched || this.formSubmitted()) && value.length === 0;
  }

  isEntrySelected(entry: CmsEntry): boolean {
    return entry.id === this.activeId();
  }

  // --- Page Contents Actions ---
  savePages(): void {
    const raw = this.pagesForm.getRawValue();
    this.store.saveSitePages(raw, 'All page contents');
    this.pagesForm.markAsPristine();
  }

  resetPages(): void {
    const defaults = this.store.resetSitePages();
    this.syncPagesForm(defaults);
  }

  // --- INR Estimator Actions ---
  selectCostItem(id: string): void {
    const item = this.store.costItems().find((c) => c.id === id);
    if (!item) return;

    this.activeCostId.set(item.id);
    this.costHeading.set('Edit estimator item');
    this.costFormSubmitted.set(false);
    this.costForm.setValue({
      label: item.label,
      detail: item.detail,
      minInr: item.minInr,
      maxInr: item.maxInr,
      required: Boolean(item.required),
      defaultSelected: Boolean(item.defaultSelected),
    });
    this.costForm.markAsPristine();
  }

  startNewCostItem(): void {
    this.activeCostId.set(null);
    this.costHeading.set('New estimator item');
    this.costFormSubmitted.set(false);
    this.costForm.setValue({
      label: '',
      detail: '',
      minInr: 5000,
      maxInr: 15000,
      required: false,
      defaultSelected: false,
    });
    this.costForm.markAsPristine();

    setTimeout(() => {
      this.costLabelInput()?.nativeElement.focus();
    }, 0);
  }

  saveCostItem(): void {
    this.costFormSubmitted.set(true);
    const raw = this.costForm.getRawValue();
    const label = raw.label.trim();
    const detail = raw.detail.trim();

    if (!label || !detail) {
      this.store.showToast(
        'Please enter both a label and description for the cost item.',
        'error',
      );
      return;
    }

    const saved = this.store.saveCostItem({
      id: this.activeCostId() ?? '',
      label,
      detail,
      minInr: Number(raw.minInr) || 0,
      maxInr: Number(raw.maxInr) || 0,
      required: raw.required,
      defaultSelected: raw.defaultSelected,
    });

    this.selectCostItem(saved.id);
  }

  deleteCurrentCostItem(): void {
    const id = this.activeCostId();
    if (!id) return;
    const next = this.store.deleteCostItem(id);
    if (next) {
      this.selectCostItem(next.id);
    }
  }

  resetCostItems(): void {
    const defaults = this.store.resetCostItems();
    if (defaults.length > 0) {
      this.selectCostItem(defaults[0].id);
    }
  }

  isCostFieldInvalid(controlName: 'label' | 'detail'): boolean {
    const control = this.costForm.controls[controlName];
    return (
      (control.touched || this.costFormSubmitted()) &&
      control.value.trim().length === 0
    );
  }

  isCostSelected(item: CostEstimateItem): boolean {
    return item.id === this.activeCostId();
  }

  formatInr(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  // --- Backup Export / Import ---
  exportBackup(): void {
    if (!this.isBrowser) return;
    const json = this.store.createBackupJson();
    const blob = new Blob([json], {type: 'application/json'});
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aarav-cms-backup.json';
    link.click();
    window.URL.revokeObjectURL(url);
    this.store.showToast('CMS backup downloaded (aarav-cms-backup.json).');
  }

  triggerImport(): void {
    this.importInput()?.nativeElement.click();
  }

  onImportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const ok = this.store.importBackupJson(content);
      if (ok) {
        const entries = this.store.entries();
        if (entries.length > 0) {
          this.selectEntry(entries[0].id);
        }
        this.syncPagesForm(this.store.sitePages());
        const costs = this.store.costItems();
        if (costs.length > 0) {
          this.selectCostItem(costs[0].id);
        }
      }
      input.value = '';
    };
    reader.readAsText(file);
  }

  async signOut(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/admin/login');
  }

  private syncPagesForm(pages: SitePagesConfig): void {
    this.pagesForm.setValue({...pages});
    this.pagesForm.markAsPristine();
  }

  private syncLivePreview(): void {
    const raw = this.editorForm.getRawValue();
    const trimmedTitle = raw.title.trim();
    const trimmedBody = raw.body.trim();

    this.previewTitle.set(trimmedTitle || 'Untitled guide');
    this.previewStage.set(raw.stage);
    this.previewMeta.set(raw.meta.trim());
    this.previewBody.set(
      trimmedBody || 'Your plain-language summary will appear here.',
    );

    const words = trimmedBody
      ? trimmedBody.split(/\s+/).filter(Boolean).length
      : 0;
    this.wordCount.set(words);
  }
}
