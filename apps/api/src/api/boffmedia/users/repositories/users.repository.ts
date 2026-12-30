import { DevSessionReader, selectVersions } from './dev-session-reader';
import { HttpException, Injectable, Inject, Optional } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { ReadBatch, WorkSlots } from '@api/_utils/read-batch';
import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  BoffMediaUser,
  boffMediaUsers,
  boffMediaRoles,
  boffMediaUserRoles,
} from '@/_db/schema/BoffMedia';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import { boffMediaParticipants } from '@/_db/schema/BoffMediaEvents';
import {
  BoffMediaUserSafe,
  FullUserData,
  FullUserDataSafe,
  IBoffMediaUsersRepository,
} from './interfaces/users.repository.interface';
import { CreateUserDto } from '../dto/create-user.dto';
import { Logger } from 'nestjs-pino';
import { DEFAULT_PROFILE_PICTURE } from '../users.constants';
import { throwIfDatabaseUnavailable } from '@api/_utils/database-availability';
import { currentRoles } from '@api/_utils/auth/roles.constants';

@Injectable()
export class BoffMediaUsersRepository implements IBoffMediaUsersRepository {
  constructor(
    private readonly logger: Logger,

    @Inject(DRIZZLE) private db: MySql2Database<Record<string, never>>,
    @Optional() private readonly sessionReader?: DevSessionReader,
  ) {}

  // ==================== SELECT CLAUSES ====================

  private readonly userSelectWithoutPassword = {
    id: boffMediaUsers.id,
    email: boffMediaUsers.email,
    username: boffMediaUsers.username,
    uuid: boffMediaUsers.uuid,
    profilePicture: boffMediaUsers.profilePicture,
    coverImage: boffMediaUsers.coverImage,
    bio: boffMediaUsers.bio,
    googleId: boffMediaUsers.googleId,
    discordId: boffMediaUsers.discordId,
    twitchId: boffMediaUsers.twitchId,
    steamId: boffMediaUsers.steamId,
    emailVerified: boffMediaUsers.emailVerified,
    // Stored language preference — needed by MailService, which composes
    // transactional email server-side and cannot use the web's translations.
    locale: boffMediaUsers.locale,
    createdAt: boffMediaUsers.createdAt,
    updatedAt: boffMediaUsers.updatedAt,
  };

  private readonly userSelectWithPassword = {
    ...this.userSelectWithoutPassword,
    password: boffMediaUsers.password,
  };

  private readonly fullUserSelectWithoutPassword = {
    boffmedia_users: this.userSelectWithoutPassword,
    rotom_users: rotomUsers,
  };

  private readonly fullUserSelectWithPassword = {
    boffmedia_users: this.userSelectWithPassword,
    rotom_users: rotomUsers,
  };

  // ==================== CREATE OPERATIONS ====================

  async createUser(userData: CreateUserDto): Promise<BoffMediaUserSafe> {
    try {
      const result = await this.db
        .insert(boffMediaUsers)
        .values(userData as BoffMediaUser)
        .execute();

      const userId = result[0].insertId;
      const newUser = await this.findUserById(userId);

      if (!newUser) {
        throw new Error('Failed to retrieve created user');
      }

      return newUser;
    } catch (error: any) {
      this.logger.error('Failed to create user:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`User creation failed: ${error.message}`);
    }
  }

  async createParticipant(userId: number, username: string): Promise<void> {
    try {
      const existingParticipant = await this.db
        .select()
        .from(boffMediaParticipants)
        .where(eq(boffMediaParticipants.nickname, username))
        .execute();

      if (existingParticipant.length === 0) {
        await this.db
          .insert(boffMediaParticipants)
          .values({
            userId,
            nickname: username,
            avatar: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .execute();
      }
    } catch (error: any) {
      this.logger.error('Error creating participant:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Participant creation failed: ${error.message}`);
    }
  }

  // ==================== READ OPERATIONS ====================

  async findAllUsers(): Promise<BoffMediaUserSafe[]> {
    try {
      return await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(isNull(boffMediaUsers.deletedAt))
        .execute();
    } catch (error: any) {
      this.logger.error('Failed to retrieve all users:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to retrieve users: ${error.message}`);
    }
  }

  async findUserById(id: number): Promise<BoffMediaUserSafe | null> {
    if (!id || id <= 0) {
      throw new Error('Valid ID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(and(eq(boffMediaUsers.id, id), isNull(boffMediaUsers.deletedAt)))
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by ID ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByUsername(
    username: string,
  ): Promise<BoffMediaUserSafe | null> {
    if (!username || username.trim() === '') {
      throw new Error('Username is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.username, username),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by username ${username}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByEmail(email: string): Promise<BoffMediaUserSafe | null> {
    if (!email || email.trim() === '') {
      throw new Error('Email is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.email, email),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by email ${email}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByUuid(uuid: string): Promise<BoffMediaUserSafe | null> {
    if (!uuid || uuid.trim() === '') {
      throw new Error('UUID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(eq(boffMediaUsers.uuid, uuid), isNull(boffMediaUsers.deletedAt)),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by UUID ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByGoogleId(
    googleId: string,
  ): Promise<BoffMediaUserSafe | null> {
    if (!googleId || googleId.trim() === '') {
      throw new Error('Google ID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.googleId, googleId),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by Google ID ${googleId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByDiscordId(
    discordId: string,
  ): Promise<BoffMediaUserSafe | null> {
    if (!discordId || discordId.trim() === '') {
      throw new Error('Discord ID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.discordId, discordId),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(
        `Failed to find user by Discord ID ${discordId}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserBySteamId(steamId: string): Promise<BoffMediaUserSafe | null> {
    if (!steamId || steamId.trim() === '') {
      throw new Error('Steam ID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.steamId, steamId),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by Steam ID ${steamId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  async findUserByTwitchId(
    twitchId: string,
  ): Promise<BoffMediaUserSafe | null> {
    if (!twitchId || twitchId.trim() === '') {
      throw new Error('Twitch ID is required');
    }

    try {
      const rows = await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(
          and(
            eq(boffMediaUsers.twitchId, twitchId),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      return rows.length > 0 ? rows[0] : null;
    } catch (error: any) {
      this.logger.error(`Failed to find user by Twitch ID ${twitchId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to find user: ${error.message}`);
    }
  }

  // ==================== COMPLEX QUERIES ====================

  async findFullUserByUsernameWithPassword(
    username: string,
  ): Promise<FullUserData | null> {
    if (!username || username.trim() === '') {
      throw new Error('Username is required');
    }

    try {
      const rows = await this.db
        .select(this.fullUserSelectWithPassword)
        .from(boffMediaUsers)
        .leftJoin(rotomUsers, eq(boffMediaUsers.uuid, rotomUsers.uuid))
        .where(
          and(
            eq(boffMediaUsers.username, username),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      if (rows.length === 0) return null;

      return {
        boffmedia_users: rows[0].boffmedia_users,
        rotom_users: rows[0].rotom_users,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to find full user by username ${username}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      // Must run before the wrap below: that wrap keeps only `error.message`,
      // and the driver code this reads lives on the cause chain.
      throwIfDatabaseUnavailable(error);
      throw new Error(`Failed to find full user: ${error.message}`);
    }
  }

  // Read a fresh, password-free identity and its roles together. One
  // request wave can share SQL, but never a previous wave's authorization.
  private readonly refreshUsers = new ReadBatch<
    number,
    (FullUserDataSafe & { roles: string[] }) | null
  >(
    async (ids) => {
      const users = boffMediaUsers,
        links = boffMediaUserRoles;
      const rows = await this.db
        .select({
          ...this.fullUserSelectWithoutPassword,
          role: boffMediaRoles.name,
        })
        .from(users)
        .leftJoin(rotomUsers, eq(users.uuid, rotomUsers.uuid))
        .leftJoin(links, eq(users.id, links.userId))
        .leftJoin(boffMediaRoles, eq(boffMediaRoles.id, links.roleId))
        .where(and(inArray(users.id, ids), isNull(users.deletedAt)));
      const grouped = new Map<number, FullUserDataSafe & { roles: string[] }>();
      for (const { boffmedia_users, rotom_users, role } of rows) {
        const id = boffmedia_users.id;
        let item = grouped.get(id);
        if (!item) {
          item = { boffmedia_users, rotom_users, roles: [] };
          grouped.set(id, item);
        }
        if (role) item.roles.push(role);
      }
      return ids.map((id) => {
        const item = grouped.get(id);
        return item ? { ...item, roles: currentRoles(item.roles) } : null;
      });
    },
    64,
    new WorkSlots(2),
  );
  refreshIdentity(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0)
      throw new Error('Invalid user id');
    return this.refreshUsers.get(id);
  }

  async findFullUserByUsername(
    username: string,
  ): Promise<FullUserDataSafe | null> {
    if (!username || username.trim() === '') {
      throw new Error('Username is required');
    }

    try {
      const rows = await this.db
        .select(this.fullUserSelectWithoutPassword)
        .from(boffMediaUsers)
        .leftJoin(rotomUsers, eq(boffMediaUsers.uuid, rotomUsers.uuid))
        .where(
          and(
            eq(boffMediaUsers.username, username),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      if (rows.length === 0) return null;

      return {
        boffmedia_users: rows[0].boffmedia_users,
        rotom_users: rows[0].rotom_users,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to find full user by username ${username}:`,
        error,
      );
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      // Must run before the wrap below: that wrap keeps only `error.message`,
      // and the driver code this reads lives on the cause chain.
      throwIfDatabaseUnavailable(error);
      throw new Error(`Failed to find full user: ${error.message}`);
    }
  }

  async findFullUserByUuid(uuid: string): Promise<FullUserDataSafe | null> {
    if (!uuid || uuid.trim() === '') {
      throw new Error('UUID is required');
    }

    try {
      const rows = await this.db
        .select({
          boffmedia_users: this.userSelectWithoutPassword,
          rotom_users: rotomUsers,
        })
        .from(rotomUsers)
        .leftJoin(boffMediaUsers, eq(boffMediaUsers.uuid, rotomUsers.uuid))
        .where(and(eq(rotomUsers.uuid, uuid), isNull(boffMediaUsers.deletedAt)))
        .execute();

      if (rows.length === 0) return null;

      return {
        boffmedia_users: rows[0]
          .boffmedia_users as unknown as BoffMediaUserSafe,
        rotom_users: rows[0].rotom_users,
      };
    } catch (error: any) {
      this.logger.error(`Failed to find full user by UUID ${uuid}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      // Must run before the wrap below: that wrap keeps only `error.message`,
      // and the driver code this reads lives on the cause chain.
      throwIfDatabaseUnavailable(error);
      throw new Error(`Failed to find full user: ${error.message}`);
    }
  }

  async findFullUserByEmail(email: string): Promise<FullUserDataSafe | null> {
    if (!email || email.trim() === '') {
      throw new Error('Email is required');
    }

    try {
      const rows = await this.db
        .select(this.fullUserSelectWithoutPassword)
        .from(boffMediaUsers)
        .leftJoin(rotomUsers, eq(boffMediaUsers.uuid, rotomUsers.uuid))
        .where(
          and(
            eq(boffMediaUsers.email, email),
            isNull(boffMediaUsers.deletedAt),
          ),
        )
        .execute();

      if (rows.length === 0) return null;

      return {
        boffmedia_users: rows[0].boffmedia_users,
        rotom_users: rows[0].rotom_users,
      };
    } catch (error: any) {
      this.logger.error(`Failed to find full user by email ${email}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      // Must run before the wrap below: that wrap keeps only `error.message`,
      // and the driver code this reads lives on the cause chain.
      throwIfDatabaseUnavailable(error);
      throw new Error(`Failed to find full user: ${error.message}`);
    }
  }

  async getUserRoles(userId: number): Promise<string[]> {
    if (!userId || userId <= 0) {
      throw new Error('Valid user ID is required');
    }

    try {
      const data = await this.db
        .select({ role: boffMediaRoles.name })
        .from(boffMediaUserRoles)
        .leftJoin(
          boffMediaRoles,
          eq(boffMediaRoles.id, boffMediaUserRoles.roleId),
        )
        .where(eq(boffMediaUserRoles.userId, userId))
        .execute();

      return currentRoles(
        data.map((d: { role: string | null }) => d.role ?? '').filter(Boolean),
      );
    } catch (error: any) {
      this.logger.error(`Failed to get user roles for user ${userId}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to get user roles: ${error.message}`);
    }
  }

  // ==================== UPDATE OPERATIONS ====================

  async updateUser(
    id: number,
    updateData: Partial<BoffMediaUser>,
  ): Promise<BoffMediaUserSafe> {
    if (!id || id <= 0) {
      throw new Error('Valid ID is required');
    }

    try {
      // Check if user exists
      const existingUser = await this.findUserById(id);
      if (!existingUser) {
        throw new Error(`User with ID ${id} not found`);
      }

      // Update user
      await this.db
        .update(boffMediaUsers)
        .set(updateData)
        .where(eq(boffMediaUsers.id, id))
        .execute();

      // Return updated user
      const updatedUser = await this.findUserById(id);
      if (!updatedUser) {
        throw new Error('Failed to retrieve updated user');
      }

      return updatedUser;
    } catch (error: any) {
      this.logger.error(`Failed to update user ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`User update failed: ${error.message}`);
    }
  }

  // ==================== DELETE OPERATIONS ====================

  async deleteUser(id: number): Promise<boolean> {
    if (!id || id <= 0) {
      throw new Error('Valid ID is required');
    }

    try {
      // findUserById already excludes soft-deleted rows, so a repeat delete
      // reports "not found".
      const existingUser = await this.findUserById(id);
      if (!existingUser) {
        throw new Error(`User with ID ${id} not found`);
      }

      const tombstone = `deleted_user_${id}`;

      // GDPR soft-delete: keep the row so foreign keys / leaderboards / history
      // survive, but scrub every PII field and stamp deletedAt. Reads and login
      // exclude deletedAt rows.
      //
      // Both statements run in ONE transaction: they were two sequential awaits,
      // so a failure in between left an account scrubbed on the users table but
      // still named on the public leaderboard — half-anonymised, and with no
      // second attempt possible (the row now reads as already deleted).
      await this.db.transaction(async (tx) => {
        await tx
          .update(boffMediaUsers)
          .set({
            deletedAt: new Date(),
            username: tombstone,
            email: `deleted+${id}@deleted.invalid`,
            password: null,
            uuid: null,
            googleId: null,
            discordId: null,
            twitchId: null,
            steamId: null,
            profilePicture: DEFAULT_PROFILE_PICTURE,
            coverImage: null,
            bio: null,
          })
          .where(eq(boffMediaUsers.id, id));

        // Anonymize the public-facing participant identity (leaderboards).
        await tx
          .update(boffMediaParticipants)
          .set({ nickname: tombstone, avatar: null })
          .where(eq(boffMediaParticipants.userId, id));
      });

      return true;
    } catch (error: any) {
      this.logger.error(`Failed to soft-delete user ${id}:`, error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`User deletion failed: ${error.message}`);
    }
  }

  // ==================== VALIDATION OPERATIONS ====================

  async checkUserExists(
    identifier: string,
    type: 'id' | 'username' | 'email' | 'uuid',
  ): Promise<boolean> {
    try {
      let user: BoffMediaUserSafe | null = null;

      switch (type) {
        case 'id':
          user = await this.findUserById(parseInt(identifier));
          break;
        case 'username':
          user = await this.findUserByUsername(identifier);
          break;
        case 'email':
          user = await this.findUserByEmail(identifier);
          break;
        case 'uuid':
          user = await this.findUserByUuid(identifier);
          break;
      }

      return !!user;
    } catch (error: any) {
      this.logger.error(`Failed to check if user exists ${identifier}:`, error);
      return false;
    }
  }

  async checkMultipleFieldsExist(fields: {
    username?: string;
    email?: string;
    uuid?: string;
  }): Promise<BoffMediaUserSafe[]> {
    try {
      const conditions = [];

      if (fields.username) {
        conditions.push(eq(boffMediaUsers.username, fields.username));
      }
      if (fields.email) {
        conditions.push(eq(boffMediaUsers.email, fields.email));
      }
      if (fields.uuid) {
        conditions.push(eq(boffMediaUsers.uuid, fields.uuid));
      }

      if (conditions.length === 0) {
        return [];
      }

      return await this.db
        .select(this.userSelectWithoutPassword)
        .from(boffMediaUsers)
        .where(and(or(...conditions), isNull(boffMediaUsers.deletedAt)))
        .execute();
    } catch (error: any) {
      this.logger.error('Failed to check multiple fields exist:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to check user existence: ${error.message}`);
    }
  }

  // ==================== STATISTICS ====================

  async getUserCount(): Promise<number> {
    try {
      const users = await this.findAllUsers();
      return users.length;
    } catch (error: any) {
      this.logger.error('Failed to get user count:', error);
      return 0;
    }
  }

  // ==================== SESSION REVOCATION ====================

  /**
   * Current website session revocation counter, or null if the account is gone
   * or soft-deleted. Single keyed lookup — the guard runs this on every website
   * request that carries a user claim, and the design trades a cache miss for
   * one round trip per logout scenario (password change, password reset, or an
   * explicit sign-out-everywhere).
   *
   * Returns null in two cases: user does not exist, or is soft-deleted (deletedAt
   * IS NOT NULL). Both are rejections — a non-existent user and a deleted one
   * should not be in an active session.
   */
  private readonly sessionVersions = new ReadBatch<number, number | null>(
    async (ids) => {
      const rows = this.sessionReader
        ? await this.sessionReader.versions(ids)
        : await selectVersions(this.db, ids);
      const versions = new Map(rows.map((r) => [r.id, r.v]));
      return ids.map((id) => versions.get(id) ?? null);
    },
    128,
    // Authentication cannot wait behind tournament jobs in the shared
    // batch queue. The database pool still bounds total connections.
    new WorkSlots(4),
    25,
  );
  async getSessionVersion(userId: number): Promise<number | null> {
    try {
      return await this.sessionVersions.get(userId);
    } catch (error: any) {
      this.logger.error(
        `Failed to get session version for user ${userId}:`,
        error,
      );
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to get session version: ${error.message}`);
    }
  }

  /**
   * Increment the website session revocation counter, invalidating every
   * outstanding session at once. Used by password change, password reset,
   * and explicit sign-out-everywhere.
   */
  async bumpSessionVersion(userId: number): Promise<void> {
    try {
      await this.db
        .update(boffMediaUsers)
        .set({
          sessionVersion: sql`${boffMediaUsers.sessionVersion} + 1`,
        })
        .where(eq(boffMediaUsers.id, userId));
    } catch (error: any) {
      this.logger.error(
        `Failed to bump session version for user ${userId}:`,
        error,
      );
      if (error instanceof HttpException) throw error;
      throw new Error(`Failed to bump session version: ${error.message}`);
    }
  }
}
