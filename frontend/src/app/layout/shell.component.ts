import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

interface NavItem {
  label: string;
  icon: string;
  path: string;
  module?: string; // menu shows only if the user has "<module>:read"
}

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  readonly auth = inject(AuthService);

  private readonly allItems: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', path: '/dashboard' },
    { label: 'Employees', icon: 'people', path: '/employees', module: 'employees' },
    { label: 'Departments', icon: 'apartment', path: '/departments', module: 'departments' },
    { label: 'Projects', icon: 'folder', path: '/projects', module: 'projects' },
    { label: 'Tasks', icon: 'task_alt', path: '/tasks', module: 'tasks' },
  ];

  readonly items = computed(() =>
    this.allItems.filter(
      (i) => !i.module || this.auth.hasPermission(i.module, 'read'),
    ),
  );
}