import { normalize, extractKeywords } from '../categorization/rules';
import { previewLearningKeywords } from '../categorization/learning';

describe('categorization/rules normalization', () => {
  it('lowercases, trims, and collapses whitespace', () => {
    expect(normalize('  PICK   n   Pay  ')).toBe('pick n pay');
  });

  it('leaves already-normalized strings alone', () => {
    expect(normalize('spotify usa')).toBe('spotify usa');
  });
});

describe('categorization/rules extractKeywords', () => {
  it('returns unigrams, bigrams, and trigrams, skipping short tokens', () => {
    const kw = extractKeywords('Pick n Pay Crown Crossing');
    expect(kw).toEqual(
      expect.arrayContaining(['pick', 'pay', 'crown', 'crossing', 'pick pay', 'crown crossing'])
    );
    // 'n' is filtered out because length <= 2
    expect(kw).not.toContain('n');
  });

  it('handles single-word descriptions', () => {
    expect(extractKeywords('Spotify')).toEqual(['spotify']);
  });

  it('handles empty / whitespace-only input', () => {
    expect(extractKeywords('   ')).toEqual([]);
    expect(extractKeywords('a b')).toEqual([]); // both too short
  });
});

describe('learning preview', () => {
  it('picks the 5 longest keywords, longest first', () => {
    const preview = previewLearningKeywords('Pick n Pay Crown Crossing Sandton');
    expect(preview.length).toBeLessThanOrEqual(5);
    // Longest keyword should be first
    for (let i = 1; i < preview.length; i++) {
      expect(preview[i - 1].length).toBeGreaterThanOrEqual(preview[i].length);
    }
  });
});
