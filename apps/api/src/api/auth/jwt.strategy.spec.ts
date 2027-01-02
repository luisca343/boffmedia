import { RequestRead } from '@api/_utils/request-read';
import { JwtService } from '@nestjs/jwt';
import { env } from '@/config/env';
import { Controller, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { BoffMediaUsersFacadeService } from '@api/boffmedia/users/users.facade.service';
import { BoffMediaUsersRepository } from '@api/boffmedia/users/repositories/users.repository';

jest.mock('@/config/env', () => ({
  env: {
    JWT_SECRET: 'test-secret-that-is-long-enough-32chars',
  },
}));

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usersRepository: jest.Mocked<
    Pick<BoffMediaUsersRepository, 'getSessionVersion'>
  >;

  beforeEach(async () => {
    const mockUsersService = {
      getUserById: jest.fn(),
    };

    const mockUsersRepository = {
      getSessionVersion: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: BoffMediaUsersFacadeService, useValue: mockUsersService },
        { provide: BoffMediaUsersRepository, useValue: mockUsersRepository },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
    usersRepository = module.get(BoffMediaUsersRepository);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  it('accepts existing tokens and rechecks session revocation on every request', async () => {
    const jwt = new JwtService({ secret: env.JWT_SECRET });
    const token = jwt.sign({ sub: 42, sv: 1, roles: [] }, { expiresIn: 60 });
    const authenticate = (raw: string) =>
      new Promise<boolean>((resolve, reject) => {
        const instance = Object.create(strategy);
        instance.success = () => resolve(true);
        instance.fail = () => resolve(false);
        instance.error = reject;
        instance.authenticate({ headers: { authorization: 'Bearer ' + raw } });
      });
    usersRepository.getSessionVersion
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);
    expect(await authenticate(token)).toBe(true);
    await expect(authenticate(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(
      await authenticate(jwt.sign({ sub: 42, sv: 2 }, { expiresIn: -1 })),
    ).toBe(false);
    expect(usersRepository.getSessionVersion).toHaveBeenCalledTimes(2);
  });
  it('never authorizes a revoked session even if its speculative read succeeds', async () => {
    const read = new RequestRead<number>();
    const fetch = jest.fn(async () => 1);
    usersRepository.getSessionVersion.mockResolvedValueOnce(9);
    await read.run(1, fetch, async () => {
      await expect(strategy.validate({ sub: 3, sv: 8 })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(read.take(3, 1)).toBeUndefined();
  });
  describe('validate()', () => {
    it('exposes signed game roles only on SmartRotom controllers', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(0);
      const guard = new JwtAuthGuard(new Reflector());
      const principal = await strategy.validate({
        sub: 1,
        typ: 'ingame',
        mcUuid: 'abc',
        roles: ['BOFF_ADMIN'],
        rotomRoles: ['WINGULL2_ADMIN', 'BOFF_ADMIN'],
      });
      const resolve = (path: string) => {
        @Controller(path)
        class TestController {}
        return guard.handleRequest(null, principal, null, {
          getHandler: () => resolve,
          getClass: () => TestController,
        } as unknown as ExecutionContext).roles;
      };
      expect(resolve('smartrotom/gobierno/me')).toEqual(['WINGULL2_ADMIN']);
      expect(resolve('smartrotom/gobierno/administracion')).toEqual([
        'WINGULL2_ADMIN',
      ]);
      expect(resolve('/smartrotom/apps')).toEqual(['WINGULL2_ADMIN']);
      expect(resolve('/smartrotom-other')).toEqual([]);
      expect(resolve('smartrotom-other')).toEqual([]);
      expect(resolve('boffmedia/admin')).toEqual([]);
    });

    it('reads the old role names of a session opened before the rename', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(0);
      const website = await strategy.validate({
        sub: 1,
        roles: ['BOFF_ADMIN', 'ROTOM_ADMIN'],
      });
      expect(website.roles).toEqual(['BOFF_ADMIN', 'WINGULL2_ADMIN']);

      const guard = new JwtAuthGuard(new Reflector());
      @Controller('smartrotom/gobierno/me')
      class GobiernoController {}
      const ingame = guard.handleRequest(
        null,
        await strategy.validate({
          sub: 1,
          typ: 'ingame',
          mcUuid: 'abc',
          rotomRoles: ['GOB_ALCALDE', 'BOFF_ADMIN'],
        }),
        null,
        {
          getHandler: () => GobiernoController,
          getClass: () => GobiernoController,
        } as unknown as ExecutionContext,
      );
      expect(ingame.roles).toEqual(['WINGULL2_ALCALDE']);
    });

    it('accepts a token with matching session version', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(2);

      const payload = {
        sub: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
        sv: 2, // matches current version
      };

      const result = await strategy.validate(payload);

      expect(result).toMatchObject({
        userId: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
      });
    });

    it('rejects a token with stale session version', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(3); // current version

      const payload = {
        sub: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
        sv: 2, // stale version
      };

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('accepts a token without sv claim against version 0 (backward compatibility)', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(0); // initial version

      const payload = {
        sub: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
        // no sv claim — token was minted before this feature
      };

      const result = await strategy.validate(payload);

      expect(result).toMatchObject({
        userId: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
      });
    });

    it('rejects a token without sv claim against bumped version', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(1); // version bumped (password change)

      const payload = {
        sub: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
        // no sv claim — token was minted before this feature, now version is 1
      };

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects when user does not exist (getSessionVersion returns null)', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(null);

      const payload = {
        sub: 999,
        username: 'NonExistent',
        email: 'none@example.com',
        sv: 0,
      };

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects when user is soft-deleted (getSessionVersion returns null)', async () => {
      usersRepository.getSessionVersion.mockResolvedValue(null);

      const payload = {
        sub: 1,
        username: 'TrainerAsh',
        email: 'ash@pokemon.com',
        sv: 0,
      };

      await expect(strategy.validate(payload)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
