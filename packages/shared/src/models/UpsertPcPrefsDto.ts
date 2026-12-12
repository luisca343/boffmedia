/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PcBoxMetaDto } from './PcBoxMetaDto';
import type { PcPrefsSettingsDto } from './PcPrefsSettingsDto';
import type { PcSavedViewDto } from './PcSavedViewDto';
export type UpsertPcPrefsDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    boxMeta: Array<PcBoxMetaDto>;
    savedViews: Array<PcSavedViewDto>;
    settings: PcPrefsSettingsDto;
};

