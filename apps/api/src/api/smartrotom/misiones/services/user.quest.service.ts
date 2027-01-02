import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import {
  QuestSystemData,
  QuestStatus,
  IQuestRequirements,
  QuestData,
  IDialogue,
  IQuestCategory,
  NPC,
} from '../types';
import { QUEST_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import {
  IQuestRepository,
  UserQuestResponse,
} from '../repositories/interfaces/quest.repository.interface';
import { readDelivery } from './delivery';
import { QuestCacheService } from './quest.cache.service';

function posters(value: unknown): { id: string; titulo: string }[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = new Set<string>();
  const result: { id: string; titulo: string }[] = [];
  for (const row of value) {
    if (
      typeof row?.id !== 'string' ||
      !/^[a-z0-9_]{1,64}$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.titulo !== 'string' ||
      !row.titulo.trim() ||
      row.titulo.length > 100
    )
      return undefined;
    ids.add(row.id);
    result.push({ id: row.id, titulo: row.titulo });
  }
  return result;
}

export interface UserQuestData {
  recuerdos?: { id: string; titulo: string }[];
  quests: QuestData[];
  dialogs: IDialogue[];
  categories: IQuestCategory[];
  npcs: NPC[];
}

@Injectable()
export class UserQuestService {
  constructor(
    @Inject(QUEST_REPOSITORY_TOKEN)
    private readonly questRepository: IQuestRepository,
    private readonly questCacheService: QuestCacheService,
  ) {}

  async getUserQuests(uuid: string): Promise<UserQuestData> {
    if (!uuid || uuid.trim() === '') {
      throw new BadRequestException('UUID is required');
    }

    // Get the current quest system data
    const systemData = await this.questCacheService.getQuestSystemData();

    // Get user-specific quest progress
    const userQuestResponse =
      await this.questRepository.fetchUserQuestsFromAPI(uuid);

    // Merge system and user data
    return this.mergeSystemAndUserData(systemData, userQuestResponse);
  }

  private mergeSystemAndUserData(
    systemData: QuestSystemData,
    userQuestResponse: UserQuestResponse,
  ): UserQuestData {
    const visible = new Set(
      systemData.quests
        .filter((q) => {
          const row = userQuestResponse.quests?.[q.id];
          // The houses and the tower stay off the phone until their final conversation.
          if (
            (q.id >= 10160 && q.id <= 10162) ||
            (q.id >= 10300 && q.id <= 10303)
          ) {
            return (
              row?.id === q.id &&
              (q.id === 10162 || q.id === 10303) &&
              row.status === QuestStatus.COMPLETED
            );
          }
          return (
            row?.id === q.id &&
            [
              QuestStatus.ACTIVE,
              QuestStatus.AVAILABLE,
              QuestStatus.COMPLETED,
            ].includes(row.status)
          );
        })
        .map((q) => q.id),
    );

    const stages = systemData.quests
      .filter((q) => visible.has(q.id) && q.id >= 10010 && q.id <= 10017)
      .sort((a, b) => a.id - b.id);
    const past = stages.filter(
      (q) => userQuestResponse.quests[q.id].status === QuestStatus.COMPLETED,
    );
    const current =
      past.find((q) => q.id === 10017) ??
      stages.find(
        (q) => userQuestResponse.quests[q.id].status === QuestStatus.ACTIVE,
      ) ??
      stages.find(
        (q) => userQuestResponse.quests[q.id].status === QuestStatus.AVAILABLE,
      ) ??
      past[past.length - 1];
    for (const stage of stages) {
      if (stage !== current) visible.delete(stage.id);
    }

    // Mirror Teras QuestService.project. Never spread a definition or progress
    // into the response: the shared catalog contains endings and hidden links.
    const quests: QuestData[] = [];
    const dialogs: IDialogue[] = [];
    const categories = new Map<string, number[]>();
    const byId = new Map(systemData.dialogs.map((d) => [d.id, d]));
    for (const q of systemData.quests) {
      if (!visible.has(q.id)) continue;
      const row = userQuestResponse.quests[q.id];
      const requirements: IQuestRequirements = {
        available: true,
        requiredQuests: (q.requirements?.requiredQuests ?? []).filter((id) =>
          visible.has(id),
        ),
        requiredDialogs: [],
        requiredLevel: 0,
        requiredTime: 0,
        factionRequirements: [],
        scoreboardRequirements: [],
      };
      const dialog = byId.get(row.dialogId);
      const dialogId = dialog?.questId === q.id ? dialog.id : -1;
      if (dialog && dialogId !== -1) {
        dialogs.push({
          id: dialog.id,
          name: dialog.name,
          text: dialog.text,
          questId: q.id,
          requirements,
          npcLocations: (dialog.npcLocations ?? [])
            .filter((loc) => loc.dialogId === dialogId)
            .map(({ name, dialogId, skin, x, y, z, world, uuid }) => ({
              name,
              dialogId,
              skin,
              x,
              y,
              z,
              world,
              uuid,
            })),
        });
      }
      quests.push({
        id: q.id,
        name: q.name,
        logText: q.logText,
        completeText: '',
        repeatable: q.repeatable,
        type: q.type,
        category: q.category,
        completion: q.completion,
        nextQuest: visible.has(q.nextQuest) ? q.nextQuest : -1,
        status: row.status,
        objectives: (row.objectives ?? []).map(({ name, progress, total }) => ({
          name,
          progress,
          total,
        })),
        requirements,
        dialogId,
        rewards: [],
      });
      if (q === current) {
        const mobile = quests[quests.length - 1];
        mobile.nextQuest = -1;
        mobile.storyHistory = past
          .filter(
            (step) => step.id < q.id || (q.id === 10017 && step.id === q.id),
          )
          .map((step) => step.name);
        if (q.id !== 10017 && row.status === QuestStatus.COMPLETED) {
          mobile.storyTransition = true;
          mobile.status = QuestStatus.ACTIVE;
          mobile.objectives = [];
          delete mobile.completion;
        }
      }
      const projected = quests[quests.length - 1];
      if (projected.status === QuestStatus.COMPLETED) {
        const receipt = readDelivery(row.entrega);
        if (receipt) projected.entrega = receipt;
      }
      if (!categories.has(q.category)) categories.set(q.category, []);
      categories.get(q.category)!.push(q.id);
    }
    return {
      quests,
      dialogs,
      recuerdos: posters(userQuestResponse.recuerdos),
      categories: Array.from(categories.values(), (ids) => ({ quests: ids })),
      npcs: [],
    };
  }

  async validateUserExists(uuid: string): Promise<boolean> {
    try {
      await this.questRepository.fetchUserQuestsFromAPI(uuid);
      return true;
    } catch {
      return false;
    }
  }
}
