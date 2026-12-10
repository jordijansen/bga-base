export class TooltipManager {

    private tooltips = {};
    private _displayedTooltip = null;

    public addCustomTooltip(id, html, config: {delay?: number, midSize?: boolean, forceRecreate?: boolean}) {
        config = Object.assign(
            {
                delay: 400,
                midSize: false,
                forceRecreate: true,
            },
            config
        );

        // Handle dynamic content out of the box
        let getContent = () => {
            let content = typeof html === 'function' ? html() : html;
            return content;
        };

        if (this.tooltips[id] && !config.forceRecreate) {
            this.tooltips[id].getContent = getContent;
            return;
        }

        // @ts-ignore
        let tooltip = new dijit.Tooltip({
            //        connectId: [id],
            getContent,
            showDelay: config.delay,
        });
        this.tooltips[id] = tooltip;

        // tooltip.clickCallback = (evt) => {
        //     if (tooltip.showTimeout != null) clearTimeout(tooltip.showTimeout);
        //     tooltip.close();
        // };
        // dojo.connect($(id), 'click', tooltip.clickCallback.bind(this));

        tooltip.showTimeout = null;
        tooltip.hoverCallback = (evt) => {
            evt.stopPropagation();
            if (tooltip.showTimeout != null) clearTimeout(tooltip.showTimeout);

            tooltip.showTimeout = setTimeout(() => {
                if ($(id)) {
                    tooltip.open($(id));
                    this._displayedTooltip = tooltip;
                }
            }, config.delay);
        };
        dojo.connect($(id), 'mouseenter', tooltip.hoverCallback.bind(this));

        dojo.connect($(id), 'mouseleave', (evt) => {
            evt.stopPropagation();
            tooltip.close();
            this._displayedTooltip = null;
            if (tooltip.showTimeout != null) clearTimeout(tooltip.showTimeout);
        });
    }

    public closeCurrentTooltip() {
        if (this._displayedTooltip == null) return;
        else {
            this._displayedTooltip.close();
            this._displayedTooltip = null;
        }
    }
}