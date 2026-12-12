import { ApiProperty } from '@nestjs/swagger';

export class NoteTurn {
  @ApiProperty({ example: 'Luisca', description: 'Who is editing right now' })
  name: string;

  @ApiProperty({
    example: '2025-06-14T12:01:30.000Z',
    description: 'When the turn lapses unless a heartbeat renews it',
  })
  expiresAt: Date;

  @ApiProperty({ description: 'True when the caller holds the turn' })
  mine: boolean;
}

export class NotePlayer {
  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Player uuid (used to share, never shown)',
  })
  uuid: string;

  @ApiProperty({ example: 'Luisca', description: 'Player name' })
  name: string;
}

export class NoteHolder extends NotePlayer {
  @ApiProperty({
    enum: ['owner', 'editor', 'viewer'],
    example: 'editor',
    description: 'What this person may do with the note',
  })
  role: 'owner' | 'editor' | 'viewer';
}

export class NoteTurnState {
  @ApiProperty({ description: 'True when the caller holds the turn now' })
  taken: boolean;

  @ApiProperty({
    type: NoteTurn,
    nullable: true,
    description: 'Who holds the turn now; null when nobody does',
  })
  turn: NoteTurn | null;
}

export class NoteTurnReleased {
  @ApiProperty({ description: 'True when the caller held the turn' })
  released: boolean;
}

export class NoteTurnRequested {
  @ApiProperty({
    description: 'True when the holder was notified (false: free or throttled)',
  })
  requested: boolean;
}

export class NotePublicLink {
  @ApiProperty({
    example: 'q3Zr...',
    description:
      'Unguessable token; the public URL is /smartrotom/notas/p/<token>',
  })
  token: string;
}

export class PublicNote {
  @ApiProperty({ example: 'My Important Notes' })
  title: string;

  @ApiProperty({ description: 'Note body (sanitised HTML)' })
  content: string;

  @ApiProperty({ example: '2025-06-14T12:00:00.000Z' })
  updatedAt: Date;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Luisca',
    description: 'Name of the note owner',
  })
  ownerName: string | null;
}

export class Document {
  @ApiProperty({
    example: 123,
    description: 'Document ID',
  })
  id: number;
  @ApiProperty({
    example: 'My Important Notes',
    description: 'Document title',
  })
  title: string;

  @ApiProperty({
    example: 'This is the content of my document...',
    description: 'Document content',
  })
  content: string;

  @ApiProperty({
    example: 1,
    description: 'Document type',
  })
  type: number;

  @ApiProperty({
    example: 0,
    description: 'Whether the note is publicly readable',
  })
  public: boolean;

  @ApiProperty({
    example: 0,
    description: 'Whether the note is pinned',
  })
  pinned: boolean;

  @ApiProperty({
    type: Number,
    example: 12,
    description: 'Folder ID the document belongs to, or null',
    nullable: true,
  })
  folderId: number | null;

  @ApiProperty({
    type: String,
    example: null,
    description: 'Soft-delete timestamp; null means live',
    nullable: true,
  })
  deletedAt: Date | null;

  @ApiProperty({
    example: '2025-06-14T12:00:00.000Z',
    description: 'Document creation date',
  })
  createdAt: Date;

  @ApiProperty({
    example: '2025-06-14T12:00:00.000Z',
    description: 'Document last update date',
  })
  updatedAt: Date;

  @ApiProperty({
    enum: ['owner', 'editor', 'viewer'],
    example: 'owner',
    description: "The caller's role on this note",
  })
  role: 'owner' | 'editor' | 'viewer';

  @ApiProperty({
    example: 4,
    description:
      'Bumped on every title/content save; send it back as baseRevision',
  })
  revision: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Public link token; only the owner receives it',
  })
  publicToken: string | null;

  @ApiProperty({
    type: NoteTurn,
    nullable: true,
    description: 'Who holds the edit turn now; null when nobody does',
  })
  turn: NoteTurn | null;
}

export class NotePreview {
  @ApiProperty({
    example: 123,
    description: 'Note ID',
  })
  id: number;

  @ApiProperty({
    enum: ['owner', 'editor', 'viewer'],
    example: 'owner',
    description: "The caller's role on this note",
  })
  role: 'owner' | 'editor' | 'viewer';

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Uuid of the note owner; null for a legacy note nobody owns',
  })
  ownerUuid: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Luisca',
    description: 'Name of the note owner',
  })
  ownerName: string | null;

  @ApiProperty({
    example: 'My Important Notes',
    description: 'Note title',
  })
  title: string;

  @ApiProperty({
    example: 'Comprar pociones y revisar la ruta 3 antes del torneo…',
    description:
      'Plain-text preview of the body (max 140 chars, no leading title heading)',
  })
  snippet: string;

  @ApiProperty({
    example: 1,
    description: 'Note type',
  })
  type: number;

  @ApiProperty({
    example: 0,
    description: 'Whether the note is publicly readable',
  })
  public: boolean;

  @ApiProperty({
    example: 0,
    description: 'Whether the note is pinned',
  })
  pinned: boolean;

  @ApiProperty({
    type: Number,
    example: 12,
    description: 'Folder ID the note belongs to, or null',
    nullable: true,
  })
  folderId: number | null;

  @ApiProperty({
    type: [Number],
    example: [4, 7],
    description: 'IDs of tags applied to the note',
  })
  tags: number[];

  @ApiProperty({
    type: [String],
    example: ['67d9b543-5ac9-41e1-a8a5-20d7689e24a4'],
    description: 'UUIDs of users this note is shared with',
  })
  sharedWith: string[];

  @ApiProperty({
    type: String,
    example: null,
    description: 'Soft-delete timestamp; null means live',
    nullable: true,
  })
  deletedAt: Date | null;

  @ApiProperty({
    type: String,
    example: '2025-07-14T12:00:00.000Z',
    description:
      'When a trashed note is deleted for good; null for live notes and when automatic purging is off',
    nullable: true,
  })
  purgeAt: Date | null;

  @ApiProperty({
    example: '2025-06-14T12:00:00.000Z',
    description: 'Note creation date',
  })
  createdAt: Date;

  @ApiProperty({
    example: '2025-06-14T12:00:00.000Z',
    description: 'Note last update date',
  })
  updatedAt: Date;
}

export class NoteFolder {
  @ApiProperty({ example: 12, description: 'Folder ID' })
  id: number;

  @ApiProperty({ example: 'Equipos Competitivos', description: 'Folder name' })
  name: string;

  @ApiProperty({
    example: 'primary',
    description:
      'Semantic palette key (primary | secondary | accent | success | warning | error | info)',
  })
  color: string;

  @ApiProperty({
    type: Number,
    example: null,
    description: 'Parent folder ID for nesting, or null for a root folder',
    nullable: true,
  })
  parentId: number | null;

  @ApiProperty({ example: '2025-06-14T12:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-06-14T12:00:00.000Z' })
  updatedAt: Date;
}

export class NoteTag {
  @ApiProperty({ example: 7, description: 'Tag ID' })
  id: number;

  @ApiProperty({ example: 'meta', description: 'Tag label' })
  label: string;

  @ApiProperty({
    example: 'primary',
    description: 'Semantic palette key',
  })
  color: string;
}

export class NoteVersion {
  @ApiProperty({ example: 45, description: 'Version ID' })
  id: number;

  @ApiProperty({
    example: 123,
    description: 'Document ID this version belongs to',
  })
  documentId: number;

  @ApiProperty({
    type: String,
    example: 'Ajuste de velocidad',
    description:
      "Name the player gave the version. Null marks an automatic one; ':before-restore' marks the safety copy written before a restore (the client localises it)",
    nullable: true,
  })
  label: string | null;

  @ApiProperty({
    example: '<h1>...</h1>',
    description: 'Full HTML content snapshot',
  })
  content: string;

  @ApiProperty({
    type: String,
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'UUID of the author who produced this snapshot',
    nullable: true,
  })
  authorUuid: string | null;

  @ApiProperty({
    type: String,
    example: 'Luisca',
    description: 'Name of the author, null when unknown',
    nullable: true,
  })
  authorName: string | null;

  @ApiProperty({ example: 96, description: 'Word count at snapshot time' })
  words: number;

  @ApiProperty({ example: '2025-06-14T12:00:00.000Z' })
  createdAt: Date;
}

export class CreateDocumentResponse {
  @ApiProperty({
    example: true,
    description: 'Whether the operation was successful',
  })
  success: boolean;

  @ApiProperty({
    example: 'Document created successfully',
    description: 'Response message',
  })
  message: string;

  @ApiProperty({
    description: 'Created document details',
    type: Document,
  })
  document: Document;
}

export class DocumentResponse {
  @ApiProperty({
    example: true,
    description: 'Whether the operation was successful',
  })
  success: boolean;

  @ApiProperty({
    example: 'Operation completed successfully',
    description: 'Response message',
  })
  message: string;
}

export class CreateNoteResponse {
  @ApiProperty({
    example: 123,
    description: 'Created note ID',
  })
  id: number;

  @ApiProperty({
    example: true,
    description: 'Whether the operation was successful',
  })
  success: boolean;
}

export class SaveDocumentResponse {
  @ApiProperty({
    example: true,
    description: 'Whether the operation was successful',
  })
  success: boolean;

  @ApiProperty({
    example: 123,
    description: 'Document ID',
  })
  id: number;
}

export class NoteLinkIndexEntry {
  @ApiProperty({ example: 123, description: 'Note ID' })
  id: number;

  @ApiProperty({
    type: [String],
    example: ['Ruta 3', 'Torneo'],
    description: 'Distinct wiki-link titles found in the note body',
  })
  links: string[];

  @ApiProperty({
    example: 'Comprar pociones y revisar la ruta 3…',
    description: 'Plain-text preview of the body (max 140 chars)',
  })
  snippet: string;
}

export class NoteSearchHit {
  @ApiProperty({ example: 123, description: 'Note ID' })
  id: number;

  @ApiProperty({ example: 'Lista de compras', description: 'Note title' })
  title: string;

  @ApiProperty({
    example: '…revisar las pociones antes del torneo…',
    description: 'Plain-text window around the first body match',
  })
  snippet: string;

  @ApiProperty({
    example: 11,
    description: 'Offset of the match inside snippet',
  })
  matchStart: number;

  @ApiProperty({
    example: 8,
    description:
      'Length of the match inside snippet; 0 when only the title matched',
  })
  matchLength: number;
}
