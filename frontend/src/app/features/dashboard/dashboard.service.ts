import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { KanbanColumn, Summary } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/dashboard`;

  summary() {
    return this.http.get<Summary>(`${this.api}/summary`);
  }

  kanban(projectId?: number) {
    let params = new HttpParams();
    if (projectId) params = params.set('projectId', projectId);
    return this.http.get<KanbanColumn[]>(`${this.api}/kanban`, { params });
  }
}