export enum CourseLevel {
  Introductory = 'Introductorio',
  Intermediate = 'Intermedio',
  Advanced = 'Avanzado',
  Expert = 'Experto'
}

export interface PDFPage {
  pageNumber: number;
  text: string;
}

export interface PDFSourceData {
  fileName: string;
  pages: PDFPage[];
  fileData?: ArrayBuffer; // Used for the viewer
}

export interface CourseRequest {
  topic: string;
  level: CourseLevel;
  area: string; 
  focus: string; 
  objectives: string;
  sourceData?: PDFSourceData; // Replaces simple string sourceContent
}

export interface Lesson {
  id: string; // Unique ID usually moduleIndex-lessonIndex
  title: string;
  description: string;
  isCompleted: boolean;
  content?: {
    theory?: string;
    problems?: string;
    quiz?: string;
    application?: string;
  };
}

export interface Module {
  title: string;
  description: string;
  lessons: Lesson[];
}

export interface Course {
  title: string;
  description: string;
  area: string;
  level: CourseLevel;
  modules: Module[];
  sourceData?: PDFSourceData; // Store source context with course
}