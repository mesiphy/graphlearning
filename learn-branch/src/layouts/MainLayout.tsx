import { ReactNode } from 'react';

interface MainLayoutProps {
  leftSidebar?: ReactNode;
  rightSidebar?: ReactNode;
  children: ReactNode;
  detailFirst?: boolean;
  graphCollapsed?: boolean;
  focusMode?: boolean;
}

/**
 * Main three-column layout for the application
 * - Left: Session list (200-250px)
 * The session detail variant prioritizes reading in the center and keeps the
 * graph as a compact navigation rail on the right.
 */
export default function MainLayout({
  leftSidebar,
  rightSidebar,
  children,
  detailFirst = false,
  graphCollapsed = false,
  focusMode = false,
}: MainLayoutProps) {
  const className = [
    'main-layout',
    detailFirst ? 'detail-first' : '',
    graphCollapsed ? 'graph-collapsed' : '',
    focusMode ? 'focus-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      {leftSidebar && <aside className="left-sidebar">{leftSidebar}</aside>}
      <main className="main-content">{children}</main>
      {rightSidebar && <aside className="right-sidebar">{rightSidebar}</aside>}
    </div>
  );
}
