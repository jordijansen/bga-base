declare namespace BgaAutofit {
    interface AutofitSettings {
        scaleStep?: number;
        minScale?: number;
    }
    interface AutofitWithObserverSettings extends AutofitSettings {
        rootElement?: HTMLElement;
    }
    /**
     * Auto-scale the content of divs with a `bga-autofit` class. Those divs should have a fixed width and height.
     * @param settings settings, width default : { scaleStep: 0.05, minScale: 0.1 }
     */
    function init(settings?: AutofitWithObserverSettings): void;
}