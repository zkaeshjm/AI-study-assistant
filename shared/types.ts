export type LanguageCode = 'en' | 'ur';
export type StudyMode = 'chat' | 'topic';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ModelUsed = 'nim' | 'local';

export interface SourceChunk {
  documentId: string;
  fileName: string;
  chunkIndex: number;
  score: number;
  text: string;
}

export interface AskRequest {
  query_text: string;
  user_id?: string;
  mode?: StudyMode;
  language?: LanguageCode;
  document_ids?: string[];
}

export interface AskResponse {
  query_id: string;
  response_id: string;
  answer: string;
  model_used: ModelUsed;
  provider: string;
  route: string;
  latency_ms: number;
  cached: boolean;
  sources: SourceChunk[];
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'short';
  question: string;
  options: string[];
  correct_answer?: string;
  explanation?: string;
}

export interface QuizRequest {
  topic: string;
  difficulty: Difficulty;
  question_count?: number;
  language?: LanguageCode;
  user_id?: string;
}

export interface QuizResponse {
  quiz_id: string;
  topic: string;
  difficulty: Difficulty;
  questions: QuizQuestion[];
}

export interface QuizAnswer {
  question_id: string;
  answer: string;
}

export interface QuizSubmitRequest {
  quiz_id: string;
  answers: QuizAnswer[];
}

export interface QuizSubmitResponse {
  quiz_result_id: string;
  score: number;
  total_questions: number;
  percentage: number;
}

export interface UploadResponseDocument {
  id: string;
  file_name: string;
  file_path: string;
  created_at: string;
  chunk_count: number;
}

export interface UploadResponse {
  document: UploadResponseDocument;
  message: string;
}

export interface HistoryItem {
  id: string;
  query_text: string;
  model_used: ModelUsed;
  latency_ms: number;
  created_at: string;
}

export interface DashboardStats {
  query_usage: Array<{ label: string; value: number }>;
  quiz_scores: Array<{ label: string; value: number }>;
  topic_breakdown: Array<{ label: string; value: number }>;
  recent_queries: HistoryItem[];
  documents: UploadResponse['document'][];
  totals: {
    queries: number;
    documents: number;
    quizzes: number;
    avg_latency_ms: number;
    avg_score: number;
  };
}
