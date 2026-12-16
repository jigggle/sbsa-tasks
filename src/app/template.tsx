// Re-mounts on route change so panels and rows replay their entrance (CSS in globals.css).
// No opacity or filter on .page itself: that would make it a backdrop root and kill the panels' blur.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page">{children}</div>;
}
