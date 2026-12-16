/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SetMeetAnswerDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * The player answer to a Quedada: yes, no, or null to clear their answer
     */
    answer: SetMeetAnswerDto.answer | null;
};
export namespace SetMeetAnswerDto {
    /**
     * The player answer to a Quedada: yes, no, or null to clear their answer
     */
    export enum answer {
        YES = 'yes',
        NO = 'no',
    }
}

