/** Shared types for LECTURE TO NOTE */

export type ContentType =
  | 'audio'
  | 'video'
  | 'pdf'
  | 'docx'
  | 'doc'
  | 'txt'
  | 'markdown'
  | 'image'
  | 'pptx'
  | 'xlsx'
  | 'link'
  | 'text'
  | 'mixed';

export type ProcessingStatus =
  | 'waiting'
  | 'uploading'
  | 'uploaded'
  | 'processing'
  | 'extracting'
  | 'transcribing'
  | 'cleaning'
  | 'analyzing'
  | 'generating_notes'
  | 'complete'
  | 'failed';

export type NoteStyle = 'quick' | 'standard' | 'detailed' | 'exam_focused';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type OutputFormat =
  | 'notes'
  | 'qa'
  | 'revision'
  | 'flashcards'
  | 'exam_questions'
  | 'study_guide';

export type StudyMode = 'exam_preparation' | 'quick_revision' | 'deep_learning' | 'standard';

export type QuestionType = 'mcq' | 'short' | 'long' | 'viva' | 'mixed';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';

export type GeneratedFileType = 'txt' | 'md' | 'pdf' | 'docx' | 'csv' | 'pptx';

export interface SessionSettings {
  noteStyle: NoteStyle;
  difficulty: Difficulty;
  outputFormat: OutputFormat;
  studyMode: StudyMode;
}

export interface SourceReference {
  id: string;
  label: string;
  type: 'transcript' | 'document' | 'page' | 'topic' | 'notes';
  page?: number;
  topic?: string;
  excerpt?: string;
}

export interface KnowledgeChunk {
  id: string;
  content: string;
  topic?: string;
  source?: SourceReference;
  tokens?: number;
}

export interface StructuredKnowledge {
  extractedText: string;
  transcript?: string;
  topics: string[];
  subtopics: string[];
  concepts: string[];
  definitions: Array<{ term: string; definition: string; source?: SourceReference }>;
  examples: string[];
  formulas: string[];
  questions: string[];
  examPoints: string[];
  chunks: KnowledgeChunk[];
  summary?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  sources?: SourceReference[];
  suggestedActions?: string[];
  isSourceBased?: boolean;
  isGeneralKnowledge?: boolean;
  attachments?: Array<{ name: string; type: string }>;
}

export interface GeneratedFile {
  id: string;
  name: string;
  type: GeneratedFileType;
  path: string;
  size: number;
  createdAt: string;
  mimeType: string;
}

export interface SessionSourceMeta {
  originalName: string;
  contentType: ContentType;
  size?: number;
  mimeType?: string;
  status: 'processed_and_removed' | 'processing' | 'failed' | 'retained';
  uploadedAt: string;
  deletedAt?: string;
}

export interface Session {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  contentType: ContentType;
  settings: SessionSettings;
  sources: SessionSourceMeta[];
  knowledge: StructuredKnowledge | null;
  notes: string;
  notesHistory?: string[];
  chat: ChatMessage[];
  generatedFiles: GeneratedFile[];
  processingStatus: ProcessingStatus;
  processingSteps: ProcessingStep[];
  error?: string;
}

export interface ProcessingStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'complete' | 'failed';
  updatedAt: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  contentType: ContentType;
  archived: boolean;
  lastActivity?: string;
  processingStatus: ProcessingStatus;
}

export interface ChatRequest {
  sessionId: string;
  message: string;
  attachments?: string[];
  mode?: 'source_first' | 'general' | 'mixed';
}

export interface ChatResponse {
  answer: string;
  sources: SourceReference[];
  suggestedActions: string[];
  isSourceBased: boolean;
  isGeneralKnowledge: boolean;
  messageId: string;
}

export interface UploadResponse {
  fileId: string;
  filename: string;
  size: number;
  contentType: ContentType;
  mimeType: string;
}

export interface ProcessRequest {
  fileIds?: string[];
  text?: string;
  link?: string;
  title?: string;
  settings?: Partial<SessionSettings>;
  sessionId?: string;
}

export interface ApiError {
  error: string;
  code?: string;
}

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  noteStyle: 'standard',
  difficulty: 'intermediate',
  outputFormat: 'notes',
  studyMode: 'standard',
};

export const SUPPORTED_EXTENSIONS = {
  audio: ['.mp3', '.wav', '.m4a', '.aac', '.ogg'],
  video: ['.mp4', '.mov', '.webm', '.mkv'],
  documents: ['.pdf', '.doc', '.docx', '.txt', '.md', '.markdown', '.pptx', '.xlsx'],
  images: ['.jpg', '.jpeg', '.png', '.webp'],
} as const;

export const MAX_FILE_SIZE_MB_DEFAULT = 500;
