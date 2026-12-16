import { BaseDto } from '@api/_utils/dto/base.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  IsIn,
  Min,
  ValidateIf,
} from 'class-validator';

export enum MessageType {
  TEXT = 'text',
  CALL = 'call',
  SYSTEM = 'system',
  IMAGE = 'image',
  STICKER = 'sticker',
  EMOJI = 'emoji',
  VIDEO = 'video',
  DOCUMENT = 'document',
  WAYPOINT = 'waypoint',
  // From the Pixelmon Chat
  CHAT = 'chat',
  // Written by the server only (Megafonía); never in CLIENT_MESSAGE_TYPES.
  ANNOUNCEMENT = 'announcement',
  // Quedada card: clients may post it, the server validates the content JSON.
  MEET = 'meet',
  // Pokémon ficha: the client names the slot, the server builds the snapshot.
  POKE = 'poke',
  // Written by the server only (POST messages/:chatId/money, after the Starbank transfer).
  MONEY = 'money',
}

/**
 * Kinds a client may post. call, system, chat and announcement are written by
 * the server only; poke is resolved server-side from the actor's own team/PC.
 */
export const CLIENT_MESSAGE_TYPES = [
  'text',
  'emoji',
  'sticker',
  'image',
  'waypoint',
  'document',
  'video',
  'meet',
  'poke',
] as const;

export class CreateMessageDto extends BaseDto {
  @ApiProperty({
    description: 'Sender UUID',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({
    description: 'Message content',
    example: 'Hello everyone!',
  })
  @IsNotEmpty()
  @IsString()
  message: string;

  @ApiProperty({
    description: 'Type of message',
    enum: MessageType,
    example: MessageType.TEXT,
    required: false,
  })
  @IsOptional()
  @IsEnum(MessageType)
  type?: MessageType;

  @ApiProperty({
    description:
      'ID of the message this one replies to; it must belong to the same chat',
    example: 120,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  replyToId?: number;
}

export class UpdateMessageDto extends BaseDto {
  @ApiProperty({
    description: 'Message ID',
    example: 123,
  })
  @IsNotEmpty()
  @IsInt()
  messageId: number;

  @ApiProperty({
    description: 'New message content',
    example: 'Updated message content',
  })
  @IsNotEmpty()
  @IsString()
  content: string;

  @ApiProperty({
    description: 'UUID of user updating the message',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;
}

export class DeleteMessageDto extends BaseDto {
  @ApiProperty({
    description: 'Message ID',
    example: 123,
  })
  @IsNotEmpty()
  @IsInt()
  messageId: number;

  @ApiProperty({
    description: 'UUID of user deleting the message',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;
}

export class ReactMessageDto extends BaseDto {
  @ApiProperty({
    description: 'UUID of the user reacting',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;

  @ApiProperty({ description: 'Reaction emoji', example: '🔥' })
  @IsNotEmpty()
  @IsString()
  emoji: string;
}

export class MarkChatReadDto extends BaseDto {
  @ApiProperty({
    description: 'User UUID',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;
}

export class MarkMessageReadDto extends BaseDto {
  @ApiProperty({
    description: 'Message ID',
    example: 123,
  })
  @IsNotEmpty()
  @IsInt()
  messageId: number;

  @ApiProperty({
    description: 'User UUID',
    example: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  })
  @IsNotEmpty()
  @IsString()
  uuid: string;
}

export class SetMeetAnswerDto extends BaseDto {
  @ApiProperty({
    description:
      'The player answer to a Quedada: yes, no, or null to clear their answer',
    enum: ['yes', 'no'],
    nullable: true,
    example: 'yes',
  })
  @ValidateIf((_o, value) => value !== null)
  @IsIn(['yes', 'no'])
  answer: 'yes' | 'no' | null;
}
