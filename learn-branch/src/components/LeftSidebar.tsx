import FilterBar from './FilterBar';
import SessionList from './SessionList';

/**
 * Left sidebar combining filters and session list
 */
export default function LeftSidebar() {
  return (
    <div className="left-sidebar-wrapper">
      <div className="session-list-wrapper">
        <SessionList />
      </div>
      <details className="sidebar-filter-disclosure">
        <summary>筛选图谱节点</summary>
        <FilterBar />
      </details>
    </div>
  );
}
