import { Test } from '@nestjs/testing';
import { CajaService } from './caja.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ClaimCajaDto } from './dto/claim-caja.dto';
import {
  CajaRepository,
  fitSkinBatch,
  SKIN_UNITS_PER_CLAIM,
} from './repositories/caja.repository';
import { BIDKEA_ORDERS_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

describe('CajaService', () => {
  let service: CajaService;
  const spend = jest.fn();
  const spendByIds = jest.fn();
  const reserve = jest.fn();
  const reserveByIds = jest.fn();
  const confirm = jest.fn();
  const editionNames = jest.fn();

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        CajaService,
        {
          provide: CajaRepository,
          useValue: { spend, spendByIds, reserve, reserveByIds, confirm },
        },
        { provide: BIDKEA_ORDERS_REPOSITORY_TOKEN, useValue: { editionNames } },
      ],
    }).compile();
    service = module.get(CajaService);
    spend.mockReset();
    spendByIds.mockReset();
    reserve.mockReset();
    reserveByIds.mockReset();
    confirm.mockReset();
    editionNames.mockReset().mockResolvedValue(new Map());
  });

  it('splits spent rows into chested items and party Pokémon', async () => {
    spend.mockResolvedValue([
      {
        id: 1,
        itemId: 'minecraft:diamond',
        itemType: 'item',
        itemData: null,
        granted: 5,
      },
      {
        id: 2,
        itemId: 'Incineroar de Wolfey',
        itemType: 'pokemon',
        itemData: 'Incineroar lvl:50',
        granted: 1,
      },
    ]);

    const res = await service.claim('u', 'arcade');

    expect(res.objetos).toEqual([{ id: 'minecraft:diamond', cantidad: 5 }]);
    expect(res.pokemon).toEqual([{ spec: 'Incineroar lvl:50', cantidad: 1 }]);
  });

  it('turns a skin:<type> row into a carrier item with a skin object', async () => {
    spend.mockResolvedValue([
      {
        id: 3,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block_multi',
        itemData: 'ws:/bidkea/sofa',
        granted: 2,
      },
      {
        id: 4,
        itemId: 'minecraft:diamond',
        itemType: 'item',
        itemData: null,
        granted: 1,
      },
    ]);

    const res = await service.claim('u', 'bidkea');

    expect(res.objetos).toEqual([
      {
        id: 'armourers_workshop:skin',
        cantidad: 2,
        skin: { id: 'ws:/bidkea/sofa', type: 'block_multi' },
      },
      { id: 'minecraft:diamond', cantidad: 1 },
    ]);
    expect(Object.keys(res.objetos[1])).toEqual(['id', 'cantidad']);
  });

  it.each([
    ['an empty skin id', 'skin:block', ''],
    ['no skin id', 'skin:block', null],
    ['an empty skin type', 'skin:', 'ws:/bidkea/sofa'],
  ])(
    'refuses the grant for a skin row with %s instead of a blank carrier',
    async (_case, itemType, itemData) => {
      reserve.mockResolvedValue({
        reservationId: 'r',
        rows: [
          {
            id: 9,
            itemId: 'armourers_workshop:skin',
            itemType,
            itemData,
            granted: 1,
          },
        ],
      });

      await expect(service.reserve('u', 'bidkea')).rejects.toThrow(
        /Caja row 9 is a skin with no/,
      );
    },
  );

  it('names a numbered edition piece from the label join, and only that one', async () => {
    const rows = [
      {
        id: 5,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block',
        itemData: 'ws:/bidkea/lapras',
        granted: 1,
      },
      {
        id: 6,
        itemId: 'armourers_workshop:skin',
        itemType: 'skin:block',
        itemData: 'ws:/bidkea/silla',
        granted: 1,
      },
      {
        id: 7,
        itemId: 'minecraft:diamond',
        itemType: 'item',
        itemData: null,
        granted: 1,
      },
    ];
    reserve.mockResolvedValue({ reservationId: 'r', rows });
    editionNames.mockResolvedValue(
      new Map([[5, 'Lapras · Edición de invierno n.º 07 de 50']]),
    );

    const res = await service.reserve('u', 'bidkea');

    // Only skinned rows are looked up; a plain item never is.
    expect(editionNames).toHaveBeenCalledWith([5, 6]);
    expect(res.objetos[0]).toEqual({
      id: 'armourers_workshop:skin',
      cantidad: 1,
      skin: { id: 'ws:/bidkea/lapras', type: 'block' },
      name: 'Lapras · Edición de invierno n.º 07 de 50',
    });
    expect(res.objetos[1]).not.toHaveProperty('name');
    expect(Object.keys(res.objetos[2])).toEqual(['id', 'cantidad']);
  });

  it('does not ask for labels when nothing skinned is granted', async () => {
    spend.mockResolvedValue([
      {
        id: 8,
        itemId: 'minecraft:diamond',
        itemType: 'item',
        itemData: null,
        granted: 1,
      },
    ]);
    await service.claim('u', 'arcade');
    expect(editionNames).not.toHaveBeenCalled();
  });

  it('accepts bidkea as a claim source', async () => {
    const dto = plainToInstance(ClaimCajaDto, {
      uuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      source: 'bidkea',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts pullbewear as a claim source', async () => {
    const dto = plainToInstance(ClaimCajaDto, {
      uuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      source: 'pullbewear',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('falls back to itemId when a Pokémon row has no spec', async () => {
    spend.mockResolvedValue([
      {
        id: 3,
        itemId: 'pikachu',
        itemType: 'pokemon',
        itemData: null,
        granted: 1,
      },
    ]);
    const res = await service.claim('u', 'arcade');
    expect(res.pokemon).toEqual([{ spec: 'pikachu', cantidad: 1 }]);
  });

  it('returns a durable key only for a valid mission parcel', async () => {
    const itemData = 'f'.repeat(64);
    const row = {
      id: 7,
      itemId: 'minecraft:paper',
      itemType: 'item',
      itemData,
      granted: 2,
    };
    for (const bad of [
      { id: 8 },
      { itemData: null },
      { itemType: 'pokemon' },
      { granted: 65 },
    ]) {
      reserveByIds.mockResolvedValueOnce({
        reservationId: 'a',
        rows: [{ ...row, ...bad }],
      });
      await expect(service.reserve('u', 'misiones', [7], 1)).rejects.toThrow();
    }
    reserveByIds.mockResolvedValueOnce({ reservationId: 'b', rows: [row] });
    expect(await service.reserve('u', 'misiones', [7], 1)).toEqual({
      reservationId: 'b',
      parcelKey: itemData,
      objetos: [{ id: row.itemId, cantidad: 2 }],
      pokemon: [],
    });
  });

  it('only reserves a single mission row and refuses one-shot mission claims', async () => {
    await expect(service.claim('u', 'misiones', [7])).rejects.toThrow();
    await expect(service.reserve('u', 'misiones')).rejects.toThrow();
    await expect(service.reserve('u', 'misiones', [7, 8], 1)).rejects.toThrow();
    await expect(service.reserve('u', 'misiones', [-1], 1)).rejects.toThrow();
    expect(spendByIds).not.toHaveBeenCalled();
    expect(spend).not.toHaveBeenCalled();
    expect(reserve).not.toHaveBeenCalled();
    expect(reserveByIds).not.toHaveBeenCalled();
    reserveByIds.mockResolvedValue({ reservationId: null, rows: [] });
    await expect(service.reserve('u', 'misiones', [7])).rejects.toThrow();
    await service.reserve('u', 'misiones', [7], 1);
    expect(reserveByIds).toHaveBeenCalledWith('u', [7], 'misiones');
  });

  it('uses the id selector when ids are given, else spends the whole source', async () => {
    spendByIds.mockResolvedValue([]);
    await service.claim('u', 'arcade', [7, 8]);
    expect(spendByIds).toHaveBeenCalledWith('u', [7, 8]);
    expect(spend).not.toHaveBeenCalled();

    spend.mockResolvedValue([]);
    await service.claim('u', 'mine');
    expect(spend).toHaveBeenCalledWith('u', 'mine');
  });

  it('returns two empty channels when nothing is owed', async () => {
    spend.mockResolvedValue([]);
    const res = await service.claim('u', 'mine');
    expect(res).toEqual({ objetos: [], pokemon: [] });
  });

  describe('reserve', () => {
    it('returns the reservationId alongside the same split grant', async () => {
      reserve.mockResolvedValue({
        reservationId: 'r-1',
        rows: [
          {
            id: 1,
            itemId: 'minecraft:diamond',
            itemType: 'item',
            itemData: null,
            granted: 5,
          },
          {
            id: 2,
            itemId: 'x',
            itemType: 'pokemon',
            itemData: 'Incineroar lvl:50',
            granted: 1,
          },
        ],
      });

      const res = await service.reserve('u', 'arcade');

      expect(res.reservationId).toBe('r-1');
      expect(res.objetos).toEqual([{ id: 'minecraft:diamond', cantidad: 5 }]);
      expect(res.pokemon).toEqual([{ spec: 'Incineroar lvl:50', cantidad: 1 }]);
    });

    it('uses the id selector when ids are given, else reserves the whole source', async () => {
      reserveByIds.mockResolvedValue({ reservationId: null, rows: [] });
      await service.reserve('u', 'arcade', [7, 8]);
      expect(reserveByIds).toHaveBeenCalledWith('u', [7, 8], 'arcade');
      expect(reserve).not.toHaveBeenCalled();

      reserve.mockResolvedValue({ reservationId: null, rows: [] });
      await service.reserve('u', 'mine');
      expect(reserve).toHaveBeenCalledWith('u', 'mine');
    });

    it('carries a null reservationId and empty channels when nothing is owed', async () => {
      reserve.mockResolvedValue({ reservationId: null, rows: [] });
      const res = await service.reserve('u', 'mine');
      expect(res).toEqual({ reservationId: null, objetos: [], pokemon: [] });
    });
  });

  describe('confirm', () => {
    it('reports how many rows the repository spent', async () => {
      confirm.mockResolvedValue(2);
      const res = await service.confirm('u', 'r-1');
      expect(confirm).toHaveBeenCalledWith('u', 'r-1');
      expect(res).toEqual({ confirmed: 2 });
    });

    it('reports 0 for a replayed or expired reservation', async () => {
      confirm.mockResolvedValue(0);
      const res = await service.confirm('u', 'r-gone');
      expect(res).toEqual({ confirmed: 0 });
    });
  });

  describe('fitSkinBatch (W-D1: a skin carrier stacks to 1, the mod refuses past 270)', () => {
    const skin = (id: number, granted: number) => ({
      id,
      itemType: 'skin:block',
      granted,
    });
    const plain = (id: number, granted: number) => ({
      id,
      itemType: 'item',
      granted,
    });
    const ids = (rows: { id: number }[]) => rows.map((r) => r.id);

    it('caps skinned units at 270 per claim', () => {
      expect(SKIN_UNITS_PER_CLAIM).toBe(270);
    });

    it('takes whole skin rows, oldest first, while they fit; the rest stays owed', () => {
      const rows = [skin(1, 99), skin(2, 99), skin(3, 99), skin(4, 50)];
      // 99 + 99 = 198; +99 = 297 does not fit; +50 = 248 does.
      expect(ids(fitSkinBatch(rows))).toEqual([1, 2, 4]);
    });

    it('exactly 270 fits', () => {
      expect(
        ids(fitSkinBatch([skin(1, 200), skin(2, 70), skin(3, 1)])),
      ).toEqual([1, 2]);
    });

    it('non-skin rows are never held back', () => {
      const rows = [plain(1, 500), skin(2, 270), plain(3, 64), skin(4, 1)];
      expect(ids(fitSkinBatch(rows))).toEqual([1, 2, 3]);
    });

    it('everything under the cap goes in one claim', () => {
      const rows = [skin(1, 3), plain(2, 8), skin(3, 1)];
      expect(fitSkinBatch(rows)).toEqual(rows);
    });

    it('a single oldest skin row past the cap goes alone, so its refusal is seen', () => {
      const rows = [plain(1, 5), skin(2, 300), skin(3, 1)];
      expect(ids(fitSkinBatch(rows))).toEqual([2]);
    });

    it('a later oversized skin row waits behind the ones that fit', () => {
      const rows = [skin(1, 10), skin(2, 300)];
      expect(ids(fitSkinBatch(rows))).toEqual([1]);
      expect(ids(fitSkinBatch([skin(2, 300)]))).toEqual([2]);
    });
  });
});
