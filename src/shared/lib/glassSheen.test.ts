import { alphaOf } from './glassSheen';

// Glass is told apart by its see-through fill (idea 3 of 18.11).
describe('alphaOf', () => {
  it('reads the alpha of every form a browser computes', () => {
    expect(alphaOf('rgba(255, 255, 255, 0.45)')).toBe(0.45);
    expect(alphaOf('rgb(255 255 255 / 0.12)')).toBe(0.12);
    expect(alphaOf('color(srgb 1 1 1 / 60%)')).toBe(0.6);
    expect(alphaOf('rgb(91, 63, 217)')).toBe(1);
    expect(alphaOf('transparent')).toBe(0);
  });
});
