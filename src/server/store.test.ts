import test from 'node:test';
import assert from 'node:assert/strict';
import { AppStore } from './store.ts';
import { PASSAGES } from '../src/data/passages.ts';

test('account registration, login, and friend search work across users', () => {
  const store = new AppStore({ filePath: null, sessionSecret: 'test-secret' });

  const alice = store.registerAccount('Alice', 'pass1234');
  assert.equal(alice.ok, true);

  const bob = store.registerAccount('Bob', 'pass5678');
  assert.equal(bob.ok, true);

  const dup = store.registerAccount('alice', 'pass1234');
  assert.equal(dup.ok, false);

  const badLogin = store.loginAccount('Bob', 'wrong');
  assert.equal(badLogin.ok, false);

  const okLogin = store.loginAccount('Bob', 'pass5678');
  assert.equal(okLogin.ok, true);
  if (okLogin.ok) {
    assert.equal(store.verifyToken(okLogin.token), 'bob');
  }

  const searchResults = store.searchAccounts('alice', 'bo', new Set(['bob']));
  assert.equal(searchResults.length, 1);
  assert.equal(searchResults[0].name, 'Bob');
  assert.equal(searchResults[0].online, true);
});

test('challenge lifecycle lets two friends join, race, and award a crown', () => {
  const store = new AppStore({ filePath: null, sessionSecret: 'test-secret' });
  store.registerAccount('Alice', 'pass1234');
  store.registerAccount('Bob', 'pass5678');

  const created = store.createChallengeRoom('alice', 'bob', PASSAGES[0], 60);
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const incomingForBob = store.getIncomingChallenges('bob');
  assert.equal(incomingForBob.length, 1);
  assert.equal(incomingForBob[0].id, created.room.id);

  const accepted = store.acceptChallenge(created.room.id, 'bob');
  assert.equal(accepted.ok, true);
  if (accepted.ok) assert.equal(accepted.room.guestAccepted, true);

  const lobbyEdit = store.updateLobbySettings(created.room.id, 'bob', { durationSeconds: 90 });
  assert.equal(lobbyEdit.ok, true);
  if (lobbyEdit.ok) assert.equal(lobbyEdit.room.durationSeconds, 90);

  const started = store.startRace(created.room.id, 'alice');
  assert.equal(started.ok, true);
  if (started.ok) assert.equal(started.room.status, 'racing');

  const aliceText = PASSAGES[0].text.slice(0, 140);
  const bobText = PASSAGES[0].text.slice(0, 40);

  store.submitRaceResult(created.room.id, 'alice', aliceText, []);
  const finishRes = store.submitRaceResult(created.room.id, 'bob', bobText, []);
  assert.equal(finishRes.ok, true);
  if (finishRes.ok) {
    assert.equal(finishRes.room.status, 'finished');
    assert.equal(finishRes.room.winnerKey, 'alice');
    assert.equal(finishRes.winnerAwardedKey, 'alice');
    assert.equal(store.getAccount('alice')?.progress.crowns, 1);
  }
});
