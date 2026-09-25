import { describe, it, expect } from 'vitest';
import { parseCoordinates, isMapsShortLink } from './geo';

describe('parseCoordinates', () => {
  it.each([
    ['50.123, 19.456', 50.123, 19.456],
    ['50.123 19.456', 50.123, 19.456],
    ['  -33.8688,151.2093  ', -33.8688, 151.2093],
    ['https://www.google.com/maps/place/Jura/@50.4352,19.5443,15z/data=!3m1', 50.4352, 19.5443],
    ['50.123 N, 19.456 E', 50.123, 19.456],
    ['33.8688 S 70.6693 W', -33.8688, -70.6693],
  ])('parses %s', (input, latitude, longitude) => {
    expect(parseCoordinates(input)).toEqual({ latitude, longitude });
  });

  it('parses degrees-minutes-seconds', () => {
    const result = parseCoordinates(`50°26'08.2"N 19°32'39.1"E`)!;
    expect(result.latitude).toBeCloseTo(50 + 26 / 60 + 8.2 / 3600, 6);
    expect(result.longitude).toBeCloseTo(19 + 32 / 60 + 39.1 / 3600, 6);
  });

  it('negates DMS for the southern and western hemispheres', () => {
    const result = parseCoordinates(`33°52'07.7"S 151°12'33.5"W`)!;
    expect(result.latitude).toBeLessThan(0);
    expect(result.longitude).toBeLessThan(0);
  });

  it.each([
    '',
    '   ',
    'Jura Krakowsko-Częstochowska',
    '50, 19', // integers are not accepted as coordinates
    '95.5, 19.4', // latitude out of range
    '50.1, 190.4', // longitude out of range
    'https://maps.app.goo.gl/abc123',
  ])('returns null for %j', (input) => {
    expect(parseCoordinates(input)).toBeNull();
  });
});

describe('isMapsShortLink', () => {
  it.each([
    ['https://maps.app.goo.gl/abc123', true],
    ['  https://goo.gl/maps/abc  ', true],
    ['https://www.google.com/maps/@50.4,19.5,15z', false],
    ['https://evil.com/?maps.app.goo.gl', false],
    ['maps.app.goo.gl/abc', false], // not a URL without a scheme
    ['', false],
  ])('%j -> %s', (input, expected) => {
    expect(isMapsShortLink(input)).toBe(expected);
  });
});
