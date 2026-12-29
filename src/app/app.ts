import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule, MatIconRegistry} from '@angular/material/icon';
import {NavigationEnd, Router, RouterLink, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ContentStore} from './services/content-store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, MatIconModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly iconRegistry = inject(MatIconRegistry);
  private readonly router = inject(Router);
  readonly store = inject(ContentStore);

  readonly activeUrl = signal<string>('/');

  constructor() {
    this.iconRegistry.setDefaultFontSetClass('material-symbols-outlined');
    this.activeUrl.set(this.router.url);

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.activeUrl.set(event.urlAfterRedirects);
      });
  }

  isAdminShell(): boolean {
    const clean = this.activeUrl().split('?')[0].split('#')[0];
    return clean.startsWith('/cms') || clean.startsWith('/admin');
  }

  isPortalRoute(): boolean {
    const clean = this.activeUrl().split('?')[0].split('#')[0];
    return clean === '/' || clean === '' || clean.startsWith('/portal');
  }

  isChecklistRoute(): boolean {
    const clean = this.activeUrl().split('?')[0].split('#')[0];
    return clean.startsWith('/checklist');
  }

  isCostsRoute(): boolean {
    const clean = this.activeUrl().split('?')[0].split('#')[0];
    return clean.startsWith('/costs');
  }

  isGuidesActive(): boolean {
    return this.isPortalRoute() && !this.activeUrl().includes('#emotions');
  }

  isEmotionsActive(): boolean {
    return this.isPortalRoute() && this.activeUrl().includes('#emotions');
  }
}
