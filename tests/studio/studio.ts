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
 * Opens the table as `testUser` (default: the logged-in player) and waits until the game is set up. Returns the game
 * frame and the console / page errors collected from now on.
 */
export async function openTable(page: Page, table: number, testUser?: number): Promise<{game: Frame, errors: string[]}> {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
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
    await game.evaluate(async ([fn, a]) => {
        await (window as any).gameui.bga.actions.performAction(`debug_${fn}`, a, {checkAction: false, lock: false});
    }, [name, args] as const);
    await settle(game);
}

/** Sends a game action and waits for the state to settle. */
export async function perform(game: Frame, action: string, args: Record<string, unknown> = {}) {
    await game.evaluate(async ([a, p]) => {
        await (window as any).gameui.bga.actions.performAction(a, p);
    }, [action, args] as const);
    await settle(game);
}

/** actPerformAction with the action's JSON input, as States/PlayerPerformAction.ts sends it. */
export async function performInput(game: Frame, input: Record<string, unknown>) {
    await perform(game, 'actPerformAction', {input: JSON.stringify(input)});
}

/** Reopens the table as the active player when it isn't the current one, so a spec can act for them. */
export async function asActivePlayer(page: Page, table: number, game: Frame): Promise<Frame> {
    const state = await readState(game);
    if (state.activePlayer && state.activePlayer !== state.currentPlayer) {
        return (await openTable(page, table, state.activePlayer)).game;
    }
    return game;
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
        && !/ResizeObserver loop|play\(\) failed|NotAllowedError|favicon|ERR_BLOCKED|Failed to load resource|webrtc|centrifuge|socket|tableview/i.test(e));
}

export function expectNoGameErrors(errors: string[]) {
    expect(gameErrors(errors), 'console / page errors').toEqual([]);
}
