import { ApiProperty } from '@nestjs/swagger';

export class ChatMember {
  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Member UUID',
  })
  uuid: string;

  @ApiProperty({
    example: 'john_doe',
    description: 'Member username',
    required: false,
  })
  username?: string;

  @ApiProperty({
    example: 'member',
    description: 'Role in the chat; only groups (type 3) have admins',
    enum: ['member', 'admin'],
    required: false,
  })
  role?: 'member' | 'admin';
}

export class MessageReaction {
  @ApiProperty({ example: '🔥', description: 'Reaction emoji' })
  emoji: string;

  @ApiProperty({
    type: [String],
    description: 'UUIDs of users who reacted with this emoji',
    example: ['67d9b543-5ac9-41e1-a8a5-20d7689e24a4'],
  })
  by: string[];
}

/** Who is going to a Quedada and who is not (player UUIDs). */
export class MeetAnswers {
  @ApiProperty({
    type: [String],
    description: 'UUIDs of the players who said they come',
  })
  yes: string[];

  @ApiProperty({
    type: [String],
    description: 'UUIDs of the players who said they cannot come',
  })
  no: string[];
}

/** The quoted original of a reply; `deleted` when the original no longer exists. */
export class ReplyQuote {
  @ApiProperty({ example: 120, description: 'ID of the quoted message' })
  id: number;

  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Sender UUID of the quoted message',
    required: false,
  })
  senderUuid?: string;

  @ApiProperty({
    example: 'text',
    description: 'Type of the quoted message',
    required: false,
    nullable: true,
  })
  type?: string | null;

  @ApiProperty({
    example: 'Hello everyone!',
    description: 'First 300 characters of the quoted content',
    required: false,
  })
  excerpt?: string;

  @ApiProperty({
    example: true,
    description: 'True when the quoted message was deleted',
    required: false,
  })
  deleted?: boolean;
}

export class ChatMessage {
  @ApiProperty({
    example: 123,
    description: 'Message ID',
  })
  id: number;

  @ApiProperty({
    example: 'Hello everyone!',
    description: 'Message content',
  })
  content: string;

  @ApiProperty({
    example: '2025-06-13T23:06:15.000Z',
    description: 'Message creation date',
  })
  createdAt: Date;

  @ApiProperty({
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Sender UUID',
    required: false,
  })
  uuid?: string;

  @ApiProperty({
    example: 'text',
    description: 'Message type',
    required: false,
  })
  type?: string | null;

  @ApiProperty({
    example: '2025-06-13T23:10:00.000Z',
    description: 'When the author last edited the message; null if never',
    required: false,
    nullable: true,
    type: Date,
  })
  editedAt?: Date | null;

  @ApiProperty({
    description: 'Quoted original when this message is a reply; null otherwise',
    required: false,
    nullable: true,
    type: () => ReplyQuote,
  })
  replyTo?: ReplyQuote | null;

  @ApiProperty({
    type: [MessageReaction],
    description: 'Reactions on this message',
    required: false,
    example: [],
  })
  reactions?: MessageReaction[];

  @ApiProperty({
    example: 'read',
    description: 'Delivery status of the message (for the sender)',
    enum: ['sent', 'delivered', 'read'],
    required: false,
  })
  status?: 'sent' | 'delivered' | 'read';

  @ApiProperty({
    type: [String],
    description: 'UUIDs of the other members who have read this message',
    required: false,
    example: [],
  })
  readBy?: string[];

  @ApiProperty({
    type: () => MeetAnswers,
    description: 'Answers of a Quedada (type meet) message; absent otherwise',
    required: false,
  })
  answers?: MeetAnswers;
}

export class Chat {
  @ApiProperty({
    example: 1,
    description: 'Chat ID',
  })
  id: number;

  @ApiProperty({
    example: 'Mensajes guardados',
    description: 'Chat name',
  })
  name: string;

  @ApiProperty({
    example: 1,
    description: 'Chat type (0=public, 1=private, 2=direct, 3=group)',
  })
  type: number;

  @ApiProperty({
    example: 'Chat',
    description: 'Chat description',
  })
  description: string;

  @ApiProperty({
    example:
      'https://crafatar.com/avatars/67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
    description: 'Chat image URL',
  })
  image: string;

  @ApiProperty({
    example: '2025-06-13T23:06:15.000Z',
    description: 'Chat creation date',
  })
  createdAt: Date;

  @ApiProperty({
    example: '2025-06-13T23:06:15.000Z',
    description: 'Chat last update date',
  })
  updatedAt: Date;

  @ApiProperty({
    description: 'Recent messages in the chat',
    type: [ChatMessage],
    example: [],
  })
  messages: ChatMessage[];

  @ApiProperty({
    example: 0,
    description: 'Number of unread messages',
  })
  unread: number;

  @ApiProperty({
    description: 'Chat members',
    type: [ChatMember],
    example: [
      {
        uuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      },
    ],
  })
  members: ChatMember[];
}

export class CreateChatResponse {
  @ApiProperty({
    example: true,
    description: 'Whether the operation was successful',
  })
  success: boolean;

  @ApiProperty({
    example: 'Chat created successfully',
    description: 'Response message',
  })
  message: string;

  @ApiProperty({
    example: 1,
    description: 'Created chat ID',
  })
  chatId: number;
}
