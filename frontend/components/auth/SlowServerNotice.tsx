/** Explains a long wait while the free Render server wakes up (see useSlowRequest). */
export default function SlowServerNotice({ show }: { show: boolean }) {
  return (
    <p role="status" className="min-h-5 text-center text-xs text-ink-500">
      {show ? "The server is waking up. The first request can take up to a minute." : ""}
    </p>
  );
}
