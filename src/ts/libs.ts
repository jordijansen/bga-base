// The lib typings (root *.d.ts) declare global namespaces, see the BGA docs for ESM libs.
const BgaAnimations: typeof globalThis.BgaAnimations = await globalThis.importEsmLib('bga-animations', '1.x');
const BgaCards: typeof globalThis.BgaCards = await globalThis.importEsmLib('bga-cards', '1.x');
const BgaDice: typeof globalThis.BgaDice = await globalThis.importEsmLib('bga-dice', '1.x');
const BgaAutofit: typeof globalThis.BgaAutofit = await globalThis.importEsmLib('bga-autofit', '1.x');
const BgaJumpTo: typeof globalThis.BgaJumpTo = await globalThis.importEsmLib('bga-jump-to', '1.x');
const BgaZoom: typeof globalThis.BgaZoom = await globalThis.importEsmLib('bga-zoom', '1.x');
const BgaScoreSheet: typeof globalThis.BgaScoreSheet = await globalThis.importEsmLib('bga-score-sheet', '1.x');

export { BgaAnimations, BgaCards, BgaDice, BgaAutofit, BgaJumpTo, BgaZoom, BgaScoreSheet };
