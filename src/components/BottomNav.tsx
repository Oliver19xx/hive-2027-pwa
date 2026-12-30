import { Disc3, BookmarkCheck, Users } from 'lucide-react';

export type ActiveTab = 'lineup' | 'mine' | 'group';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  myCount: number;
  memberCount: number;
}

export function BottomNav({ activeTab, onChangeTab, myCount, memberCount }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Hauptnavigation">
      <div className="bottom-nav-inner">
        <button
          type="button"
          className={`nav-btn ${activeTab === 'lineup' ? 'active' : ''}`}
          onClick={() => onChangeTab('lineup')}
        >
          <Disc3 size={20} />
          <span>Lineup</span>
        </button>

        <button
          type="button"
          className={`nav-btn ${activeTab === 'mine' ? 'active' : ''}`}
          onClick={() => onChangeTab('mine')}
        >
          <BookmarkCheck size={20} />
          {myCount > 0 && <span className="nav-badge">{myCount}</span>}
          <span>Meine</span>
        </button>

        <button
          type="button"
          className={`nav-btn ${activeTab === 'group' ? 'active' : ''}`}
          onClick={() => onChangeTab('group')}
        >
          <Users size={20} />
          {memberCount > 0 && <span className="nav-badge">{memberCount}</span>}
          <span>Team</span>
        </button>
      </div>
    </nav>
  );
}
