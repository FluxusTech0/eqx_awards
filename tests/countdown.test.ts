import { expect, test } from 'vitest';
import { timeLeft } from '../src/features/countdown/timeLeft';

const target = new Date(2026, 11, 20, 21, 0, 0);

test('conta dias, horas, minutos e segundos e reconhece o grande dia', () => {
  expect(timeLeft(target, new Date(2026, 11, 18, 19, 58, 59))).toEqual({
    days: 2, hours: 1, minutes: 1, seconds: 1, reached: false, bigDay: false,
  });
  expect(timeLeft(target, new Date(2026, 11, 20, 0, 0, 0))).toMatchObject({ reached: false, bigDay: true });
  expect(timeLeft(target, new Date(2026, 11, 22))).toMatchObject({ days: 0, reached: true, bigDay: true });
});
