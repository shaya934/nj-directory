'use client'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="narrow section stack">
      <h1>This page did not load</h1>
      <p className="lede">Something went wrong on our side. Trying again usually fixes it.</p>
      <button className="btn btn-teal" onClick={reset}>Try again</button>
    </div>
  )
}
