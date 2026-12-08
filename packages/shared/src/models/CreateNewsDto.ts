/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateNewsDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * News ID. Ignored on create — the database assigns it, and the update route takes it from the URL. Optional so a client never has to invent one.
     */
    id?: number;
    /**
     * News title
     */
    title: string;
    /**
     * News subtitle
     */
    subtitle?: string;
    /**
     * News section (one of the five Furret Today sections)
     */
    category?: CreateNewsDto.category;
    /**
     * News subcategory
     */
    subcategory?: string;
    /**
     * Whether the article is published
     */
    published?: boolean;
    /**
     * Whether the article is featured
     */
    featured?: boolean;
    /**
     * News content
     */
    content: string;
    /**
     * Button text for call-to-action
     */
    buttonText?: string;
    /**
     * Image URL for the news
     */
    imageUrl?: string;
    /**
     * Byline author name
     */
    author?: string;
    /**
     * Author masthead role
     */
    authorRole?: string;
    /**
     * Magazine issue number
     */
    issue?: number;
    /**
     * Big figure printed on the cover art (null clears)
     */
    coverFigure?: string | null;
    /**
     * What the cover figure counts (null clears)
     */
    coverLabel?: string | null;
    /**
     * How many words of the title get the big treatment on the cover (null = automatic)
     */
    bigWords?: number | null;
    /**
     * Exclusive article (shown with the exclusive sticker)
     */
    exclusive?: boolean;
    /**
     * «Furret apunta» aside, max 280 (blank or null clears)
     */
    aside?: string | null;
    /**
     * Event day and hour as an ISO 8601 date (null clears)
     */
    eventAt?: string | null;
    /**
     * Event facts line, max 120 (blank or null clears)
     */
    eventFacts?: string | null;
};
export namespace CreateNewsDto {
    /**
     * News section (one of the five Furret Today sections)
     */
    export enum category {
        SERVIDOR = 'servidor',
        TORNEOS = 'torneos',
        COMUNIDAD = 'comunidad',
        GUIAS = 'guias',
        OPINION = 'opinion',
    }
}

