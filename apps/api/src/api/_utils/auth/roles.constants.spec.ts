import {
  LEGACY_ROLE_NAMES as SHARED_LEGACY,
  USER_ROLES as SHARED_USER_ROLES,
} from '@boffmedia/shared/roles';
import {
  currentRoles,
  holdsAdminRole,
  LEGACY_ROLE_NAMES,
  rolesForClients,
  storedRoleNames,
  USER_ROLES,
} from './roles.constants';

describe('role names', () => {
  it('match the copy in packages/shared', () => {
    expect(USER_ROLES).toEqual(SHARED_USER_ROLES);
    expect(LEGACY_ROLE_NAMES).toEqual(SHARED_LEGACY);
  });

  it('fit in boffmedia_roles.name', () => {
    for (const name of Object.values(USER_ROLES)) {
      expect(name.length).toBeLessThanOrEqual(32);
    }
  });

  it('reads an old name as the role it is now, once, and leaves the rest alone', () => {
    expect(
      currentRoles(['BOFF_ADMIN', 'ROTOM_ADMIN', 'WINGULL2_ADMIN', 'GOBIERNO']),
    ).toEqual(['BOFF_ADMIN', 'WINGULL2_ADMIN', 'WINGULL2_GOBIERNO']);
  });

  it('gives no role to what is not a list of names', () => {
    for (const value of [undefined, null, 'ROTOM_ADMIN', {}, [1, null]]) {
      expect(currentRoles(value)).toEqual([]);
    }
    expect(currentRoles(['constructor', 'toString'])).toEqual([
      'constructor',
      'toString',
    ]);
  });

  it('sends both names out, and reading them back gives the same roles', () => {
    const sent = rolesForClients(['GOB_ALCALDE', 'BOFF_ADMIN_CONTENT']);
    expect(sent).toEqual([
      'WINGULL2_ALCALDE',
      'BOFF_ADMIN_CONTENT',
      'GOB_ALCALDE',
    ]);
    expect(currentRoles(sent)).toEqual([
      'WINGULL2_ALCALDE',
      'BOFF_ADMIN_CONTENT',
    ]);
  });

  it('never adds a role the account does not hold', () => {
    expect(rolesForClients([])).toEqual([]);
    expect(rolesForClients(['BOFF_ADMIN'])).toEqual(['BOFF_ADMIN']);
    expect(currentRoles(rolesForClients(['WINGULL2_AGENTE']))).toEqual([
      'WINGULL2_AGENTE',
    ]);
  });

  it('asks an administrator for the second factor under either name', () => {
    expect(holdsAdminRole(['ROTOM_ADMIN'])).toBe(true);
    expect(holdsAdminRole(['WINGULL2_ADMIN'])).toBe(true);
    expect(holdsAdminRole(['GOB_ALCALDE', 'WINGULL2_ALCALDE'])).toBe(false);
    expect(holdsAdminRole(undefined)).toBe(false);
  });

  it('looks a role up by both names', () => {
    expect(storedRoleNames([USER_ROLES.WINGULL2_ADMIN])).toEqual([
      'WINGULL2_ADMIN',
      'ROTOM_ADMIN',
    ]);
  });
});
