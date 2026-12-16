// Check mark for the done buttons. Always rendered; CSS draws the stroke in when the button has .on.
export function Check() {
  return (
    <svg className="chk" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
    </svg>
  );
}
