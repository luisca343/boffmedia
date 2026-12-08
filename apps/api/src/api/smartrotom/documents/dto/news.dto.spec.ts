import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateNewsDto } from './news.dto';

const base = { title: 'T', content: 'C' };
const parse = (body: object) =>
  plainToInstance(UpdateNewsDto, { ...base, ...body });
const errorsOf = async (body: object) => validate(parse(body));

describe('UpdateNewsDto article extras', () => {
  it('accepts the three extras at their limits, or none', async () => {
    expect(await errorsOf({})).toHaveLength(0);
    expect(
      await errorsOf({
        aside: 'a'.repeat(280),
        eventAt: '2026-12-20T18:00:00.000Z',
        eventFacts: 'f'.repeat(120),
      }),
    ).toHaveLength(0);
  });

  it('refuses an aside over 280, facts over 120 and a bad date', async () => {
    expect(await errorsOf({ aside: 'a'.repeat(281) })).not.toHaveLength(0);
    expect(await errorsOf({ eventFacts: 'f'.repeat(121) })).not.toHaveLength(0);
    expect(await errorsOf({ eventAt: 'next friday' })).not.toHaveLength(0);
    expect(await errorsOf({ eventAt: '2026-13-45' })).not.toHaveLength(0);
  });

  it('counts the trimmed length, not the padded one', async () => {
    const padded = `  ${'a'.repeat(280)}  `;
    expect(await errorsOf({ aside: padded })).toHaveLength(0);
    expect(parse({ aside: padded }).aside).toBe('a'.repeat(280));
  });

  it('keeps null and turns blank into null so the field clears', async () => {
    const body = { aside: null, eventAt: null, eventFacts: null };
    expect(await errorsOf(body)).toHaveLength(0);
    expect(parse(body)).toMatchObject(body);
    const blank = parse({ aside: '   ', eventAt: '', eventFacts: '' });
    expect(blank).toMatchObject({
      aside: null,
      eventAt: null,
      eventFacts: null,
    });
    expect(await validate(blank)).toHaveLength(0);
  });
});
