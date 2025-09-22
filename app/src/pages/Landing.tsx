import Button from '../components/ui/button'

export default function Landing({ navigate }: { navigate: (path: string) => void }) {
  return (
    <main role="main" className="p-8 max-w-3xl mx-auto">
      <section className="card-sage p-8">
        <div className="flex items-center gap-3 mb-6">
          <img src="/theSage.png" alt="Sage" className="logo-sage" />
          <h1 className="text-2xl" style={{ fontFamily: 'var(--font-sage-heading)' }}>Sage</h1>
        </div>
        <p className="mb-6" style={{ lineHeight: 1.6 }}>
          A calm, privacy-first BaZi & Feng Shui coach. Begin with your details to compute a derived chart locally — your raw inputs never leave this device.
        </p>
        <Button onClick={() => navigate('/onboarding')} aria-label="Begin onboarding">
          Begin Onboarding
        </Button>
      </section>
    </main>
  )
}

