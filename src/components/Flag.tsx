// Singapore flag (inline SVG, no image file needed).
export function Flag({ className = "flag" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 30 20" role="img" aria-label="Singapore flag">
      <rect width="30" height="10" fill="#EF3340" />
      <rect y="10" width="30" height="10" fill="#fff" />
      <circle cx="7" cy="5" r="3.4" fill="#fff" />
      <circle cx="8.3" cy="5" r="3.1" fill="#EF3340" />
      {[[11, 2.4], [13.4, 4.2], [12.5, 7], [9.5, 7], [8.6, 4.2]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.62" fill="#fff" />
      ))}
    </svg>
  );
}
