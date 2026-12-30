import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="narrow section stack">
      <h1>We could not find that page</h1>
      <p className="lede">The listing may have been removed, or the address may have a typo.</p>
      <div className="row"><Link className="btn btn-teal" href="/search">See all businesses</Link><Link className="btn btn-line" href="/">Go to the homepage</Link></div>
    </div>
  )
}
