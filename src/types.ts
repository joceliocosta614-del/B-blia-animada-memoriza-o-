/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Verse {
  id: string;
  reference: string;
  text: string;
  category?: string;
}

export type PracticeMode = 'reading' | 'masking' | 'initials' | 'quiz';

export interface MemoryAid {
  story: string;
  visualization: string;
  context: string;
}

export interface HistoryItem {
  id: string;
  verseId: string;
  reference: string;
  timestamp: number;
  mode: PracticeMode;
}
