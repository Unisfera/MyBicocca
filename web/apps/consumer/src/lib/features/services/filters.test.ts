import { describe, expect, it } from 'vitest';
import { parseKinds, type Deadline, type DeadlineSource } from './deadlines.ts';
import { deadlineFilters, kindSearch } from './filters.ts';

const due = (source: DeadlineSource, id: string) => ({ source, id }) as Deadline;
const fee = due('fee', '1');
const exam = due('exam', '2');
const otherFee = due('fee', '3');
const result = due('result', '4');
const on = (...kinds: DeadlineSource[]) => new Set(kinds);

/* The same cases as Android's DeadlineFiltersTest. */
describe('the deadlines’ filters', () => {
	it('are not there without a deadline, also with a kind on', () => {
		expect(deadlineFilters([], on())).toBeUndefined();
		expect(deadlineFilters([], on('fee'))).toBeUndefined();
	});

	it('are there for deadlines of one kind too, with its count', () => {
		const filters = deadlineFilters([fee, otherFee], on())!;
		expect(filters.total).toBe(2);
		expect(filters.kinds).toEqual([{ source: 'fee', count: 2 }]);
		expect(filters.shown).toEqual([fee, otherFee]);
	});

	it('stand in the kinds’ own order, not the deadlines’', () => {
		const filters = deadlineFilters([fee, exam, otherFee, result], on())!;
		expect(filters.total).toBe(4);
		expect(filters.kinds).toEqual([
			{ source: 'result', count: 1 },
			{ source: 'fee', count: 2 },
			{ source: 'exam', count: 1 }
		]);
	});

	it('leave the deadlines of the kinds that are on, and keep their counts', () => {
		const filters = deadlineFilters([fee, exam, otherFee, result], on('exam', 'fee'))!;
		expect(filters.shown).toEqual([fee, exam, otherFee]);
		expect(filters.total).toBe(4);
		expect(filters.kinds).toHaveLength(3);
	});

	it('keep a kind that is on when it has no deadline', () => {
		const filters = deadlineFilters([exam], on('fee'))!;
		expect(filters.kinds).toEqual([
			{ source: 'fee', count: 0 },
			{ source: 'exam', count: 1 }
		]);
		expect(filters.shown).toEqual([]);
	});

	it('are in the address as it is read again', () => {
		expect(kindSearch(on())).toBe('');
		expect(kindSearch(on('exam', 'result'))).toBe('?kind=result,exam');
		const param = new URLSearchParams(kindSearch(on('exam', 'result'))).get('kind');
		expect(parseKinds(param)).toEqual(on('exam', 'result'));
	});
});
