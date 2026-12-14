import {PlayerPerformActionStart} from "./States/PlayerPerformActionStart";
import {PlayerPerformActionConfirm} from "./States/PlayerPerformActionConfirm";
import {PlayerPerformAction} from "./States/PlayerPerformAction";
import {BgaAnimations, BgaAutofit, BgaJumpTo, BgaZoom} from "./libs";
import {NotificationManager} from "./Managers/NotificationManager";
import {TooltipManager} from "./Managers/TooltipManager";
import {PileManager} from "./Managers/PileManager";
import {ScoreSheet} from "./UI/ScoreSheet";

export class Game {

    public bga: Bga<MyGamePlayer, MyGameGamedatas>;
    public gamedatas: MyGameGamedatas;

    // MANAGERS
    private notificationManager: NotificationManager;
    public tooltipManager: TooltipManager;
    /** Face-down decks (bga-cards Deck with the built-in counter). */
    public pileManager: PileManager;
    public animationManager: InstanceType<typeof BgaAnimations.Manager>;

    // UI
    public scoreSheet: ScoreSheet;

    constructor(bga: Bga<MyGamePlayer, MyGameGamedatas>) {
        this.bga = bga;

        this.bga.states.register('PlayerPerformActionStart', new PlayerPerformActionStart(this, this.bga));
        this.bga.states.register('PlayerPerformAction', new PlayerPerformAction(this, this.bga));
        this.bga.states.register('PlayerPerformActionConfirm', new PlayerPerformActionConfirm(this, this.bga));
    }

    public setup(gamedatas: MyGameGamedatas) {
        this.gamedatas = gamedatas;
        console.log('Received Gamedatas: {}', gamedatas)

        this.bga.gameArea.getElement().insertAdjacentHTML('afterbegin', `
            <div id="mg-game">
                <div id="jj-current-action-area" class="whiteblock"></div>
            </div>
        `)

        // MANAGERS
        this.animationManager = new BgaAnimations.Manager({
            animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
            duration: this.getAnimationDuration()
        });
        this.notificationManager = new NotificationManager(this);
        this.tooltipManager = new TooltipManager();
        this.pileManager = new PileManager(this);

        // UI
        this.scoreSheet = new ScoreSheet(this);

        // jump-to links, in display order
        new BgaJumpTo.Manager({
            localStorageFoldedKey: 'mg-jump-to-folded',
            entries: [
                ...BgaJumpTo.BgaPlayerEntries(this.bga, {}),
            ],
        });

        // scales text in .bga-autofit elements to fit their box
        BgaAutofit.init();

        this.setupNotifications();

        new BgaZoom.Manager({
            element: document.getElementById('mg-game')!,
            zoomControls: {
                color: 'black',
            },
            localStorageZoomKey: 'mg-zoom-key',
            // mobile: zooms out to fit narrow screens. Auto zoom picks the highest level at which expectedWidth fits
            autoZoom: {
                expectedWidth: 740,
                minZoomLevel: 0.375,
            },
            zoomLevels: [0.375, 0.4375, 0.5, 0.5625, 0.625, 0.6875, 0.75, 0.8125, 0.875, 0.9375, 1, 1.125, 1.250, 1.375, 1.5]
        });
    }

    public setupNotifications() {
        console.log('Setup notifications!');

        this.bga.notifications.setupPromiseNotifications({
            prefix: 'notif_',
            minDuration: this.getAnimationDuration(),
            minDurationNoText: 1,
            handlers: [this.notificationManager],
            logger: console.log,
            ignoreNotifications: ['updateAutoPlay'],
            onStart: (notifName, msg, args) => {
                this.tooltipManager.closeCurrentTooltip();
                if (msg === null || msg === '') {
                    // @ts-ignore
                    this.animationManager.animationSettings.duration = 10;
                }
                $('gameaction_status').innerHTML = msg;
                $('pagemaintitletext').innerHTML = msg;
            },
            onEnd: (notifName, msg, args) => {
                // @ts-ignore
                this.animationManager.animationSettings.duration = this.getAnimationDuration();
                this.bga.gameui.updatePageTitle();
            }
        });
    }

    /** Turns log args into icons / bold names. Translate names here (`_()`), as the args are HTML afterwards. */
    public bgaFormatText(log, args) {
        try {
            if (log && args && !args.processed) {
                args.processed = true;
                if (args.card_name) {
                    args.card_name = `<b>${_(args.card_name)}</b>`;
                }
            }
        } catch (e) {
            console.error(log, args, "Exception thrown", e.stack);
        }
        return {log, args};
    }

    // UTILS
    private getAnimationDuration() {
        const prefValue = Number(this.bga.userPreferences.get(104));
        let duration = 50;
        if (prefValue === 2) {
            duration = 400;
        } else if (prefValue === 3) {
            duration = 800;
        } else if (prefValue === 4) {
            duration = 1200;
        } else if (prefValue === 5) {
            duration = 1600;
        } else if (prefValue === 6) {
            duration = 2000;
        }
        return duration;
    }

    private isAskForConfirmation() {
        return this.bga.userPreferences.get(105) === 1;
    }

    public wrapInConfirm(runnable: () => void, message: string = _("If you take this action, you won't be able to undo past this step."), cancelHandler: () => void = () => {}) {
        if (this.isAskForConfirmation()) {
            this.bga.dialogs.confirmation(message).then(result => {
                if (result) {
                    runnable();
                } else {
                    cancelHandler();
                }
            })
        } else {
            runnable();
        }
    }
}
