import Link from 'next/link'

export const metadata = { title: 'Terms', alternates: { canonical: '/terms' } }

export default function Terms() {
  return (
    <div className="narrow text-page">
      <h1>Terms</h1>
      <h2>Using the directory</h2>
      <p>Listings are for general information. Details can change, so check with the business before you rely on them. A listing is not a recommendation, and we are not part of any agreement between you and a business.</p>
      <h2>Claiming a listing</h2>
      <p>Only an owner or authorized representative may claim a listing. You are responsible for what you publish, and it must be accurate and yours to use. We may edit or remove content that is misleading, unlawful or belongs to someone else.</p>
      <h2>Free listings and optional services</h2>
      <p>Listings are free to claim and keep. Any paid service is separate and optional, with its own agreement.</p>
      <h2>Corrections and removal</h2>
      <p>To correct or remove a listing, <Link href="/contact">contact us</Link>.</p>
    </div>
  )
}
