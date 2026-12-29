import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {PATIENT_STAGES, PatientStage} from '../../models/cms.model';
import {ContentStore} from '../../services/content-store';

type StageFilter = 'all' | PatientStage;

@Component({
  selector: 'app-portal',
  imports: [RouterLink, MatIconModule],
  templateUrl: './portal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Portal {
  readonly store = inject(ContentStore);

  readonly stages = PATIENT_STAGES;
  readonly activeStage = signal<StageFilter>('all');

  readonly diagnosisEntries = computed(() =>
    this.store
      .publishedEntries()
      .filter((item) => item.stage === 'Just starting out'),
  );

  readonly clinicEntries = computed(() =>
    this.store
      .publishedEntries()
      .filter((item) => item.stage === 'Choosing an IVF centre'),
  );

  readonly emotionalEntries = computed(() =>
    this.store
      .publishedEntries()
      .filter((item) => item.stage === 'Preparing & coping'),
  );

  readonly showDiagnosis = computed(
    () =>
      this.activeStage() === 'all' ||
      this.activeStage() === 'Just starting out',
  );

  readonly showClinic = computed(
    () =>
      this.activeStage() === 'all' ||
      this.activeStage() === 'Choosing an IVF centre',
  );

  readonly showEmotional = computed(
    () =>
      this.activeStage() === 'all' ||
      this.activeStage() === 'Preparing & coping',
  );

  setStageFilter(stage: StageFilter): void {
    this.activeStage.set(stage);
  }
}
