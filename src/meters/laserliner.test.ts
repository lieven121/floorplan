import { describe, expect, it } from 'vite-plus/test';
import { laserlinerDecoder } from './laserliner';

/** Feeds the pieces as the meter sends them. */
function decode(...pieces: string[]) {
  const d = laserlinerDecoder();
  return pieces.flatMap((p) => d(new TextEncoder().encode(p)));
}
const live = (mm: number) => ({ type: 'live', mm });
const final = (mm: number) => ({ type: 'final', mm });

// The pieces below were recorded from a T4 Pro.
describe('Laserliner T4 Pro', () => {
  it('shows the running distance and fills in only the last', () => {
    expect(
      decode('MS:2.011m ;0;0;2;90.', '0\r\n', 'MS:2.010m ;0;0;2;90.', '0\r\nMS:2.010m ;0;4', ';2;90.0\r\n'),
    ).toEqual([live(2011), live(2010), final(2010)]);
  });

  it('skips the message about another measuring point', () => {
    expect(decode('MS:m ;0;0;1\r\n', 'MS:m ;1;0;1\r\n', 'MS:1.910m ;0;4;0;90.0\r\n')).toEqual([final(1910)]);
  });

  it('reads a tilt below the horizon', () => {
    expect(decode('MS:0.246m ;0;4;2;-0.', '6\r\n')).toEqual([final(246)]);
  });

  it('Pythagoras: only the result', () => {
    expect(
      decode('MS:2.241m ;1;0;2;121', '.2\r\n', 'MS:0.721m ;1;1;2;-17', '9.5\r\n', 'MS:2.121m ;1;1;2;-17', '9.5\r\n'),
    ).toEqual([live(2241), live(721), final(2121)]);
  });

  it('horizontal distance: only the result, also twice in a row', () => {
    const one = ['MS:2.008m ;5;0;2;89.', '9\r\n', 'MS:0.003m ;5;0;2;89.', '9\r\n'];
    expect(decode(...one, ...one)).toEqual([live(2008), final(3), live(2008), final(3)]);
  });

  it('area and volume: the sides, not the result', () => {
    expect(decode('MS:0.484m ;3;0;2;-179.6\r\n', 'MS:0.326m ;3;1;2;1.5\r\n', 'MS:1.577m ;3;1;2;1.5\r\n')).toEqual([
      final(484),
      final(326),
    ]);
    expect(
      decode('MS:2.006m ;4;0;2;90.0\r\n', 'MS:0.941m ;4;1;2;3.3\r\n', 'MS:0.941m ;4;2;2;4.3\r\n', 'MS:17.762m ;4;2;2;4.3\r\n'),
    ).toEqual([final(2006), final(941), final(941)]);
  });

  it('a calculation that was broken off does not turn a side into a result', () => {
    expect(decode('MS:1.000m ;1;0;2;0\r\n', 'MS:1.100m ;1;0;2;0\r\n')).toEqual([live(1000), live(1100)]);
  });

  it('asks for metres instead of guessing another unit', () => {
    expect(decode('MS:6.58ft ;0;4;2;0.0\r\n')).toEqual([{ type: 'problem', text: 'Set the meter to metres (m)' }]);
  });
});
