import FilterBar from './FilterBar';
import SessionList from './SessionList';

/**
 * Left sidebar combining filters and session list
 */
export default function LeftSidebar() {
  return (
    <div className="left-sidebar-wrapper">
      <FilterBar />
      <div className="session-list-wrapper">
        <SessionList />
      </div>
    </div>
  );
}
