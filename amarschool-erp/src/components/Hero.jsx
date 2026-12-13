import React from 'react'

/* Shared "BunonPrep-style" hero: gradient panel + copy + live card on the right.
   Everything rendered here comes from the database — no placeholder numbers. */
export default function Hero({ pill, lines, accent, bullets, actions, card, compact }) {
  return (
    <section className={'hero' + (compact ? ' hero-compact' : '')}>
      <div className="hero-copy">
        {pill && <span className="hero-pill"><i className="dot" />{pill}</span>}
        <h1 className="hero-title">
          {accent && <em>{accent}</em>}
          {lines.map((l) => <span key={l}>{l}</span>)}
        </h1>
        {bullets?.length > 0 && (
          <ul className="hero-list">
            {bullets.map((b) => (
              <li key={b.t}>
                <span className="hero-ico">{b.i}</span>
                <span>{b.t}</span>
              </li>
            ))}
          </ul>
        )}
        {actions && <div className="hero-actions">{actions}</div>}
      </div>
      {card && <div className="hero-card">{card}</div>}
    </section>
  )
}
