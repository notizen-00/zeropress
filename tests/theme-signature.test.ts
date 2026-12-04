import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { signThemeFiles, verifyThemeSignature, themeKeyId } from '../apps/api/src/theme-signature';

test('offline Ed25519 packages reject unknown keys, tampering and missing required signatures', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const trusted = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const files = new Map([
    ['manifest.json', Buffer.from('{"id":"journal"}')],
    ['theme.json', Buffer.from('{}')],
  ]);
  const signed = signThemeFiles(files, privateKey);
  assert.deepEqual(
    signThemeFiles(new Map([...files].reverse()), privateKey).get('signature.json'),
    signed.get('signature.json'),
  );
  assert.equal(verifyThemeSignature(signed, [trusted], true), themeKeyId(publicKey));
  assert.equal(verifyThemeSignature(files, []), null);
  assert.throws(() => verifyThemeSignature(files, [], true), /requires signed/);
  assert.throws(() => verifyThemeSignature(signed, []), /not trusted/);
  signed.set('theme.json', Buffer.from('{"changed":true}'));
  assert.throws(() => verifyThemeSignature(signed, [trusted]), /verification failed/);
  signed.delete('signature.json');
  assert.equal(files.get('theme.json')!.toString(), '{}');
});
