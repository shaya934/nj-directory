import Link from 'next/link'
import { SITE_NAME } from '@/lib/util'

export const metadata = { title: 'About', description: 'How the directory works and how businesses are added.', alternates: { canonical: '/about' } }

export default function About() {
  return (
    <div className="narrow text-page">
      <h1>About {SITE_NAME}</h1>
      <p className="lede">A free directory of local businesses in all 21 New Jersey counties.</p>
      <h2>How businesses are added</h2>
      <p>Our team adds each business by hand and creates its page. We then invite the owner to claim it, check the details and take over managing it.</p>
      <h2>What the labels mean</h2>
      <ul>
        <li><strong>Contact details confirmed:</strong> we checked the phone number or email with the business.</li>
        <li><strong>Owner verified:</strong> the owner or manager proved they control the business&rsquo;s contact details and now manages the page.</li>
        <li><strong>No label:</strong> the business has not confirmed its page yet.</li>
      </ul>
      <h2>What it costs</h2>
      <p>Listings are free to claim and keep. We also offer optional services to business owners. Buying one is never required and does not change a listing.</p>
      <h2>Corrections</h2>
      <p>If something is wrong, or you would like a listing removed, <Link href="/contact">tell us</Link>.</p>
    </div>
  )
}
