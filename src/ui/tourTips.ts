/** Shared ids for the post-onboarding coach-mark tours. */
export const TOUR_START = 'tour-start';
export const TOUR_TIPS = [
  'tour-tap',
  'tour-shelf',
  'tour-boost',
  'tour-move',
  'tour-nav',
  'tour-shop',
  'tour-sprint',
  'tour-tasks',
  'tour-crew',
  'tour-more',
] as const;
export type TourTip = (typeof TOUR_TIPS)[number];
