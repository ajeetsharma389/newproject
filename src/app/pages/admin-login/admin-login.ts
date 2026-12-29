import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {AdminAuth} from '../../services/admin-auth';
import {ContentStore} from '../../services/content-store';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule, MatIconModule, RouterLink],
  templateUrl: './admin-login.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLogin implements OnInit {
  readonly auth = inject(AdminAuth);
  readonly store = inject(ContentStore);
  private readonly router = inject(Router);

  readonly loading = signal<boolean>(true);
  readonly submitting = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly showPassword = signal<boolean>(false);

  readonly loginForm = new FormGroup({
    password: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  readonly setupForm = new FormGroup({
    password: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
    confirmPassword: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  async ngOnInit(): Promise<void> {
    const status = await this.auth.refreshStatus();
    if (status.authenticated) {
      await this.router.navigateByUrl('/cms');
      return;
    }
    this.loading.set(false);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  async onLoginSubmit(): Promise<void> {
    this.errorMessage.set('');
    const password = this.loginForm.controls.password.value;
    if (!password) {
      this.errorMessage.set('Please enter your admin password.');
      return;
    }

    this.submitting.set(true);
    const result = await this.auth.login(password);
    this.submitting.set(false);

    if (!result.ok) {
      this.errorMessage.set(result.error || 'Incorrect admin password.');
      return;
    }

    this.loginForm.reset();
    await this.router.navigateByUrl('/cms');
  }

  async onSetupSubmit(): Promise<void> {
    this.errorMessage.set('');
    const password = this.setupForm.controls.password.value;
    const confirm = this.setupForm.controls.confirmPassword.value;

    if (password.length < 8) {
      this.errorMessage.set('Please choose a password with at least 8 characters.');
      return;
    }

    if (password !== confirm) {
      this.errorMessage.set('Passwords do not match.');
      return;
    }

    this.submitting.set(true);
    const result = await this.auth.setupAdminPassword(password);
    this.submitting.set(false);

    if (!result.ok) {
      this.errorMessage.set(result.error || 'Could not create admin password.');
      return;
    }

    this.setupForm.reset();
    await this.router.navigateByUrl('/cms');
  }
}
