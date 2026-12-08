/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type News = {
    /**
     * News ID
     */
    id: number;
    /**
     * News title
     */
    title: string;
    /**
     * News subtitle
     */
    subtitle: string;
    /**
     * News section
     */
    category: News.category;
    /**
     * News subcategory
     */
    subcategory: string;
    /**
     * Published, as opposed to a draft
     */
    published: boolean;
    /**
     * Featured on the news landing page
     */
    featured: boolean;
    /**
     * News content
     */
    content: string;
    /**
     * Button text for call-to-action
     */
    buttonText: string;
    /**
     * Image URL for the news
     */
    imageUrl: string;
    /**
     * News creation date
     */
    createdAt: string;
    /**
     * News last update date
     */
    updatedAt: string;
    /**
     * Byline author name
     */
    author: string | null;
    /**
     * Author masthead role
     */
    authorRole: string | null;
    /**
     * Magazine issue number
     */
    issue: number | null;
    /**
     * Number of claps (reader appreciation) received
     */
    claps: number;
    /**
     * Big figure printed on the cover art
     */
    coverFigure: string | null;
    /**
     * What the cover figure counts
     */
    coverLabel: string | null;
    /**
     * Words of the title given the big treatment (null = automatic)
     */
    bigWords: number | null;
    /**
     * Exclusive article
     */
    exclusive: boolean;
    /**
     * «Furret apunta» aside
     */
    aside: string | null;
    /**
     * Event day and hour (ISO 8601)
     */
    eventAt: string | null;
    /**
     * Event facts line
     */
    eventFacts: string | null;
};
export namespace News {
    /**
     * News section
     */
    export enum category {
        SERVIDOR = 'servidor',
        TORNEOS = 'torneos',
        COMUNIDAD = 'comunidad',
        GUIAS = 'guias',
        OPINION = 'opinion',
    }
}

