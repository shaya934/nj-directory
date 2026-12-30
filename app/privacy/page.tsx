import Link from 'next/link'

export const metadata = { title: 'Privacy', alternates: { canonical: '/privacy' } }

export default function Privacy() {
  return (
    <div className="narrow text-page">
      <h1>Privacy</h1>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Business listings:</strong> names, addresses, phone numbers and other business contact details, added by our team or by the owner.</li>
        <li><strong>Owner accounts:</strong> your name, email address and a scrambled form of your password that we cannot read.</li>
        <li><strong>Messages:</strong> what you type into a contact form. Messages sent from a business page are shared with that business.</li>
        <li><strong>Page counts:</strong> how many times a business page was viewed or its buttons were pressed.</li>
      </ul>
      <h2>Cookies</h2>
      <p>We use one cookie, and only to keep you logged in. We do not use advertising cookies. Business pages show a Google map, and Google may set its own cookies when the map loads.</p>
      <h2>Sharing</h2>
      <p>We do not sell personal information. Companies that host the site and send our email process data for us.</p>
      <h2>Your choices</h2>
      <p>You can ask us to correct or remove a listing, delete your account or stop contacting you. <Link href="/contact">Send us a message</Link>.</p>
    </div>
  )
}
