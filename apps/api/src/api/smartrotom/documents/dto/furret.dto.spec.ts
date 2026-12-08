import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateFurretIssueDto } from './furret.dto';

const quiz = () => ({
  title: 'Test',
  questions: [1, 2, 3].map((n) => ({
    text: `Q${n}`,
    options: ['a', 'b', 'c'],
  })),
  results: ['a', 'b', 'c'].map((letter) => ({
    letter,
    title: `T${letter}`,
    text: `X${letter}`,
  })),
});

const errorsOf = async (body: object) =>
  validate(plainToInstance(UpdateFurretIssueDto, body));

describe('UpdateFurretIssueDto poster and quiz', () => {
  it('accepts a full quiz, a poster, and null to clear both', async () => {
    expect(
      await errorsOf({
        quiz: quiz(),
        poster: { imageUrl: '/uploads/furret/p.jpg', caption: 'Cartel' },
      }),
    ).toHaveLength(0);
    expect(
      await errorsOf({
        poster: { imageUrl: 'https://example.com/p.png' },
      }),
    ).toHaveLength(0);
    expect(await errorsOf({ poster: null, quiz: null })).toHaveLength(0);
    expect(await errorsOf({})).toHaveLength(0);
  });

  it('refuses a quiz with 2 or 4 questions, or 2 or 4 options', async () => {
    const two = quiz();
    two.questions.pop();
    expect(await errorsOf({ quiz: two })).not.toHaveLength(0);
    const four = quiz();
    four.questions.push(four.questions[0]);
    expect(await errorsOf({ quiz: four })).not.toHaveLength(0);
    const opts = quiz();
    opts.questions[1].options = ['a', 'b'];
    expect(await errorsOf({ quiz: opts })).not.toHaveLength(0);
    opts.questions[1].options = ['a', 'b', 'c', 'd'];
    expect(await errorsOf({ quiz: opts })).not.toHaveLength(0);
  });

  it('refuses other than 3 results or a letter outside a, b, c', async () => {
    const few = quiz();
    few.results.pop();
    expect(await errorsOf({ quiz: few })).not.toHaveLength(0);
    const bad = quiz();
    bad.results[0].letter = 'd';
    expect(await errorsOf({ quiz: bad })).not.toHaveLength(0);
  });

  it('enforces the length limits', async () => {
    const cases: ((q: ReturnType<typeof quiz>) => void)[] = [
      (q) => (q.title = 'x'.repeat(81)),
      (q) => (q.questions[0].text = 'x'.repeat(121)),
      (q) => (q.questions[0].options[0] = 'x'.repeat(61)),
      (q) => (q.results[0].title = 'x'.repeat(61)),
      (q) => (q.results[0].text = 'x'.repeat(201)),
      (q) => (q.title = ''),
    ];
    for (const mutate of cases) {
      const q = quiz();
      mutate(q);
      expect(await errorsOf({ quiz: q })).not.toHaveLength(0);
    }
    const max = quiz();
    max.title = 'x'.repeat(80);
    max.questions[0].text = 'x'.repeat(120);
    max.questions[0].options[0] = 'x'.repeat(60);
    max.results[0].title = 'x'.repeat(60);
    max.results[0].text = 'x'.repeat(200);
    expect(await errorsOf({ quiz: max })).toHaveLength(0);
  });

  it('poster: caption <= 120 and only /uploads or https urls', async () => {
    const poster = (imageUrl: string, caption?: string) =>
      errorsOf({ poster: { imageUrl, caption } });
    expect(await poster('/uploads/a.jpg', 'x'.repeat(121))).not.toHaveLength(0);
    for (const bad of [
      'javascript:alert(1)',
      'http://example.com/a.jpg',
      '//example.com/a.jpg',
      '/other/a.jpg',
      'data:image/png;base64,AAAA',
      '',
      `https://example.com/${'x'.repeat(250)}`,
    ]) {
      expect(await poster(bad)).not.toHaveLength(0);
    }
  });
});
