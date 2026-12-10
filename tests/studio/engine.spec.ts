import {expect, Frame, Page, test} from '@playwright/test';
import {asActivePlayer, debug, expectAction, expectNoGameErrors, openTable, perform, readState, reload, snapshot, stateArgs, tableId, takeOneStep} from './studio';

/**
 * Generic action-engine specs (critical paths only; Studio specs are slow): Undo / Restart restore the table, Confirm
 * ends the turn, zombie moves play the game to the final score sheet. They work for every game built on bga-base; per
 * game only `takeOneStep` in studio.ts is adapted. CHANGES THE TABLE and ends the game: run with `npm run studio:run`
 * (fresh table, stopped afterwards).
 */
test.describe.configure({mode: 'serial'});

const TURN_STATES = ['PlayerPerformActionStart', 'PlayerPerformAction', 'PlayerPerformActionConfirm'];

/** Opens the table as the active player, at the start of a turn (nothing to undo). */
async function atTurnStart(page: Page): Promise<{game: Frame, errors: string[]}> {
    const table = tableId();
    let {game, errors} = await openTable(page, table);
    test.skip((await readState(game)).id === 99, 'The game has ended: run on a fresh table (npm run studio:run)');
    game = await asActivePlayer(page, table, game);
    if ((await readState(game)).name === 'PlayerPerformActionConfirm') {
        await perform(game, 'actUndoAll');
    }
    expect(TURN_STATES, 'a player turn in the action engine').toContain((await readState(game)).name);
    return {game, errors};
}

test('Undo and Restart restore the table; Confirm ends the turn', async ({page}) => {
    const {errors} = await atTurnStart(page);
    const before = await snapshot(page);
    const start = await readState(before.game);
    let game = before.game;

    // Undo
    await takeOneStep(game);
    await expect(game.locator('.jj-undo-button').first(), 'an Undo button after a step').toBeVisible();
    await perform(game, 'actUndoLast');
    let now = await snapshot(page);
    expect(now.data, 'Undo restores the table').toEqual(before.data);
    expect((await readState(now.game)).actionType, 'Undo returns to the same action').toBe(start.actionType);

    // Restart (also checks a reload mid-turn keeps the prompt)
    game = now.game;
    await takeOneStep(game);
    const midTitle = (await readState(game)).title;
    game = await reload(page);
    expect((await readState(game)).title, 'a reload mid-turn keeps the prompt').toBe(midTitle);
    await perform(game, 'actUndoAll');
    now = await snapshot(page);
    expect(now.data, 'Restart restores the table').toEqual(before.data);

    // Confirm
    game = now.game;
    for (let i = 0; i < 10 && (await readState(game)).name !== 'PlayerPerformActionConfirm'; i++) {
        await takeOneStep(game);
    }
    expect((await readState(game)).name, 'the Confirm step').toBe('PlayerPerformActionConfirm');
    const beforeConfirm = await snapshot(page);
    await perform(beforeConfirm.game, 'actConfirmActions');
    now = await snapshot(page);
    expect(now.data, 'Confirm keeps the steps').toEqual(beforeConfirm.data);
    const next = await readState(now.game);
    expect(next.id === 99 || next.activePlayer !== start.activePlayer || next.players.length === 1,
        'the next player (or the end of the game)').toBe(true);
    await expect(now.game.locator('.jj-undo-button'), 'nothing to undo after Confirm').toHaveCount(0);
    expectNoGameErrors(errors);
});

/** Score of a player from a fresh reload. */
async function score(page: Page, playerId: number): Promise<number> {
    const {data} = await snapshot(page);
    return Number((data as any).players.find((p: any) => Number(p.id) === playerId).score);
}

/** Enters the action of the given type from the action choice (PlayerPerformActionStart). */
async function enterAction(game: Frame, type: string) {
    const state = await readState(game);
    expect(state.name, `choose ${type}`).toBe('PlayerPerformActionStart');
    const {actions} = await stateArgs(game);
    const action = actions.find((a: any) => a.type === type);
    expect(action, `${type} is offered`).toBeTruthy();
    await perform(game, 'actEnterAction', {actionId: action.id});
}

test('free actions (panel, use, undo) and a hand-over to another player and back', async ({page}) => {
    const table = tableId();
    let {game, errors} = await atTurnStart(page);
    const turnPlayer = (await readState(game)).activePlayer!;
    test.skip((await readState(game)).players.length < 2, 'The hand-over needs 2 players');

    // the free actions panel: one toggle in the status bar, the free actions in the panel under it
    await expect(game.locator('.jj-free-actions-toggle'), 'a "Free actions (2)" toggle').toBeVisible();
    await expect(game.locator('#jj-free-actions button'), 'two free actions in the panel').toHaveCount(2);

    // a free action, then Undo: it is available again
    const before = await score(page, turnPlayer);
    game = await asActivePlayer(page, table, await reload(page));
    await perform(game, 'actExampleBonus');
    expect(await score(page, turnPlayer), 'the bonus point').toBe(before + 1);
    game = await asActivePlayer(page, table, await reload(page));
    expect((await stateArgs(game)).canExampleBonus, 'once per turn').toBe(false);
    await perform(game, 'actUndoLast');
    expect(await score(page, turnPlayer), 'Undo takes the bonus back').toBe(before);
    game = await asActivePlayer(page, table, await reload(page));
    expect((await stateArgs(game)).canExampleBonus, 'available again after Undo').toBe(true);

    // hand-over: the next player scores, then the turn comes back (ChangeActivePlayerAction both ways)
    await perform(game, 'actExampleHandOver');
    await enterAction(game, 'ChangeActivePlayerAction');
    game = await asActivePlayer(page, table, (await openTable(page, table)).game);
    const other = (await readState(game)).activePlayer!;
    expect(other, 'the next player is active').not.toBe(turnPlayer);
    await expectAction(game, 'ExampleAction');
    expect((await stateArgs(game)).canExampleBonus, 'no free actions on another player\'s turn').toBe(false);
    const otherBefore = await score(page, other);
    game = await asActivePlayer(page, table, await reload(page));
    await takeOneStep(game);
    await enterAction(game, 'ChangeActivePlayerAction');
    expect(await score(page, other), 'the next player scored').toBeGreaterThan(otherBefore);

    game = await asActivePlayer(page, table, (await openTable(page, table)).game);
    expect((await readState(game)).activePlayer, 'back to the turn player').toBe(turnPlayer);
    await expectAction(game, 'ExampleAction');

    // finish the turn
    await takeOneStep(game);
    expect((await readState(game)).name).toBe('PlayerPerformActionConfirm');
    await perform(game, 'actConfirmActions');
    expectNoGameErrors(errors);
});

test('zombie moves play the game to the end, with the final score sheet', async ({page}) => {
    test.setTimeout(300_000);
    const {game, errors} = await atTurnStart(page);
    let state = await readState(game);
    for (let round = 0; round < 20 && state.id !== 99; round++) {
        await debug(game, 'playZombieMoves', {moves: 20});
        state = await readState(game);
    }
    expect(state.id, 'the game ended (state 99)').toBe(99);

    const ended = await reload(page);
    await expect(ended.locator('#mg-score-sheet-wrapper'), 'the score sheet is shown').toBeVisible();
    expect(await ended.evaluate(() => (window as any).gameui.gamedatas.scores), 'gamedatas.scores').not.toBeNull();
    expectNoGameErrors(errors);
});
