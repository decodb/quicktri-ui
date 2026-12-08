import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface CreateQuizPayload {
  title: string;
  description?: string;
  categoryId: string;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string; // ISO 8601, UTC
  endTime: string;
}

export interface CreatedQuiz {
  id: string;
  title: string;
  description: string | null;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string;
  endTime: string;
  status: string;
  createdAt: string;
  category: { id: string; name: string };
  // 'failed' means the quiz was saved but its emails could not be queued
  notifications: 'scheduled' | 'failed';
}

@Injectable({ providedIn: 'root' })
export class QuizService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/quizzes`;

  create(payload: CreateQuizPayload): Observable<CreatedQuiz> {
    return this.http.post<CreatedQuiz>(this.baseUrl, payload);
  }
}