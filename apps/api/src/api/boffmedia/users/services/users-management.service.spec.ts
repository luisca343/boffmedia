import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { BoffMediaUsersManagementService } from './users-management.service';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';
import { PasswordService } from '@api/auth/password.service';
import { AuditService } from '@api/_repositories/audit.service';
import { TwitchLinkService } from '@api/boffmedia/linked-accounts/twitch-link.service';

const mockRepo = {
  checkMultipleFieldsExist: jest.fn(),
  createUser: jest.fn(),
  createParticipant: jest.fn(),
  findUserByUsername: jest.fn(),
  findUserByEmail: jest.fn(),
  findUserByUuid: jest.fn(),
  findUserByGoogleId: jest.fn(),
  findUserById: jest.fn(),
  findAllUsers: jest.fn(),
  findFullUserByUsernameWithPassword: jest.fn(),
  findFullUserByUsername: jest.fn(),
  findFullUserByEmail: jest.fn(),
  findFullUserByUuid: jest.fn(),
  updateUser: jest.fn(),
  deleteUser: jest.fn(),
  getUserRoles: jest.fn(),
  getUserCount: jest.fn(),
  bumpSessionVersion: jest.fn(),
  findUserByTwitchId: jest.fn(),
};

const mockTwitchLink = {
  exchangeForLink: jest.fn(),
  saveLink: jest.fn(),
  unlink: jest.fn(),
  deleteForUser: jest.fn(),
};

const mockPasswordService = {
  hashPassword: jest.fn().mockResolvedValue('$hashed$'),
  verifyPassword: jest.fn(),
  validatePassword: jest.fn(),
  generateOAuthPassword: jest.fn().mockReturnValue('OAuthPass123!'),
};

const mockLogger = { log: jest.fn(), error: jest.fn(), warn: jest.fn() };

const mockUser = {
  id: 1,
  username: 'TrainerAsh',
  email: 'ash@pokemon.com',
  uuid: 'abc-123',
} as any;
const mockFullUser = {
  boffmedia_users: {
    id: 1,
    username: 'TrainerAsh',
    email: 'ash@pokemon.com',
    password: '$hashed$',
  },
  rotom_users: { username: 'TrainerAsh', uuid: 'abc-123', world: 'main' },
} as any;

describe('BoffMediaUsersManagementService', () => {
  let service: BoffMediaUsersManagementService;

  // The service records `user.password_change`; AuditService never throws by
  // contract, so a bare jest.fn() is a faithful stand-in.
  const mockAudit = { record: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoffMediaUsersManagementService,
        { provide: Logger, useValue: mockLogger },
        { provide: BoffMediaUsersRepository, useValue: mockRepo },
        { provide: PasswordService, useValue: mockPasswordService },
        { provide: AuditService, useValue: mockAudit },
        { provide: TwitchLinkService, useValue: mockTwitchLink },
      ],
    }).compile();

    service = module.get<BoffMediaUsersManagementService>(
      BoffMediaUsersManagementService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── createUser ───────────────────────────────────────────────────────────────

  describe('createUser()', () => {
    const validData = {
      email: 'ash@pokemon.com',
      username: 'TrainerAsh',
      password: 'Pikach00!',
    };

    it('creates user with hashed password and returns safe user', async () => {
      mockRepo.checkMultipleFieldsExist.mockResolvedValue([]);
      mockRepo.createUser.mockResolvedValue(mockUser);
      mockRepo.createParticipant.mockResolvedValue(undefined);

      const result = await service.createUser(validData);

      expect(result.username).toBe('TrainerAsh');
      expect(mockPasswordService.hashPassword).toHaveBeenCalledWith(
        'Pikach00!',
      );
      expect(mockRepo.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ password: '$hashed$' }),
      );
      expect(mockRepo.createParticipant).toHaveBeenCalled();
    });

    it('throws ConflictException when username already exists', async () => {
      mockRepo.checkMultipleFieldsExist.mockResolvedValue([
        { username: 'TrainerAsh' },
      ]);

      await expect(service.createUser(validData)).rejects.toThrow('username');
    });

    it('throws ConflictException when email already exists', async () => {
      mockRepo.checkMultipleFieldsExist.mockResolvedValue([
        { email: 'ash@pokemon.com' },
      ]);

      await expect(service.createUser(validData)).rejects.toThrow('email');
    });

    it('throws BadRequestException when email format is invalid', async () => {
      await expect(
        service.createUser({ ...validData, email: 'not-an-email' }),
      ).rejects.toThrow('Invalid user data');
    });

    it('throws BadRequestException when password is too short', async () => {
      await expect(
        service.createUser({ ...validData, password: '123' }),
      ).rejects.toThrow('Invalid user data');
    });

    it('throws BadRequestException when username is empty', async () => {
      await expect(
        service.createUser({ ...validData, username: '' }),
      ).rejects.toThrow('Invalid user data');
    });
  });

  // ─── findOrCreateUser ─────────────────────────────────────────────────────────

  describe('findOrCreateUser()', () => {
    it('returns existing user when found by username', async () => {
      mockRepo.findUserByUsername.mockResolvedValue(mockUser);

      const result = await service.findOrCreateUser({
        email: 'ash@pokemon.com',
        username: 'TrainerAsh',
        password: 'pass',
      });

      expect(result.isNew).toBe(false);
      expect(result.user.username).toBe('TrainerAsh');
      expect(mockRepo.createUser).not.toHaveBeenCalled();
    });

    it('creates new user when not found', async () => {
      mockRepo.findUserByUsername.mockResolvedValue(null);
      mockRepo.findUserByEmail.mockResolvedValue(null);
      mockRepo.checkMultipleFieldsExist.mockResolvedValue([]);
      mockRepo.createUser.mockResolvedValue(mockUser);
      mockRepo.createParticipant.mockResolvedValue(undefined);

      const result = await service.findOrCreateUser({
        email: 'ash@pokemon.com',
        username: 'TrainerAsh',
        password: 'Pikach00!',
      });

      expect(result.isNew).toBe(true);
    });
  });

  // ─── getUserByUsername ────────────────────────────────────────────────────────

  describe('getUserByUsername()', () => {
    it('returns user when found', async () => {
      mockRepo.findUserByUsername.mockResolvedValue(mockUser);

      await expect(service.getUserByUsername('TrainerAsh')).resolves.toEqual(
        mockUser,
      );
    });

    it('throws BadRequestException when username is empty', async () => {
      await expect(service.getUserByUsername('')).rejects.toThrow(
        'Username is required',
      );
    });
  });

  // ─── validateUser ─────────────────────────────────────────────────────────────

  describe('validateUser()', () => {
    it('returns session user when credentials are valid', async () => {
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(true);
      mockRepo.getUserRoles.mockResolvedValue(['user']);

      const result = await service.validateUser('TrainerAsh', 'Pikach00!');

      expect(result).not.toBeNull();
      expect(result!.name).toBe('TrainerAsh');
      expect(result!.roles).toEqual(['user']);
    });

    it('returns null when user not found', async () => {
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(null);

      await expect(service.validateUser('unknown', 'pass')).resolves.toBeNull();
    });

    it('returns null when password is wrong', async () => {
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(false);

      await expect(
        service.validateUser('TrainerAsh', 'wrongpass'),
      ).resolves.toBeNull();
    });

    it('throws BadRequestException when credentials are missing', async () => {
      await expect(service.validateUser('', '')).rejects.toThrow(
        'Username and password are required',
      );
    });
  });

  // ─── updateUser ───────────────────────────────────────────────────────────────

  describe('updateUser()', () => {
    it('forwards whitelisted profile fields to the repository', async () => {
      mockRepo.updateUser.mockResolvedValue(mockUser);

      await service.updateUser(1, { username: 'newname', bio: 'hi' });

      expect(mockRepo.updateUser).toHaveBeenCalledWith(1, {
        username: 'newname',
        bio: 'hi',
      });
    });

    it('never hashes/sets a password through the generic update path', async () => {
      mockRepo.updateUser.mockResolvedValue(mockUser);

      await service.updateUser(1, { username: 'newname' });

      expect(mockPasswordService.hashPassword).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when id is 0', async () => {
      await expect(service.updateUser(0, {})).rejects.toThrow(
        'Valid ID is required',
      );
    });
  });

  // ─── deleteUser ───────────────────────────────────────────────────────────────

  describe('deleteUser()', () => {
    it('returns success when deleted', async () => {
      mockRepo.deleteUser.mockResolvedValue(true);

      const result = await service.deleteUser(1);

      expect(result.success).toBe(true);
    });

    it('returns failure message when deletion fails', async () => {
      mockRepo.deleteUser.mockResolvedValue(false);

      const result = await service.deleteUser(1);

      expect(result.success).toBe(false);
    });
  });

  // ─── getUserCount ─────────────────────────────────────────────────────────────

  describe('getUserCount()', () => {
    it('returns user count from repo', async () => {
      mockRepo.getUserCount.mockResolvedValue(42);

      await expect(service.getUserCount()).resolves.toBe(42);
    });

    it('returns 0 on repo error (does not throw)', async () => {
      mockRepo.getUserCount.mockRejectedValue(new Error('DB error'));

      await expect(service.getUserCount()).resolves.toBe(0);
    });
  });

  // ─── changePassword ───────────────────────────────────────────────────────────────

  describe('changePassword()', () => {
    it('changes password and bumps session version', async () => {
      mockRepo.findUserById.mockResolvedValue(mockUser);
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(true);
      mockPasswordService.validatePassword.mockReturnValue({
        isValid: true,
        errors: [],
        strength: 'strong',
      });
      mockRepo.updateUser.mockResolvedValue(mockUser);
      mockRepo.bumpSessionVersion.mockResolvedValue(undefined);

      const result = await service.changePassword(1, 'OldPass1!', 'NewPass1!');

      expect(result.success).toBe(true);
      expect(mockPasswordService.hashPassword).toHaveBeenCalledWith(
        'NewPass1!',
      );
      expect(mockRepo.updateUser).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ password: '$hashed$' }),
      );
      expect(mockRepo.bumpSessionVersion).toHaveBeenCalledWith(1);
    });

    it('writes a user.password_change audit row naming the account', async () => {
      mockRepo.findUserById.mockResolvedValue(mockUser);
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(true);
      mockPasswordService.validatePassword.mockReturnValue({
        isValid: true,
        errors: [],
        strength: 'strong',
      });
      mockRepo.updateUser.mockResolvedValue(mockUser);
      mockRepo.bumpSessionVersion.mockResolvedValue(undefined);

      await service.changePassword(1, 'OldPass1!', 'NewPass1!');

      // The action string is asserted literally: it is what an incident review
      // greps for, so renaming it is a breaking change, not a refactor.
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          domain: 'boffmedia',
          subjectType: 'user',
          subjectId: 1,
          action: 'user.password_change',
          actor: 1,
        }),
      );
    });

    it('records no audit row when the current password is wrong', async () => {
      mockRepo.findUserById.mockResolvedValue(mockUser);
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(false);

      await expect(
        service.changePassword(1, 'WrongPass1!', 'NewPass1!'),
      ).rejects.toThrow();

      // A failed attempt must not look like a successful change in the trail.
      expect(mockAudit.record).not.toHaveBeenCalled();
    });

    it('rejects invalid new password without bumping session version', async () => {
      mockRepo.findUserById.mockResolvedValue(mockUser);
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(true);
      mockPasswordService.validatePassword.mockReturnValue({
        isValid: false,
        errors: ['Password must be at least 8 characters'],
        strength: 'weak',
      });

      await expect(
        service.changePassword(1, 'OldPass1!', 'weak'),
      ).rejects.toThrow('Password validation failed');

      expect(mockRepo.bumpSessionVersion).not.toHaveBeenCalled();
    });

    it('rejects wrong current password without bumping session version', async () => {
      mockRepo.findUserById.mockResolvedValue(mockUser);
      mockRepo.findFullUserByUsernameWithPassword.mockResolvedValue(
        mockFullUser,
      );
      mockPasswordService.verifyPassword.mockResolvedValue(false);

      await expect(
        service.changePassword(1, 'WrongPass1!', 'NewPass1!'),
      ).rejects.toThrow('Current password is incorrect');

      expect(mockRepo.bumpSessionVersion).not.toHaveBeenCalled();
    });
  });
});

describe('BoffMediaUsersManagementService Twitch linking', () => {
  let service: BoffMediaUsersManagementService;
  const pending = { twitchId: '42', login: 'ash' };
  const dto = {
    code: 'c',
    redirectUri: 'https://boffmedia.es/api/twitch/link/callback',
    wallConsent: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        BoffMediaUsersManagementService,
        { provide: Logger, useValue: mockLogger },
        { provide: BoffMediaUsersRepository, useValue: mockRepo },
        { provide: PasswordService, useValue: mockPasswordService },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: TwitchLinkService, useValue: mockTwitchLink },
      ],
    }).compile();
    service = module.get(BoffMediaUsersManagementService);
  });

  it('linkTwitchWithCode exchanges, links, then saves the row with the consent', async () => {
    mockTwitchLink.exchangeForLink.mockResolvedValue(pending);
    mockRepo.findUserByTwitchId.mockResolvedValue(null);
    mockRepo.updateUser.mockResolvedValue(mockUser);
    const out = await service.linkTwitchWithCode(1, dto);
    expect(mockTwitchLink.exchangeForLink).toHaveBeenCalledWith(
      dto.code,
      dto.redirectUri,
    );
    expect(mockRepo.updateUser).toHaveBeenCalledWith(1, { twitchId: '42' });
    expect(mockTwitchLink.saveLink).toHaveBeenCalledWith(1, pending, true);
    expect(out).toBe(mockUser);
    expect(JSON.stringify(out)).not.toMatch(/token/i);
  });

  it('applies the existing 409 conflict rule BEFORE saving the link', async () => {
    mockTwitchLink.exchangeForLink.mockResolvedValue(pending);
    mockRepo.findUserByTwitchId.mockResolvedValue({ id: 99 });
    await expect(service.linkTwitchWithCode(1, dto)).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(mockTwitchLink.saveLink).not.toHaveBeenCalled();
    expect(mockRepo.updateUser).not.toHaveBeenCalled();
  });

  it('does not link anything when the exchange fails', async () => {
    mockTwitchLink.exchangeForLink.mockRejectedValue(new Error('rejected'));
    await expect(service.linkTwitchWithCode(1, dto)).rejects.toThrow();
    expect(mockRepo.updateUser).not.toHaveBeenCalled();
    expect(mockTwitchLink.saveLink).not.toHaveBeenCalled();
  });

  it("unlinkProvider('twitch') delegates to TwitchLinkService.unlink (row + id in one tx)", async () => {
    mockRepo.findUserById.mockResolvedValue(mockUser);
    await expect(service.unlinkProvider(1, 'twitch')).resolves.toBe(mockUser);
    expect(mockTwitchLink.unlink).toHaveBeenCalledWith(1);
    expect(mockRepo.updateUser).not.toHaveBeenCalled();
  });

  it('other providers still clear their column only', async () => {
    mockRepo.updateUser.mockResolvedValue(mockUser);
    await service.unlinkProvider(1, 'discord');
    expect(mockRepo.updateUser).toHaveBeenCalledWith(1, { discordId: null });
    expect(mockTwitchLink.unlink).not.toHaveBeenCalled();
  });

  it('GDPR delete removes the link row after the soft-delete', async () => {
    mockRepo.deleteUser.mockResolvedValue(true);
    await service.deleteUser(1);
    expect(mockTwitchLink.deleteForUser).toHaveBeenCalledWith(1);
  });

  it('GDPR delete still succeeds if the link row cleanup fails (logged without secrets)', async () => {
    mockRepo.deleteUser.mockResolvedValue(true);
    mockTwitchLink.deleteForUser.mockRejectedValue(new Error('db down'));
    await expect(service.deleteUser(1)).resolves.toMatchObject({
      success: true,
    });
  });
});
