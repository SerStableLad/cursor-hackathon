import Card from '../components/ui/card'
import Button from '../components/ui/button'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'

export default function SettingsPage() {
  const purge = useMutation(api.purge.purge)
  async function onDelete() {
    // Simple confirm; in production, show a typed prompt
    const ok = window.confirm('Delete your account and purge all data? This cannot be undone.')
    if (!ok) return
    try { await purge({}) } catch {}
    // After purge, sign the user out or redirect home
    window.location.href = '/'
  }
  return (
    <div className="max-w-3xl mx-auto p-6 flex flex-col gap-6">
      <Card>
        <Card.Header>
          <h2 className="text-xl">Account & Settings</h2>
        </Card.Header>
        <Card.Body>
          <div className="flex flex-col gap-4">
            <div>
              <label className="label-sage">Disclaimer</label>
              <p className="help-sage">Entertainment-only; not medical/financial/psychological advice.</p>
              <div className="mt-2">
                <Button disabled variant="secondary">Accept Disclaimer</Button>
              </div>
            </div>
            <div>
              <label className="label-sage">Delete Account</label>
              <p className="help-sage">This will purge your data immediately.</p>
              <div className="mt-2">
                <Button variant="ghost" onClick={() => void onDelete()}>Delete Account</Button>
              </div>
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}
