import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Difficulty, QuizPhase, QuizzesSummary } from './quiz.service';
import { UsersSummary } from './user.service';

export interface DashboardQuiz {
  id: string;
  title: string;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string;
  endTime: string;
  status: string;
  phase: QuizPhase;
  category: { id: string; name: string };
}

export interface DashboardFinishedQuiz extends DashboardQuiz {
  winner: { firstName: string; lastName: string; finalScore: number } | null;
}

export interface DashboardUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isVerified: boolean;
  joinedAt: string;
  avatarUrl: string | null;
}

export interface DashboardOverview {
  generatedAt: string;
  stats: {
    quizzes: QuizzesSummary;
    users: UsersSummary;
    categories: number;
  };
  featured: DashboardQuiz | null;
  comingUp: DashboardQuiz[];
  recentlyFinished: DashboardFinishedQuiz[];
  recentUsers: DashboardUser[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/dashboard`;

  getOverview(): Observable<DashboardOverview> {
    return this.http.get<DashboardOverview>(this.baseUrl);
  }
}