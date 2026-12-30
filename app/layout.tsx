import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import '@fontsource-variable/instrument-sans'
import './globals.css'
import { MobileNav, NavLink } from '@/components/client'
import { getUser } from '@/lib/auth'
import { logout } from '@/lib/actions/public'
import { SITE_NAME, SITE_URL } from '@/lib/util'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | Find Local Businesses Across NJ`, template: `%s | ${SITE_NAME}` },
  description: 'Find local professionals, discover services and connect directly with businesses in all 21 New Jersey counties.',
  openGraph: { siteName: SITE_NAME, type: 'website', locale: 'en_US', images: ['/og/_site'] },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#10264a', colorScheme: 'light' }

export default async function Root({ children }: { children: ReactNode }) {
  const user = await getUser()
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-head">
          <div className="wrap">
            <Link href="/" className="brand"><span className="brand-mark" aria-hidden>NJ</span><span>{SITE_NAME}</span></Link>
            <MobileNav>
              <NavLink href="/categories">Categories</NavLink>
              <NavLink href="/new-jersey">Towns and counties</NavLink>
              <NavLink href="/claim">For business owners</NavLink>
              {user ? (
                <>
                  <NavLink href={user.role === 'admin' ? '/admin' : '/dashboard'}>{user.role === 'admin' ? 'Admin' : 'Dashboard'}</NavLink>
                  <form action={logout}><button className="linkish">Log out</button></form>
                </>
              ) : <NavLink href="/login">Log in</NavLink>}
            </MobileNav>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-foot">
          <div className="wrap foot-grid">
            <div>
              <p className="foot-name">{SITE_NAME}</p>
              <p>Local businesses in all 21 New Jersey counties.</p>
            </div>
            <nav aria-label="Directory"><Link href="/categories">Categories</Link><Link href="/new-jersey">Towns and counties</Link><Link href="/search">All businesses</Link></nav>
            <nav aria-label="Business owners"><Link href="/claim">Claim your business</Link><Link href="/login">Owner login</Link><Link href="/contact">Update or remove a listing</Link></nav>
            <nav aria-label="About"><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
          </div>
        </footer>
      </body>
    </html>
  )
}
