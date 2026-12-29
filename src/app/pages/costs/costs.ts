import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {CostEstimateItem} from '../../models/cms.model';
import {ContentStore} from '../../services/content-store';

@Component({
  selector: 'app-costs',
  imports: [RouterLink, MatIconModule],
  templateUrl: './costs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Costs {
  readonly store = inject(ContentStore);

  readonly estimateItems = computed(() => this.store.costItems());

  readonly toggledOverrides = signal<Record<string, boolean>>({});

  readonly publishedCosts = computed(() => this.store.publishedCosts());

  readonly totalMin = computed(() =>
    this.estimateItems()
      .filter((item) => this.isSelected(item))
      .reduce((sum, item) => sum + item.minInr, 0),
  );

  readonly totalMax = computed(() =>
    this.estimateItems()
      .filter((item) => this.isSelected(item))
      .reduce((sum, item) => sum + item.maxInr, 0),
  );

  readonly formattedRange = computed(
    () => `${this.formatInr(this.totalMin())} – ${this.formatInr(this.totalMax())}`,
  );

  isSelected(item: CostEstimateItem): boolean {
    if (item.required) return true;
    const overrides = this.toggledOverrides();
    return overrides[item.id] !== undefined
      ? overrides[item.id]
      : item.defaultSelected;
  }

  toggleItem(item: CostEstimateItem): void {
    if (item.required) return;
    const nextValue = !this.isSelected(item);
    this.toggledOverrides.update((prev) => ({
      ...prev,
      [item.id]: nextValue,
    }));
  }

  formatInr(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  }
}
