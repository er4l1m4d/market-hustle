/** Shared ids for the post-onboarding coach-mark tour. */
export const TOUR_START = 'tour-start';
export const TOUR_TIPS = ['tour-tap', 'tour-shelf', 'tour-boost', 'tour-move', 'tour-nav'] as const;
export type TourTip = (typeof TOUR_TIPS)[number];
