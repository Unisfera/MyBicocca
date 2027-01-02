/* A discussion deleted from its own page: where the student is once the forum has answered. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubPage } from '#lib/testing/page.ts';

const held = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/forum/7/42') },
	/** Where a navigation begun, and not over yet, goes. */
	navigating: { to: null as object | null },
	leave: vi.fn(async () => {}),
	toast: vi.fn(),
	askDelete: () => {},
	confirm: async () => {},
	deleted: () => {}
}));
const nothing = vi.hoisted(() => () => ({ default: () => ({}) }));
const post = {
	id: 1,
	parentId: null,
	timeCreated: 0,
	subject: 'Domanda',
	author: { id: 2, fullName: 'Student' },
	capabilities: { reply: false, edit: false }
};
const forum = {
	id: 7,
	courseId: 5,
	wide: false,
	pages: {},
	newPosts: new Map(),
	discussion: () => undefined,
	showThread: () => () => {},
	markRead: () => {},
	forget: () => {}
};
vi.mock('$app/state', () => ({ page: held.page, navigating: held.navigating }));
vi.mock('$app/navigation', () => ({ afterNavigate: () => {}, goto: async () => {} }));
vi.mock('#lib/data/errors.ts', () => ({ toDataError: (error: unknown) => error }));
vi.mock('#lib/data/errorMessage.ts', () => ({ errorMessage: String }));
vi.mock('#lib/data/keys.ts', () => ({ accountKey: () => '' }));
vi.mock('#lib/data/session.svelte.ts', () => ({
	session: { current: { account: { id: 'a', displayName: 'Student' } } }
}));
vi.mock('#lib/data/query.svelte.ts', () => ({
	mutate: () => new Promise<void>((done) => (held.deleted = done)),
	query: () => ({ data: { posts: [post] }, status: 'success', refresh: async () => {} }),
	setQueryData: () => {}
}));
vi.mock('#lib/features/course/links.ts', () => ({
	coursePath: (...parts: unknown[]) => `/${parts.slice(1).join('/')}`
}));
vi.mock('#lib/ui/leavePage.ts', () => ({ pageLeaver: () => held.leave }));
vi.mock('#lib/ui/media.ts', () => ({ reducedMotion: { current: true } }));
vi.mock('#lib/ui/platform.ts', () => ({ isTypingTarget: () => false }));
vi.mock('#lib/ui/shortcuts.svelte.ts', () => ({ registerShortcuts: () => {} }));
vi.mock('#lib/ui/toast.svelte.ts', () => ({ toast: { show: held.toast } }));
vi.mock('#lib/ui/ConfirmDialog.svelte', () => ({
	default: (_: unknown, { onconfirm }: { onconfirm: () => Promise<void> }) => {
		held.confirm = onconfirm;
		return {};
	}
}));
vi.mock('#lib/ui/PullToRefresh.svelte', () => ({
	default: (anchor: unknown, { children }: { children: (anchor: unknown) => void }) => {
		children(anchor);
		return {};
	}
}));
vi.mock('#lib/ui/Banner.svelte', nothing);
vi.mock('#lib/ui/Button.svelte', nothing);
vi.mock('#lib/ui/EmptyState.svelte', nothing);
vi.mock('#lib/ui/ErrorState.svelte', nothing);
vi.mock('../forumState.svelte.ts', () => ({ getForum: () => forum, knownFollowing: () => false }));
vi.mock('../queries.ts', () => ({
	discussionPostsQuery: () => ({}),
	discussionsKey: () => '',
	postsKey: () => ''
}));
vi.mock('../visit.ts', () => ({
	ThreadVisit: class {
		observe() {}
	}
}));
vi.mock('../writes.ts', () => ({ deletePost: async () => {}, markViewed: () => {} }));
vi.mock('./AuthorAvatar.svelte', nothing);
vi.mock('./Composer.svelte', nothing);
vi.mock('./ThreadHeader.svelte', nothing);
vi.mock('./ThreadSkeleton.svelte', nothing);
vi.mock('./PostCard.svelte', () => ({
	default: (_: unknown, { ondelete }: { ondelete: () => void }) => {
		held.askDelete = ondelete;
		return {};
	}
}));

let shown: object;
const focused = vi.fn();

/** Deletes the discussion by its opening post; `meanwhile` comes before the forum has answered. */
async function remove(meanwhile = () => {}) {
	held.askDelete();
	const done = held.confirm();
	meanwhile();
	held.deleted();
	await done;
}

beforeEach(async () => {
	stubPage();
	vi.clearAllMocks();
	held.navigating.to = null;
	held.page.url = new URL('https://app.test/forum/7/42');
	const count = document.createElement('p');
	count.id = 'forum-7-count';
	Object.assign(count, { focus: focused });
	document.body.append(count);
	const { default: Thread } = await import('./Thread.svelte');
	shown = mount(Thread, { target: document.body, props: { discussionId: 42 } });
	flushSync();
});
afterEach(async () => {
	await unmount(shown);
	vi.unstubAllGlobals();
});

it('goes to the forum’s list, and puts the focus on its count', async () => {
	await remove();
	expect(held.leave).toHaveBeenCalledOnce();
	expect(focused).toHaveBeenCalledOnce();
});

it.each([
	['elsewhere', () => (held.page.url = new URL('https://app.test/calendar'))],
	['on the way elsewhere, a Back begun', () => (held.navigating.to = {})]
])('leaves alone who is %s by then, told that it was deleted', async (_, go) => {
	await remove(() => void go());
	expect(held.toast).toHaveBeenCalledOnce();
	expect(held.leave).not.toHaveBeenCalled();
	expect(focused).not.toHaveBeenCalled();
});
