export type GroupingMode = 'even' | 'custom';

export type GameMode = 'roulette' | 'ladder' | 'instant';

export type AppTab = 'setup' | 'game' | 'results' | 'share';

export interface Student {
  id: string;
  name: string;
}

export interface GroupDefinition {
  id: string;
  groupName: string;
  targetSize: number;
}

export interface GroupResult {
  groupName: string;
  targetSize: number;
  members: Student[];
}

export interface GroupingState {
  title: string;
  mode: GroupingMode;
  evenGroupCount: number;
  customGroups: GroupDefinition[];
  students: Student[];
  groups: GroupResult[];
  extraColumns: string[];
  lastGroupedAt: string | null;
}

export interface ShareSnapshot {
  shareCode: string;
  ownerId: string;
  title: string;
  mode: GroupingMode;
  status: 'active' | 'revoked';
  students: Student[];
  groups: GroupResult[];
  extraColumns: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}
