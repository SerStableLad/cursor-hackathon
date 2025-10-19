import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import { pushPath } from '@/lib/navigation'

export default function DashboardPage() {
  return (
    <div className="max-w-3xl mx-auto p-6 flex flex-col gap-6">
      <Card>
        <Card.Header>
          <h2 className="text-xl">Daily Planner Has Moved</h2>
        </Card.Header>
        <Card.Body className="flex flex-col gap-4">
          <p className="help-sage">
            The streamlined v3 experience now lives on the Forecast timeline. Head there to review your 12-week Zi Wei insights
            and seed daily tasks with provenance.
          </p>
          <div>
            <Button
              variant="secondary"
              onClick={() => {
                const succeeded = pushPath('/forecast', { state: {} })
                if (!succeeded) window.location.href = '/forecast'
              }}
            >
              Go to Forecast
            </Button>
          </div>
        </Card.Body>
      </Card>
    </div>
  )
}
