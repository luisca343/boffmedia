export const MISIONES_EVENTS_REPOSITORY_TOKEN = Symbol(
  'MISIONES_EVENTS_REPOSITORY',
);

export interface MisionesEventRow {
  id: number;
  title: string;
  description: string;
  opensAt: Date;
  closesAt: Date;
  closed: boolean;
  questIds: number[];
  createdAt: Date;
}

export interface MisionesEventWrite {
  title: string;
  description: string;
  opensAt: Date;
  closesAt: Date;
}

/** A quest of the candidate set that already belongs to another live event. */
export interface QuestEventClash {
  questId: number;
  eventId: number;
  title: string;
}

export interface IMisionesEventsRepository {
  /** Inserts the event and its quest set in one transaction; returns the new id. */
  create(
    data: MisionesEventWrite,
    questIds: number[],
    createdByUuid: string,
  ): Promise<number>;
  /** Replaces the fields and the whole quest set; false when the id is unknown. */
  update(
    id: number,
    data: MisionesEventWrite,
    questIds: number[],
  ): Promise<boolean>;
  /** Early close; false when the id is unknown. */
  close(id: number): Promise<boolean>;
  findById(id: number): Promise<MisionesEventRow | null>;
  /** Not closed and opens_at <= now < closes_at. */
  findOpen(now: Date): Promise<MisionesEventRow[]>;
  findAll(): Promise<MisionesEventRow[]>;
  /**
   * Quests of `questIds` that belong to another event which is not closed and whose
   * window overlaps [opensAt, closesAt). `excludeEventId` is the event being edited.
   */
  findOverlappingQuests(
    questIds: number[],
    opensAt: Date,
    closesAt: Date,
    excludeEventId?: number,
  ): Promise<QuestEventClash[]>;
}
