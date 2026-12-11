/**
 * room-fit.ts — minimum room dimensions per launch monitor, in feet.
 *
 * Extracted from the /launch-monitor-room-checker/ page in Sprint M so the page
 * and the downloadable checklist read the SAME numbers. This is the lesson the
 * compression PDF taught the hard way: that file once carried its own copy of
 * the ball prices, the page's data moved, and the site's best-converting asset
 * shipped figures that contradicted the page it came from. One source, imported.
 *
 * behindBall is the clearance needed BEHIND the ball for the sensor — it is the
 * number that decides whether a short garage works, and the one buyers miss.
 */
export interface RoomFit {
  name: string;
  type: string;
  minCeiling: number;
  minDepth: number;
  behindBall: number;
  affiliateKey: string;
  reviewSlug: string;
  whyFits: string;
  tradeoff: string;
  skipIf: string;
}

export const ROOM_FIT: RoomFit[] = [
  {
    name: 'Garmin Approach R10', type: 'Doppler Radar', minCeiling: 7.5, minDepth: 14, behindBall: 8,
    affiliateKey: 'garmin-approach-r10', reviewSlug: '/garmin-approach-r10-review/',
    whyFits: 'Radar sits behind you — works in the lowest ceilings of any monitor we tested.',
    tradeoff: 'Spin data is calculated, not measured directly. Less precise on wedge shots.',
    skipIf: 'you need exact spin numbers for club fitting or advanced practice',
  },
  {
    name: 'Rapsodo MLM2Pro', type: 'Camera + Doppler', minCeiling: 8, minDepth: 12, behindBall: 3,
    affiliateKey: 'rapsodo-mlm2pro', reviewSlug: '/rapsodo-mlm2pro-review/',
    whyFits: 'Only 3 feet of space behind the ball needed — best for short rooms.',
    tradeoff: 'Requires your phone as the display. Direct sunlight can interfere outdoors.',
    skipIf: 'you want a standalone device that works without your phone',
  },
  {
    name: 'FlightScope Mevo+', type: 'Doppler Radar', minCeiling: 8, minDepth: 16, behindBall: 8,
    affiliateKey: 'flightscope-mevo-plus', reviewSlug: '/mevo-plus-review/',
    whyFits: 'Handles low ceilings well — radar tech does not care about overhead clearance as much.',
    tradeoff: 'Needs the most total depth (16 ft). Not ideal for tight garages.',
    skipIf: 'your room is under 16 feet deep — the Mevo+ needs the most space of any monitor here',
  },
  {
    name: 'SkyTrak+', type: 'Photometric', minCeiling: 8.5, minDepth: 12, behindBall: 0,
    affiliateKey: 'skytrak-plus', reviewSlug: '/skytrak-plus-review/',
    whyFits: 'Camera beside the ball means zero space needed behind you. Great for short rooms.',
    tradeoff: 'Needs more ceiling height. Primarily an indoor device — outdoor use is limited.',
    skipIf: 'you primarily practice outdoors — the SkyTrak+ struggles in bright sunlight',
  },
  {
    name: 'Bushnell Launch Pro', type: 'Photometric', minCeiling: 8.5, minDepth: 12, behindBall: 0,
    affiliateKey: 'bushnell-launch-pro', reviewSlug: '/bushnell-launch-pro-review/',
    whyFits: 'Tour-level accuracy with the same compact footprint as SkyTrak+.',
    tradeoff: 'Most expensive option. Data quality exceeds what most weekend golfers need.',
    skipIf: 'budget is a concern — a $499 Garmin R10 gives weekend golfers 90% of the useful data',
  },
  {
    name: 'Garmin Approach R50', type: 'Dual Doppler', minCeiling: 7.5, minDepth: 14, behindBall: 8,
    affiliateKey: 'garmin-approach-r50', reviewSlug: '/garmin-approach-r50-review/',
    whyFits: 'Same low-ceiling advantage as the R10 with improved spin accuracy.',
    tradeoff: 'Costs $250 more than the R10. The upgrade is in data quality, not space requirements.',
    skipIf: 'you are new to launch monitors — start with the R10 and upgrade later if you want more data',
  },
];
