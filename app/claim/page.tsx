import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MessageForm } from '@/components/ui'
import { getBusiness, strings } from '@/lib/data'

type P = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export const metadata: Metadata = {
  title: 'Claim your business',
  description: 'Is your New Jersey business listed? Claim your complimentary profile to confirm your information and manage your page.',
  alternates: { canonical: '/claim' },
}

export default async function ClaimStart({ searchParams }: P) {
  const { code, business } = strings(await searchParams)
  if (code) redirect('/claim/' + encodeURIComponent(code.trim().toUpperCase().split('/').pop()!))
  const found = business ? await getBusiness(business) : undefined
  const b = found?.published ? found : undefined
  return (
    <div className="narrow section stack">
      <h1>{b ? `Claim ${b.name}` : 'Claim your business'}</h1>
      <p className="lede">Claiming is free. You confirm your details, prove you run the business, and then manage the page yourself.</p>
      <section className="panel">
        <h2>I have an invitation</h2>
        <p>Open the link we sent you, or enter the code at the end of it.</p>
        <form className="form" action="/claim">
          <label>Claim code<input name="code" required autoCapitalize="characters" autoComplete="off" /></label>
          <button className="btn btn-teal">Continue</button>
        </form>
      </section>
      <section className="panel">
        <h2>I need an invitation</h2>
        <p>Tell us which business is yours. We will send the claim link to the contact details on the listing.</p>
        <MessageForm key={b?.id} kind="claim" business={b?.id} button="Request my claim link" prompt={b ? 'Your role at the business' : 'Business name, town and your role'} />
      </section>
    </div>
  )
}
