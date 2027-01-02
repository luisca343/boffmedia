import { Module, forwardRef } from '@nestjs/common';
import { LoggerModule } from '@api/_utils/logger/logger.module';
import { ResponseModule } from '@api/_utils/response/response.module';
import { DrizzleModule } from '@api/_utils/drizzle/drizzle.module';

// Import new repositories
import { ChatRepository } from './repositories/chat.repository';
import { ChatMemberRepository } from './repositories/chat-member.repository';
import { ChatMessageRepository } from './repositories/chat-message.repository';
import { ChatUserRepository } from './repositories/chat-user.repository';
import { ChatBlockRepository } from './repositories/chat-block.repository';
import { ChatMeetRepository } from './repositories/chat-meet.repository';
// Import tokens
import {
  CHAT_REPOSITORY_TOKEN,
  CHAT_MEMBER_REPOSITORY_TOKEN,
  CHAT_MESSAGE_REPOSITORY_TOKEN,
  CHAT_USER_REPOSITORY_TOKEN,
  CHAT_BLOCK_REPOSITORY_TOKEN,
  CHAT_MEET_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/chatapp.repository.token';

// Import domain services
import { ChatService } from './services/chat.service';
import { RewardsRepository } from '../recompensas/repositories/rewards.repository';
import { MessageService } from './services/message.service';
import { GroupService } from './services/group.service';
import { CallService } from './services/call.service';
import { BlockService } from './services/block.service';
import { DmNoticeService } from './services/dm-notice.service';

// Import facade service
import { ChatappFacadeService } from './chatapp.facade.service';

// Import controller
import { ChatappController } from './chatapp.controller';
import { SocketsModule } from '@api/_utils/sockets/sockets.module';
import { PresenceModule } from '@api/_utils/sockets/presence.module';
import { WingullModule } from '../wingull/wingull.module';
import { ModerationModule } from '@api/boffmedia/moderation/moderation.module';

@Module({
  imports: [
    forwardRef(() => SocketsModule),
    ResponseModule,
    LoggerModule,
    DrizzleModule,
    WingullModule,
    PresenceModule,
    // Reports of chat messages go through the moderation registry.
    ModerationModule,
  ],
  controllers: [ChatappController],
  providers: [
    // Repositories with tokens
    {
      provide: CHAT_REPOSITORY_TOKEN,
      useClass: ChatRepository,
    },
    {
      provide: CHAT_MEMBER_REPOSITORY_TOKEN,
      useClass: ChatMemberRepository,
    },
    {
      provide: CHAT_MESSAGE_REPOSITORY_TOKEN,
      useClass: ChatMessageRepository,
    },
    {
      provide: CHAT_USER_REPOSITORY_TOKEN,
      useClass: ChatUserRepository,
    },
    {
      provide: CHAT_BLOCK_REPOSITORY_TOKEN,
      useClass: ChatBlockRepository,
    },
    {
      provide: CHAT_MEET_REPOSITORY_TOKEN,
      useClass: ChatMeetRepository,
    },
    RewardsRepository,
    // Domain services
    ChatService,
    MessageService,
    GroupService,
    CallService,
    BlockService,
    DmNoticeService,
    // Facade service
    ChatappFacadeService,
  ],
  exports: [
    // Export facade service as the main interface
    ChatappFacadeService,
    // Also export individual services for use by other modules if needed
    ChatService,
    MessageService,
    GroupService,
    CallService,
    BlockService,
    // Export tokens for DI in other modules
    CHAT_REPOSITORY_TOKEN,
    CHAT_MEMBER_REPOSITORY_TOKEN,
    CHAT_MESSAGE_REPOSITORY_TOKEN,
    CHAT_USER_REPOSITORY_TOKEN,
    CHAT_BLOCK_REPOSITORY_TOKEN,
    CHAT_MEET_REPOSITORY_TOKEN,
  ],
})
export class ChatappModule {}
