const LOG = [
  { at: "03:11", code: "200", note: "98 ms" },
  { at: "03:12", code: "Timeout", note: "10 s", bad: true },
  { at: "03:13", code: "200", note: "second check, 112 ms" },
  { at: "03:14", code: "200", note: "101 ms" },
  { at: "03:15", code: "200", note: "97 ms" },
];

export function Night() {
  return (
    <section className="night" aria-labelledby="night-title">
      <div className="wrap split split--art">
        <div className="stack">
          <h2 id="night-title">Sleep through false alarms</h2>
          <p className="lead">A site is marked down only after two checks in a row fail, so a hiccup at 3 in the morning stays a line in the log.</p>
        </div>
        <div className="log" data-motion aria-label="Check log for northlane.studio, last night">
          <p className="log__head">
            <b>northlane.studio</b>
            <small>Check log, last night</small>
          </p>
          <ol>
            {LOG.map((line) => (
              <li key={line.at + line.code} className={line.bad ? "is-bad" : undefined}>
                <time>{line.at}</time>
                <span className="log__code">{line.code}</span>
                <span>{line.note}</span>
              </li>
            ))}
          </ol>
          <p className="log__foot">No alert sent. One check failed, the second passed.</p>
        </div>
      </div>
    </section>
  );
}
