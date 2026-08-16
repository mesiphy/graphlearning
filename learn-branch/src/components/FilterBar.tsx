import { useUIStore } from '../stores/uiStore';

/**
 * Filter bar for controlling node visibility
 */
export default function FilterBar() {
  const { statusFilter, toggleStatusFilter, searchQuery, setSearchQuery, clearFilters } =
    useUIStore();

  const statusOptions = [
    { value: 'todo', label: '待学习', color: '#6b7280' },
    { value: 'exploring', label: '探索中', color: '#38bdf8' },
    { value: 'understood', label: '已理解', color: '#6ee7b7' },
    { value: 'uncertain', label: '存疑', color: '#fbbf24' },
  ] as const;

  const hasActiveFilters = statusFilter.length > 0 || searchQuery.length > 0;

  return (
    <div className="filter-bar">
      <div className="filter-section">
        <h4 className="filter-title">学习状态</h4>
        <div className="filter-checkboxes">
          {statusOptions.map((option) => (
            <label key={option.value} className="checkbox-label">
              <input
                type="checkbox"
                checked={statusFilter.includes(option.value)}
                onChange={() => toggleStatusFilter(option.value)}
                className="checkbox-input"
              />
              <span className="checkbox-indicator" style={{ borderColor: option.color }}>
                {statusFilter.includes(option.value) && <span className="checkbox-check">✓</span>}
              </span>
              <span className="checkbox-text">{option.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-section">
        <h4 className="filter-title">搜索</h4>
        <div className="search-box">
          <input
            type="text"
            placeholder="搜索问题或回答..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button className="search-clear" onClick={() => setSearchQuery('')} title="清除搜索">
              ✕
            </button>
          )}
        </div>
      </div>

      {hasActiveFilters && (
        <button className="clear-filters-button" onClick={clearFilters}>
          清除所有过滤
        </button>
      )}
    </div>
  );
}
