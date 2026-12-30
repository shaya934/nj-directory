import { MessageForm } from '@/components/ui'

export const metadata = { title: 'Contact', description: 'Ask a question, correct a listing or have one removed.', alternates: { canonical: '/contact' } }

export default function Contact() {
  return (
    <div className="narrow section stack">
      <h1>Contact us</h1>
      <p className="lede">Ask a question, correct a listing or ask us to remove one. Include the business name and town so we can find it.</p>
      <div className="panel"><MessageForm kind="contact" /></div>
    </div>
  )
}
