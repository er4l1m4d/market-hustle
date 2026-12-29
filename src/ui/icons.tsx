/** Line icons for the wooden buttons and the bottom bar. */
function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export const MenuIcon = () => <Icon d="M4 7h16M4 12h16M4 17h16" />;
export const CityIcon = () => <Icon d="M3 21V9l6-4v16M9 21h12V11l-6-3-6 3M13 14h4M13 17h4" />;
export const ShopIcon = () => <Icon d="M4 10l2-6h12l2 6M4 10v10h16V10M4 10h16M10 20v-6h4v6" />;
export const SprintIcon = () => <Icon d="M13 3L5 14h6l-1 7 8-11h-6z" />;
export const TasksIcon = () => <Icon d="M6 4h12v17H6zM9 9h6M9 13h6M9 17h3" />;
export const CrewIcon = () => <Icon d="M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c1-5 4-7 8-7s7 2 8 7" />;
