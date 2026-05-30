export interface LyricLine {
  time: number; // Start time in seconds
  text: string;
}

export interface WordData {
  original: string;
  typed: string;    // What the user finally submitted (for past words)
  isCurrent: boolean;
  isCorrect: boolean | null; // For past words
  lineIdx: number;
}
