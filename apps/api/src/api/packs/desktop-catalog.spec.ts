import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { PacksCatalogService } from './packs-catalog.service';
import type { PacksDownloadsService } from './packs-downloads.service';

jest.mock('@/config/env', () => ({ env: { CURSEFORGE_API_KEY: 'test' } }));

const file = {
  id: 21,
  modId: 7,
  gameId: 432,
  fileFingerprint: 123,
  hashes: [{ algo: 1, value: 'a'.repeat(40) }],
  displayName: 'Test',
  downloadUrl: null,
  fileName: 'example.jar',
  fileLength: 30,
};

it('only returns requested exact Minecraft matches with a verification hash', async () => {
  const post = jest.fn(() =>
    of({
      status: 200,
      data: {
        data: {
          exactMatches: [
            file,
            { ...file, hashes: [] },
            { ...file, gameId: 1 },
            { ...file, fileFingerprint: 765 },
          ].map((item) => ({ file: item })),
          partialMatches: [{ file }],
        },
      },
    }),
  );
  const catalog = new PacksCatalogService(
    { post } as unknown as HttpService,
    {} as PacksDownloadsService,
  );
  expect(await catalog.matchMinecraftFiles([123])).toEqual([
    {
      projectId: '7',
      fileId: '21',
      sha1: 'a'.repeat(40),
      fingerprint: 123,
      downloadable: false,
      displayName: 'Test',
    },
  ]);
  expect(post).toHaveBeenCalledWith(
    'https://api.curseforge.com/v1/fingerprints',
    { fingerprints: [123] },
    expect.anything(),
  );
});

it('blocks restricted files and mismatched projects before requesting bytes', async () => {
  const get = jest
    .fn()
    .mockReturnValueOnce(of({ status: 200, data: { data: file } }))
    .mockReturnValueOnce(
      of({
        status: 200,
        data: { data: { ...file, downloadUrl: 'allowed', modId: 8 } },
      }),
    );
  const curseforge = jest.fn();
  const catalog = new PacksCatalogService(
    { get } as unknown as HttpService,
    { curseforge } as unknown as PacksDownloadsService,
  );
  await expect(catalog.desktopFile(7, 21)).rejects.toThrow();
  await expect(catalog.desktopFile(7, 21)).rejects.toThrow();
  expect(curseforge).not.toHaveBeenCalled();
});
