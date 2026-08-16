import { ReactNode } from 'react';

interface MainLayoutProps {
  leftSidebar?: ReactNode;
  rightSidebar?: ReactNode;
  children: ReactNode;
}

/**
 * Main three-column layout for the application
 * - Left: Session list (200-250px)
 * - Center: Conversation graph (flex-1)
 * - Right: Node detail panel (300-350px)
 */
export default function MainLayout({ leftSidebar, rightSidebar, children }: MainLayoutProps) {
  return (
    <div className="main-layout">
      {/* Left Sidebar */}
      {leftSidebar && <aside className="left-sidebar">{leftSidebar}</aside>}

      {/* Main Content Area */}
      <main className="main-content">{children}</main>

      {/* Right Sidebar */}
      {rightSidebar && <aside className="right-sidebar">{rightSidebar}</aside>}
    </div>
  );
}
