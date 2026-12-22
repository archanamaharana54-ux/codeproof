export default function Analytics({ list }) {
  const scored = list.filter((i) => i.score != null);
  const avg = (a) => (a.length ? (a.reduce((s, i) => s + i.score, 0) / a.length).toFixed(1) : "N/A");
  const people = {};
  [...list].sort((a, b) => a.created - b.created).forEach((i) => (people[i.candidate.trim().toLowerCase()] ||= []).push(i));
  return (
    <section>
      <div className="hint">
        <b>Interviews: {list.length} | Solved: {list.filter((i) => i.solved).length} | Average score: {avg(scored)}</b>
      </div>
      {Object.entries(people).map(([key, all]) => {
        const s = all.filter((i) => i.score != null);
        const change = s.length > 1 ? (s.at(-1).score - s[0].score).toFixed(1) : null;
        return (
          <div key={key} className="case">
            <b>{all[0].candidate}</b> <small>average {avg(s)}{change !== null && `, change ${change > 0 ? "+" : ""}${change}`}</small>
            {s.map((i) => (
              <div key={i.roomId}>
                <small>{new Date(i.created).toLocaleDateString()} · {i.title} · {i.score}/10</small>
                <meter min="0" max="10" value={i.score} style={{ width: "100%" }} />
              </div>
            ))}
          </div>
        );
      })}
      <small>Scores appear after you click Scorecard in an interview. Candidates are matched by name.</small>
    </section>
  );
}
