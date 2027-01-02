// A first boot that hangs is given up and made again with another simulator, three in all; nothing else is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SimulatorStill } from '../device.ts';
import { BOOT, BOOTS, BOOT_MS, firstBoot, lastSaid } from './firstBoot.ts';
import { NoAnswer, beforeBrowser } from './shell.ts';

/** Simulators made one after the other, each boot ending as `ends` says, or well. */
function mac(...ends: (Error | undefined)[]) {
	const did: string[] = [];
	let made = 0;
	const run = () =>
		firstBoot(
			async () => (did.push(`made ${++made}`), `sim-${made}`),
			async (udid, which) => {
				did.push(`${udid}: ${which}`);
				const end = ends[made - 1];
				if (end) throw end;
			}
		);
	return { did, run };
}
const hung = () => new NoAnswer(`${BOOT} (it has failed to finish booting)`, BOOT_MS);

test('a simulator that boots is the one used, and no other is made', async () => {
	const { did, run } = mac();
	assert.equal(await run(), 'sim-1');
	assert.deepEqual(did, ['made 1', 'sim-1: boot 1 of at most 3']);
});

test('where a boot hangs another simulator is made and booted, and the log says which boot it was', async (t) => {
	const log = t.mock.method(console, 'log', () => {});
	const { did, run } = mac(hung(), hung());
	assert.equal(await run(), 'sim-3');
	assert.deepEqual(did, ['made 1', 'sim-1: boot 1 of at most 3', 'made 2', 'sim-2: boot 2 of at most 3', 'made 3', 'sim-3: boot 3 of at most 3']);
	const said = log.mock.calls.map((call) => String(call.arguments[0]));
	assert.equal(said.length, 2);
	assert.match(said[0]!, /did not boot in 360 s \(boot 1 of at most 3\), so another of the same type is made\./);
	assert.match(said[1]!, /did not boot in 360 s \(boot 2 of at most 3\), so another/);
});

test('a last boot that hangs is the machine’s fault: no other is made, and the log counts it too', async (t) => {
	const log = t.mock.method(console, 'log', () => {});
	const { did, run } = mac(...Array.from({ length: BOOTS }, hung));
	await assert.rejects(beforeBrowser(run), (error: unknown) => error instanceof SimulatorStill && /before the browser was opened: The simulator's boot/.test(error.message));
	assert.equal(did.filter((d) => d.startsWith('made')).length, BOOTS);
	assert.match(String(log.mock.calls.at(-1)?.arguments[0]), /\(boot 3 of at most 3\)\. The simulator's boot/);
});

test('what fails otherwise, and Safari’s first start without an answer, is not tried with another simulator', async () => {
	for (const error of [Error('no such runtime'), new NoAnswer("Safari's first start (simctl launch)", 120_000)]) {
		const { did, run } = mac(error);
		await assert.rejects(run(), error);
		assert.equal(did.filter((d) => d.startsWith('made')).length, 1);
	}
});

test('what a boot said last is its last look: how long, what for and why', () => {
	// As simctl of Xcode 26.6 writes it on a terminal (iOS 26.0, 2 Jan 2027).
	const look = (at: string, reason: string) => `[2027-01-02 09:57:15 +0000] Status=2, isTerminal=NO, Elapsed=${at}.\r\n\tWaiting on Data Migration\r\n\t\tReason:${reason}\r\n\r\n`;
	const words = `^D\b\bMonitoring boot status for lab 1 (A0085ECD).\r\n${look('00:18', 'Running plugin one')}${look('05:59', 'Running plugin two')}`;
	assert.equal(lastSaid(words), '[2027-01-02 09:57:15 +0000] Status=2, isTerminal=NO, Elapsed=05:59.; Waiting on Data Migration; Reason:Running plugin two');
	assert.equal(lastSaid(''), 'nothing');
	assert.equal(lastSaid('^D\b\bMonitoring boot status for lab 1 (A0085ECD).\n'), 'Monitoring boot status for lab 1 (A0085ECD).');
});

test('a boot is given nearly twice as long as the longest that came to an end, and all of them no longer than one was before', () => {
	assert.ok(BOOT_MS > 1.9 * 181_000);
	assert.ok(BOOTS * BOOT_MS < 20 * 60_000);
});
