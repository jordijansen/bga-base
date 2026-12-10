import {expect, Frame, Page, test} from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import {STATE_DIR} from '../../playwright.config';

/**
 * Helpers for the Studio specs. Found by probing Studio:
 *  - /1/<game>?table=<id> redirects to /tableview, which shows the game in a frame (/1/<game>?table=<id>):
 *    `window.gameui` lives in that frame, so every helper works on the game Frame, not the Page;
 *  - `&testuser=<player id>` opens the table as that test player (Studio's "express switch");
 *  - the debug panel runs `debug_<name>` through `bga.actions.performAction(name, args, {checkAction: false, lock: false})`;
 *  - a table is created from the lobby (Create), then started with "Express start" on /table?table=<id>&nr=true,
 *    which fills the seats with test players.
 * The specs need a running table of the game: STUDIO_TABLE=<table id> npm run studio:test
 */
export const GAME = 'mygamejj';

/** STUDIO_TABLE, or the last table made by `npm run studio:table` (scripts/studio-table.mjs). */
export function tableId(): number {
    const saved = path.join(STATE_DIR, 'table');
    const id = Number(process.env.STUDIO_TABLE || (fs.existsSync(saved) ? fs.readFileSync(saved, 'utf8').trim() : 0));
    test.skip(!id, 'Set STUDIO_TABLE=<table id> or run npm run studio:table (a running table on Studio)');
    return id;
}

export interface GameState {
    name: string;
    id: number;
    activePlayer: number | null;
    actionType: string | null;
    currentPlayer: number;
    players: number[];
    title: string;
}

/** The frame that runs the game (`window.gameui`). */
export async function gameFrame(page: Page): Promise<Frame> {
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
        const frame = page.frames().find(f => new RegExp(`/1/${GAME}\\?table=`).test(f.url()));
        if (frame) {
            return frame;
        }
        await page.waitForTimeout(250);
    }
    throw new Error(`No ${GAME} game frame on ${page.url()}`);
}

/**
 * Server (PHP) errors per page, read from the game's action responses: `/1/<game>/<game>/<action>.html` answers
 * `{"status": "0", "exception": "...", "error": "...", "expected": 0|1, "stack": "..."}` when the action throws.
 * `expected: 1` = a UserException (a message for the player), 0 = an unexpected error (a bug).
 */
export interface ServerError {
    action: string;
    exception: string;
    message: string;
    expected: boolean;
    stack: string;
}

interface ServerErrorWatch {
    errors: ServerError[];
    listeners: ((error: ServerError) => void)[];
}

const watches = new WeakMap<Page, ServerErrorWatch>();

/** Collects the server errors of a page (installed once per page); `onError` is called for every new one. */
export function watchServerErrors(page: Page, onError?: (error: ServerError) => void): ServerError[] {
    let watch = watches.get(page);
    if (!watch) {
        const created: ServerErrorWatch = {errors: [], listeners: []};
        watch = created;
        watches.set(page, created);
        const actionUrl = new RegExp(`/1/${GAME}/${GAME}/([A-Za-z_]+)\\.html`);
        page.on('response', async response => {
            const action = response.url().match(actionUrl)?.[1];
            if (!action) {
                return;
            }
            try {
                const body = JSON.parse(await response.text());
                if (String(body.status) !== '0' || !(body.exception || body.error)) {
                    return;
                }
                const error: ServerError = {
                    action,
                    exception: String(body.exception ?? 'Error'),
                    message: String(body.error ?? '').replace(/\s*\(reference: [^)]*\)/, ''),
                    expected: Number(body.expected) === 1,
                    // the game's own frames: the framework lines after them are noise
                    stack: String(body.stack ?? '').split('\n').filter(line => line.includes(`/games/${GAME}/`)).slice(0, 8).join('\n'),
                };
                created.errors.push(error);
                created.listeners.forEach(listener => listener(error));
            } catch {
                // not JSON (HTML pages) or the page closed
            }
        });
    }
    if (onError) {
        watch.listeners.push(onError);
    }
    return watch.errors;
}

export function formatServerError(error: ServerError): string {
    return `[server] ${error.action}: ${error.exception}${error.expected ? ' (expected)' : ''}: ${error.message}${error.stack ? `\n${error.stack}` : ''}`;
}

/**
 * Opens the table as `testUser` (default: the logged-in player) and waits until the game is set up. Returns the game
 * frame and the errors collected from now on: console / page errors and server (PHP) errors (`[server] ...`, with the
 * game's stack frames).
 */
export async function openTable(page: Page, table: number, testUser?: number): Promise<{game: Frame, errors: string[]}> {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    watchServerErrors(page, error => errors.push(formatServerError(error)));
    const user = testUser ? `&testuser=${testUser}` : '';
    await page.goto(`/1/${GAME}?table=${table}${user}`, {waitUntil: 'domcontentloaded'});
    return {game: await waitForGame(page), errors};
}

/** Reloads the page and returns the new game frame once the game is set up again. */
export async function reload(page: Page): Promise<Frame> {
    await page.reload({waitUntil: 'domcontentloaded'});
    return waitForGame(page);
}

export async function waitForGame(page: Page): Promise<Frame> {
    const game = await gameFrame(page);
    await game.waitForFunction(() => {
        const g = (window as any).gameui;
        return g?.gamedatas?.gamestate !== undefined && document.getElementById('mg-game') !== null;
    }, null, {timeout: 90_000});
    await settle(game);
    return game;
}

/** Waits until the game state and status bar stay unchanged for a moment (notifications done). */
export async function settle(game: Frame, quietMs = 1500) {
    let last = '';
    let stableSince = Date.now();
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
        const now = JSON.stringify(await readState(game));
        if (now !== last) {
            last = now;
            stableSince = Date.now();
        } else if (Date.now() - stableSince >= quietMs) {
            return;
        }
        await game.waitForTimeout(250);
    }
}

export async function readState(game: Frame): Promise<GameState> {
    return game.evaluate(() => {
        const g = (window as any).gameui;
        const state = g.gamedatas.gamestate;
        return {
            name: state.name,
            id: Number(state.id),
            activePlayer: state.active_player ? Number(state.active_player) : null,
            actionType: state.args?.action?.type ?? null,
            currentPlayer: Number(g.player_id),
            players: Object.keys(g.gamedatas.players).map(Number),
            title: (document.getElementById('pagemaintitletext')?.textContent ?? '').trim(),
        };
    });
}

/** The state args of the current state (e.g. `action.actionArgs`). */
export async function stateArgs<T = any>(game: Frame): Promise<T> {
    return game.evaluate(() => (window as any).gameui.gamedatas.gamestate.args);
}

/** Runs a debug function (DebugTrait `debug_<name>`) as the debug panel does; args are passed by parameter name. */
export async function debug(game: Frame, name: string, args: Record<string, unknown> = {}) {
    await perform(game, `debug_${name}`, args, {checkAction: false, lock: false});
}

/**
 * Sends a game action and waits for the state to settle. A rejected action throws with the server (PHP) error, e.g.
 * `actPerformAction: Bga\GameFramework\VisibleSystemException: Invalid points` + the game's stack frames.
 */
export async function perform(game: Frame, action: string, args: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
    const page = game.page();
    const server = watchServerErrors(page);
    const before = server.length;
    const rejected = await game.evaluate(async ([a, p, o]) => {
        try {
            await (window as any).gameui.bga.actions.performAction(a, p, o);
            return null;
        } catch (e) {
            return String((e as any)?.message || JSON.stringify(e));
        }
    }, [action, args, options] as const);
    if (rejected !== null) {
        // the response body is read asynchronously: give it a moment
        for (let i = 0; i < 30 && server.length <= before; i++) {
            await page.waitForTimeout(100);
        }
        const error = server.length > before ? server[server.length - 1] : null;
        throw new Error(error ? formatServerError(error) : `${action} was rejected: ${rejected}`);
    }
    await settle(game);
}

/** actPerformAction with the action's JSON input, as States/PlayerPerformAction.ts sends it. */
export async function performInput(game: Frame, input: Record<string, unknown>) {
    await perform(game, 'actPerformAction', {input: JSON.stringify(input)});
}

/**
 * Studio's debug buttons under the game (table view): Save 1-3 stores a checkpoint of the whole table, Load 1-3 restores
 * it. Use them to set up a situation once (debug helpers / moves) and return to it between tests, instead of
 * replaying everything. Returns the new game frame (Load reloads the game).
 */
export async function saveCheckpoint(page: Page, slot: 1 | 2 | 3 = 1) {
    await page.locator('a.bga-button', {hasText: new RegExp(`^\\s*Save ${slot}\\s*$`)}).click();
    await page.waitForTimeout(3000);
}

export async function loadCheckpoint(page: Page, slot: 1 | 2 | 3 = 1): Promise<Frame> {
    await page.locator('a.bga-button', {hasText: new RegExp(`^\\s*Load ${slot}\\s*$`)}).click();
    await page.waitForTimeout(3000);
    return waitForGame(page);
}

/** Reopens the table as the active player when it isn't the current one, so a spec can act for them. */
export async function asActivePlayer(page: Page, table: number, game: Frame): Promise<Frame> {
    const state = await readState(game);
    if (state.activePlayer && state.activePlayer !== state.currentPlayer) {
        return (await openTable(page, table, state.activePlayer)).game;
    }
    return game;
}

/**
 * GAME-SPECIFIC (adapt per game): makes one undoable choice in the current action, as a player would. The engine specs
 * (engine.spec.ts) use it to test undo / restart / reload / confirm generically. Add a branch per action type of the
 * game's first turn step; keep the generic Choose1Action / Choose2Action branch.
 */
export async function takeOneStep(game: Frame) {
    const {actionType} = await readState(game);
    const {action} = await stateArgs(game);
    switch (actionType) {
        case 'ExampleAction': // placeholder game
            return performInput(game, {points: action.actionArgs.points[0]});
        case 'Choose1Action':
        case 'Choose2Action':
            return performInput(game, {actionId: action.actionArgs.actions.find((a: any) => !a.disabled).id});
    }
    throw new Error(`takeOneStep: no step for action ${actionType} (add it in tests/studio/studio.ts)`);
}

/** Waits for the current action type (the server's state change can arrive after the action call returns). */
export async function expectAction(game: Frame, type: string, message = `action ${type}`) {
    await expect.poll(async () => (await readState(game)).actionType, {message, timeout: 30_000}).toBe(type);
}

/**
 * The stored table state from a fresh reload, to compare before / after (e.g. an undo must restore it exactly). Add the
 * game's gamedatas parts here (components with their location, counters, ...).
 */
export async function snapshot(page: Page): Promise<{game: Frame, data: unknown}> {
    const game = await reload(page);
    const data = await game.evaluate(() => {
        const d = (window as any).gameui.gamedatas;
        return {
            players: Object.values(d.players).map((p: any) => ({id: p.id, score: p.score})),
        };
    });
    return {game, data};
}

/**
 * Console / page errors, minus noise that is not from the game (checked by probing Studio):
 *  - "Uncaught null": the browser's harmless "ResizeObserver loop completed" warning, whose error object is null,
 *    re-raised by Studio's window.onerror (it comes and goes with layout timing);
 *  - play() / NotAllowedError: Studio's sounds when autoplay is blocked;
 *  - network / chat noise from Studio itself.
 */
export function gameErrors(errors: string[]): string[] {
    return errors.filter(e => e !== 'Uncaught null'
        && !/ResizeObserver loop|play\(\) failed|play\(\) request was interrupted|NotAllowedError|favicon|ERR_BLOCKED|Failed to load resource|webrtc|centrifuge|socket|tableview/i.test(e));
}

export function expectNoGameErrors(errors: string[]) {
    expect(gameErrors(errors), 'console / page errors').toEqual([]);
}
