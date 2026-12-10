import {expect, test} from '@playwright/test';
import {expectNoGameErrors, openTable, readState, reload, tableId} from './studio';

/**
 * A basic smoke test: the table loads as every player without errors, and a reload brings
 * back the same state and prompt. Read-only: no game action is sent.
 */
test.describe('smoke', () => {
    test('the table loads for every player without errors', async ({page}) => {
        const table = tableId();
        const {game} = await openTable(page, table);
        const {players} = await readState(game);
        expect(players.length).toBeGreaterThan(0);
        for (const player of players) {
            const opened = await openTable(page, table, player);
            await expect(opened.game.locator('#mg-game')).toBeVisible();
            expect((await readState(opened.game)).currentPlayer).toBe(player);
            expectNoGameErrors(opened.errors);
        }
    });

    test('a reload brings back the same state and prompt', async ({page}) => {
        const table = tableId();
        const first = await openTable(page, table);
        // view as the active player, so the prompt and its buttons are the ones that matter
        const viewer = (await readState(first.game)).activePlayer ?? (await readState(first.game)).currentPlayer;
        const {game, errors} = await openTable(page, table, viewer);
        const before = await readState(game);
        const buttons = await game.locator('#generalactions .bgabutton').allTextContents();

        const after = await reload(page);
        const state = await readState(after);
        expect(state.name).toBe(before.name);
        expect(state.activePlayer).toBe(before.activePlayer);
        expect(state.actionType).toBe(before.actionType);
        expect(state.title).toBe(before.title);
        expect(await after.locator('#generalactions .bgabutton').allTextContents()).toEqual(buttons);
        expectNoGameErrors(errors);
    });
});
