export enum QuestStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  AVAILABLE = 'AVAILABLE',
  LOCKED = 'LOCKED',
  NOT_STARTED = 'NOT_STARTED',
}

export interface IDialogue {
  npcLocations?: {
    name: string;
    dialogId: number;
    skin: string;
    x: number;
    y: number;
    z: number;
    world: string;
    uuid: string;
  }[];
  id: number;
  name: string;
  text: string;
  questId: number;
  requirements: IQuestRequirements;
}

export interface IQuestCategory {
  quests: number[];
}

export interface IQuestObjective {
  name: string;
  progress: number;
  total: number;
}

export interface IQuestReward {
  item: string;
  count: number;
}

export interface ScoreboardRequirements {
  scoreboardObjective: string;
  scoreboardType: string;
  scoreboardValue: number;
}

export interface FactionRequirements {
  factionId: number;
  factionAvailable: string;
  factionStance: string;
}

export interface IQuestRequirements {
  available: boolean;
  requiredQuests: number[];
  requiredDialogs: number[];
  requiredLevel: number;
  requiredTime: number;
  factionRequirements: FactionRequirements[];
  scoreboardRequirements: ScoreboardRequirements[];
}

export interface QuestData {
  entrega?: unknown;
  storyHistory?: string[];
  storyTransition?: boolean;
  completion?: 'Npc' | 'Instant';
  id: number;
  name: string;
  logText: string;
  completeText: string;
  repeatable: boolean;
  type: number;
  nextQuest: number;
  category: string;
  status: QuestStatus;
  objectives: IQuestObjective[];
  requirements: IQuestRequirements;
  dialogId: number;
  rewards: IQuestReward[];
}

export interface NPC {
  id: number;
  name: string;
  text: string;
  questId: number;
  requirements: IQuestRequirements;
}

export interface QuestSystemData {
  quests: QuestData[];
  categories: IQuestCategory[];
  dialogs: IDialogue[];
  npcs: NPC[];
}
