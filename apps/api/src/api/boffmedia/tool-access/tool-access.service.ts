import { Injectable } from '@nestjs/common';
import {
  TOOL_ACCESS_CATALOG,
  getCatalogEntry,
  isKnownToolId,
  ownAccess,
  resolveEffectiveAccess,
  type ToolAccessMap,
  type ToolAccessState,
} from '@boffmedia/tool-access';
import { AuditService } from '@api/_repositories/audit.service';
import { AUDIT_SUBJECT } from '@/_db/schema/BoffMediaEvents';
import { NotFoundError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ToolAccessRepository } from './repositories/tool-access.repository';
import { ToolAccessEntryDto } from './dto/tool-access-entry.dto';

const TOOL_ACCESS_UNKNOWN_TOOL = ApiErrorCode.TOOL_ACCESS_UNKNOWN_TOOL;

function toMap(rows: { toolId: string; state: ToolAccessState }[]) {
  const map: Record<string, ToolAccessState> = {};
  for (const r of rows) map[r.toolId] = r.state;
  return map as ToolAccessMap;
}

function buildEntry(toolId: string, map: ToolAccessMap): ToolAccessEntryDto {
  const catalog = getCatalogEntry(toolId)!;
  const state = ownAccess(toolId, map);
  return {
    toolId,
    parentId: catalog.parent ?? null,
    state,
    defaultState: catalog.defaultAccess,
    overridden: state !== catalog.defaultAccess,
    effectiveState: resolveEffectiveAccess(toolId, map),
  };
}

@Injectable()
export class ToolAccessService {
  constructor(
    private readonly repo: ToolAccessRepository,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<ToolAccessEntryDto[]> {
    const map = toMap(await this.repo.findAll());
    return TOOL_ACCESS_CATALOG.map((e) => buildEntry(e.id, map));
  }

  async update(
    toolId: string,
    state: ToolAccessState,
    userId: number,
  ): Promise<ToolAccessEntryDto> {
    if (!isKnownToolId(toolId)) {
      throw new NotFoundError(
        TOOL_ACCESS_UNKNOWN_TOOL,
        `Unknown tool id: ${toolId}`,
      );
    }
    const map = toMap(await this.repo.findAll());
    const previous = buildEntry(toolId, map);

    if (state === previous.defaultState) {
      await this.repo.remove(toolId);
      delete (map as Record<string, ToolAccessState>)[toolId];
    } else {
      await this.repo.upsert(toolId, state, userId);
      (map as Record<string, ToolAccessState>)[toolId] = state;
    }

    const next = buildEntry(toolId, map);
    await this.audit.record({
      domain: 'boffmedia',
      actor: userId,
      action: 'tool.access',
      subjectType: AUDIT_SUBJECT.TOOL,
      subjectId: 0,
      metadata: {
        toolId,
        previousState: previous.state,
        previousEffective: previous.effectiveState,
        newState: next.state,
        newEffective: next.effectiveState,
        overridden: next.overridden,
      },
    });
    return next;
  }
}
