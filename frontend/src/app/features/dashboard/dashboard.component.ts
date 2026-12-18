import { Component, inject, OnInit, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { KanbanColumn, Summary } from './dashboard.models';
import { DashboardService } from './dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboard = inject(DashboardService);

  readonly summary = signal<Summary | null>(null);
  readonly columns = signal<KanbanColumn[]>([]);

  readonly labels: Record<string, string> = {
    todo: 'To Do',
    in_progress: 'In Progress',
    in_review: 'In Review',
    done: 'Done',
  };

  ngOnInit() {
    this.dashboard.summary().subscribe((s) => this.summary.set(s));
    this.dashboard.kanban().subscribe((c) => this.columns.set(c));
  }
}