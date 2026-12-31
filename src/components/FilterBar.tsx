import { Search, X, Star } from 'lucide-react';
import type { Stage } from '../types/lineup';

interface FilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  stages: Stage[];
  selectedStage: string;
  onStageChange: (stageId: string) => void;
  onlyMarked: boolean;
  onToggleOnlyMarked: () => void;
}

export function FilterBar({
  search,
  onSearchChange,
  stages,
  selectedStage,
  onStageChange,
  onlyMarked,
  onToggleOnlyMarked,
}: FilterBarProps) {
  return (
    <div className="filter-bar">
      <div className="search-wrap">
        <Search size={16} className="search-icon" />
        <input
          type="search"
          className="search-input"
          placeholder="Artist oder Stage suchen…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Artists suchen"
        />
        {search && (
          <button
            type="button"
            className="search-clear"
            onClick={() => onSearchChange('')}
            aria-label="Suche leeren"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="chip-row" role="tablist" aria-label="Stages filtern">
        <button
          type="button"
          className={`chip ${selectedStage === 'all' ? 'active' : ''}`}
          onClick={() => onStageChange('all')}
        >
          Alle Stages
        </button>
        {stages.map((stage) => (
          <button
            key={stage.id}
            type="button"
            className={`chip ${selectedStage === stage.id ? 'active' : ''}`}
            onClick={() => onStageChange(stage.id)}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: selectedStage === stage.id ? '#09090b' : stage.accent,
              }}
            />
            {stage.name}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${onlyMarked ? 'active-orange' : ''}`}
          onClick={onToggleOnlyMarked}
        >
          <Star size={12} fill={onlyMarked ? '#09090b' : 'none'} />
          Nur markierte
        </button>
      </div>
    </div>
  );
}
