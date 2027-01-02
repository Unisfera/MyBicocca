// The first boot of a simulator: given up after BOOT_MS, and then made again with another simulator, BOOTS in all.
import { readFile } from 'node:fs/promises';
import { NoAnswer, answered, run } from './shell.ts';

/**
 * How long a boot may take. The 81 boots of two full runs that came to an end took 181 s at most, half of them 88 s or
 * less (CI runs 53129632384 and 53256142926, 2 Jan 2027). On iOS 26.0 eight of 44 never did, in the 20 minutes they
 * were given, while 99 s was the longest of the others: a boot that takes longer than this is one that hangs.
 */
export const BOOT_MS = 6 * 60_000;

/** What `answered` calls a boot (shell.ts): a boot without an answer is known by it. */
export const BOOT = "The simulator's boot";

/**
 * What `simctl bootstatus -d` said last: how long the boot had taken, what it waited for and why. It tells all of it
 * anew every second.
 */
export function lastSaid(words: string): string {
	// The terminal's own signs go: it begins with "^D" and two steps back.
	const told = words.replace(/\^D[\b]*|\r/g, '').split(/\n(?=\[[^\]]*\] Status=)/).at(-1)!;
	const lines = told.split('\n').map((line) => line.trim()).filter(Boolean);
	return lines.join('; ').slice(0, 400) || 'nothing';
}

/**
 * Waits until the simulator has booted, BOOT_MS at most. simctl keeps what it says to itself until it ends, where
 * nobody reads along: eight boots that hung left no word of how far they had come. So it is given a terminal
 * (`script`, which writes each word to `words` at once), and a boot that hangs says where. One that was looked at
 * said no more than that it was being watched: 201 processes stood still, and the Mac was at rest.
 */
export async function booted(udid: string, words: string): Promise<void> {
	await answered(BOOT, BOOT_MS, () =>
		run('script', ['-q', '-t', '0', words, 'xcrun', 'simctl', 'bootstatus', udid, '-b', '-d'], { timeout: BOOT_MS }).catch(async (error: unknown) => {
			throw Error(`it said last: ${lastSaid(await readFile(words, 'utf8').catch(() => ''))}`, { cause: error });
		})
	);
}

/**
 * How many simulators are booted at most, one after the other. About one boot in seven hangs on iOS 26.0, and another
 * one on the same Mac mostly does not: of 30 in the lab 27 came up in 58 to 130 s; after one that hung the next came up
 * twice and hung once, and the third then came up (run 53279389915). All three take less than the 20 minutes one had.
 */
export const BOOTS = 3;

/**
 * Makes a simulator and boots it; where the boot hangs, makes another and boots that one, BOOTS in all. Another, as
 * the first one's own data may be what it hung on. Gives the one that booted. What fails otherwise is not tried again,
 * and a last boot that hangs is the machine's fault, as the only one was before (shell.ts `beforeBrowser`).
 */
export async function firstBoot(make: () => Promise<string>, boot: (udid: string, which: string) => Promise<void>): Promise<string> {
	for (let n = 1; ; n++) {
		const udid = await make();
		const which = `boot ${n} of at most ${BOOTS}`;
		try {
			await boot(udid, which);
			return udid;
		} catch (error) {
			if (!(error instanceof NoAnswer && error.message.startsWith(BOOT))) throw error;
			console.log(`::warning title=A simulator did not boot::The simulator did not boot in ${error.after / 1000} s (${which})${n < BOOTS ? ', so another of the same type is made' : ''}. ${error.message}`);
			if (n === BOOTS) throw error;
		}
	}
}
