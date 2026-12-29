import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {ContentStore} from '../../services/content-store';

type ChecklistFilter = 'all' | 'remaining' | 'completed';

@Component({
  selector: 'app-checklist',
  imports: [RouterLink, MatIconModule],
  templateUrl: './checklist.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checklist {
  readonly store = inject(ContentStore);

  readonly filter = signal<ChecklistFilter>('all');

  readonly checklistItems = computed(() => this.store.publishedChecklists());

  readonly completedCount = computed(() => {
    const doneIds = this.store.completedChecklistIds();
    return this.checklistItems().filter((item) => doneIds.includes(item.id)).length;
  });

  readonly progressPercent = computed(() => {
    const total = this.checklistItems().length;
    if (total === 0) return 0;
    return Math.round((this.completedCount() / total) * 100);
  });

  readonly filteredItems = computed(() => {
    const mode = this.filter();
    const doneIds = this.store.completedChecklistIds();
    return this.checklistItems().filter((item) => {
      const done = doneIds.includes(item.id);
      if (mode === 'completed') return done;
      if (mode === 'remaining') return !done;
      return true;
    });
  });

  isCompleted(id: number): boolean {
    return this.store.completedChecklistIds().includes(id);
  }

  toggleItem(id: number): void {
    this.store.toggleChecklistItem(id);
  }

  setFilter(next: ChecklistFilter): void {
    this.filter.set(next);
  }

  resetAll(): void {
    this.store.resetChecklist();
  }
}
