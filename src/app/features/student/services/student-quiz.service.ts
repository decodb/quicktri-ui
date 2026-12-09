import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuizPhase = 'upcoming' | 'live' | 'completed' | 'cancelled';
export type StudentQuizPhase = 'upcoming' | 'live' | 'completed';
export type StudentSortField = 'startTime' | 'title';
export type SortOrder = 'asc' | 'desc';

export interface StudentQuiz {
  id: string;
  title: string;
  description: string | null;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string;
  endTime: string;
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  phase: QuizPhase;
  category: { id: string; name: string };
  result: { finalScore: number; rank: number } | null;
}

export interface StudentQuizzesSummary {
  total: number;
  upcoming: number;
  live: number;
  completed: number;
}

export interface StudentQuizzesQuery {
  page: number;
  limit: number;
  search?: string;
  phase?: StudentQuizPhase;
  difficulty?: Difficulty;
  sortBy: StudentSortField;
  order: SortOrder;
}

@Injectable({ providedIn: 'root' })
export class StudentQuizService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/student/quizzes`;

  getQuizzes(query: StudentQuizzesQuery): Observable<PaginatedResponse<StudentQuiz>> {
    let params = new HttpParams();

    // undefined values are skipped, so empty filters never reach the URL
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<PaginatedResponse<StudentQuiz>>(this.baseUrl, { params });
  }

  getSummary(): Observable<StudentQuizzesSummary> {
    return this.http.get<StudentQuizzesSummary>(`${this.baseUrl}/summary`);
  }
}
