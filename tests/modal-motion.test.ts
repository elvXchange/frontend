import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishDialogClose } from '../src/shared/components/modal-motion';

function fixture(finished: Promise<void>[]) {
  const events: string[] = [];
  const dialog = {
    getAnimations: () => finished.map((promise) => ({ finished: promise })),
    close: () => events.push('native close'),
  } as unknown as HTMLDialogElement;
  const cancel = finishDialogClose(dialog, () =>
    events.push('review or dismiss'),
  );
  return { events, cancel };
}
const settled = () => new Promise<void>((resolve) => setImmediate(resolve));

test('close and review wait for the exit animation, in that order', async () => {
  let finish!: () => void;
  const { events } = fixture([
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  ]);
  await settled();
  assert.deepEqual(events, []);
  finish();
  await settled();
  assert.deepEqual(events, ['native close', 'review or dismiss']);
});

test('reduced motion closes without waiting for an animation event', async () => {
  const { events } = fixture([]);
  await settled();
  assert.deepEqual(events, ['native close', 'review or dismiss']);
});

test('cancelled animations still allow dismissal', async () => {
  const { events } = fixture([
    Promise.reject(new Error('Animation cancelled')),
  ]);
  await settled();
  assert.deepEqual(events, ['native close', 'review or dismiss']);
});

test('unmount cleanup prevents stale close and review callbacks', async () => {
  let finish!: () => void;
  const { events, cancel } = fixture([
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  ]);
  cancel();
  finish();
  await settled();
  assert.deepEqual(events, []);
});
