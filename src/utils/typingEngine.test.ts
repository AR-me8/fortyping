import test from 'node:test';
import assert from 'node:assert/strict';
import { PASSAGES, pickRandomPassage } from '../data/passages';
import {
  analyzeMistakes,
  calculateCoinDelta,
  computeLiveHighlights,
  computeSpeedsFromText,
  formatTime
} from './typingEngine';

test('passage bank has 20 distinct non-empty passages', () => {
  assert.equal(PASSAGES.length, 20);
  const titles = new Set(PASSAGES.map((p) => p.title));
  assert.equal(titles.size, 20);
  for (const p of PASSAGES) {
    assert.ok(p.text.length > 100, `Expected substantial text for ${p.title}`);
  }
});

test('pickRandomPassage never returns the excluded title', () => {
  const first = PASSAGES[0].title;
  for (let i = 0; i < 25; i++) {
    const picked = pickRandomPassage(first);
    assert.notEqual(picked.title, first);
  }
});

test('computeLiveHighlights highlights active word in yellow and wrong words in red', () => {
  const passage = 'The quick brown fox jumps';

  const initial = computeLiveHighlights(passage, '');
  assert.equal(initial.activeIndex, 0);
  assert.equal(initial.tokens[0].status, 'active');
  assert.equal(initial.tokens[1].status, 'untyped');

  const typingCorrectPrefix = computeLiveHighlights(passage, 'The qui');
  assert.equal(typingCorrectPrefix.tokens[0].status, 'done');
  assert.equal(typingCorrectPrefix.tokens[1].status, 'active');
  assert.equal(typingCorrectPrefix.tokens[1].matchedPrefixLen, 3);
  assert.equal(typingCorrectPrefix.activeIndex, 1);

  const typingWrongPrefix = computeLiveHighlights(passage, 'The qx');
  assert.equal(typingWrongPrefix.tokens[0].status, 'done');
  assert.equal(typingWrongPrefix.tokens[1].status, 'active-wrong');
  assert.equal(typingWrongPrefix.wrongCount, 1);

  const completedWrongWord = computeLiveHighlights(passage, 'The quack ');
  assert.equal(completedWrongWord.tokens[0].status, 'done');
  assert.equal(completedWrongWord.tokens[1].status, 'wrong');
  assert.equal(completedWrongWord.tokens[2].status, 'active');
  assert.equal(completedWrongWord.activeIndex, 2);
});

test('computeLiveHighlights stays aligned via DP when a word is skipped', () => {
  const passage = 'In the ordinary course of judicial administration';
  const res = computeLiveHighlights(passage, 'In ordinary cour');
  assert.equal(res.tokens[0].status, 'done'); // In
  assert.equal(res.tokens[1].status, 'wrong'); // the (skipped -> red)
  assert.equal(res.tokens[2].status, 'done'); // ordinary
  assert.equal(res.tokens[3].status, 'active'); // course (yellow active)
  assert.equal(res.activeIndex, 3);
});

test('analyzeMistakes & computeSpeedsFromText calculate net WPM and penalties', () => {
  const passage = 'Court clerks verify docket numbers carefully.';
  const exactStats = computeSpeedsFromText(passage, passage, 60);
  assert.equal(exactStats.full, 0);
  assert.equal(exactStats.half, 0);
  assert.equal(exactStats.errPct, 0);
  assert.ok(exactStats.net > 0);

  const typoStats = analyzeMistakes(passage, 'court clerks verify doket numbers carefully.');
  assert.equal(typoStats.half, 1); // lowercase 'court'
  assert.equal(typoStats.full, 1); // 'doket'
  assert.equal(typoStats.penaltyPoints, 1.5);
});

test('calculateCoinDelta rewards hitting target WPM and deducts below target', () => {
  assert.ok(calculateCoinDelta(40, 200, 35) > 0);
  assert.equal(calculateCoinDelta(20, 200, 35), -0.5);
  assert.equal(calculateCoinDelta(50, 0, 35), 0);
  assert.equal(formatTime(65), '01:05');
});
