const roundName = (r, total) =>
  r === total ? 'Final' : r === total - 1 ? 'Semifinals' : r === total - 2 ? 'Quarterfinals' : `Round of ${2 ** (total - r + 1)}`

function Slot({ team, winnerId, done }) {
  if (!team) return <div className="b-slot empty">{done ? 'Bye' : 'TBD'}</div>
  const won = winnerId === team.id
  const lost = winnerId != null && !won
  return (
    <div className={'b-slot' + (won ? ' won' : '') + (lost ? ' lost' : '')} title={team.players}>
      <span className="b-name">{team.name}</span>
      {won && <span className="b-check" aria-label="winner">✓</span>}
    </div>
  )
}

/** Single-elimination bracket. Scrolls sideways on small screens. Pass onMatchClick to make matches editable. */
export default function Bracket({ bracket, onMatchClick }) {
  const { rounds, matches, champion } = bracket
  if (!rounds) return null
  const byRound = Array.from({ length: rounds }, (_, i) => matches.filter((m) => m.round === i + 1))
  const firstRoundCount = byRound[0].length

  return (
    <div className="bracket-wrap">
      {champion && (
        <div className="champion">
          <span className="trophy" aria-hidden="true">🏆</span>
          <div><div className="eyebrow">Champion</div><div className="champion-name">{champion.name}</div>
            {champion.name !== champion.players && <div className="muted small">{champion.players}</div>}</div>
        </div>
      )}
      <div className="bracket" style={{ '--rows': firstRoundCount }}>
        {byRound.map((list, i) => (
          <div key={i} className="b-round">
            <div className="b-round-title">{roundName(i + 1, rounds)}</div>
            <div className="b-matches">
              {list.map((m) => {
                const editable = onMatchClick && m.status !== 'BYE' && m.team1 && m.team2
                const Tag = editable ? 'button' : 'div'
                return (
                  <div key={m.id} className="b-cell">
                    <Tag type={editable ? 'button' : undefined} className={'b-match' + (editable ? ' editable' : '') + (m.status === 'BYE' ? ' bye' : '')}
                      onClick={editable ? () => onMatchClick(m) : undefined}>
                      <Slot team={m.team1} winnerId={m.winnerId} done={m.status === 'BYE'} />
                      <Slot team={m.team2} winnerId={m.winnerId} done={m.status === 'BYE'} />
                      {m.score && <div className="b-score">{m.score}</div>}
                      {editable && m.status !== 'DONE' && <div className="b-hint">Tap to record result</div>}
                    </Tag>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
