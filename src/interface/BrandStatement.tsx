/** Two statements share one place; which is shown follows `data-state` on the root element. */
export function BrandStatement({ awake }: { awake: boolean }) {
  return (
    <div className="statement">
      <p className="statement-first rise" style={{ '--at': '1.85s' } as React.CSSProperties}>
        <span className="before" aria-hidden={awake}>get to know your body.</span>
        <span className="after" aria-hidden={!awake}>there&rsquo;s more to you.</span>
      </p>
      <p className="statement-second rise" style={{ '--at': '2.1s' } as React.CSSProperties}>go all in.</p>
      <p className="visually-hidden" role="status">{awake ? 'awakened. there’s more to you. go all in.' : ''}</p>
    </div>
  );
}
