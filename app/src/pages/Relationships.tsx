import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { useMutation, useQuery } from 'convex/react'
import Card from '@/components/ui/card'
import Button from '@/components/ui/button'
import Input, { FormField } from '@/components/ui/input'
import Select from '@/components/ui/select'
import RelationshipsGraph from '@/components/relationships/RelationshipsGraph'
import {
  useRelationshipsGraphStore,
  selectSelectedNode,
  SELF_NODE_ID,
  type RelationshipNodeInput,
  type CompatibilityNarrative,
} from '@/stores/relationshipsGraph'
import { api } from '../../convex/_generated/api'

type RelationshipRecord = {
  _id: string
  name: string
  relationType: string
  pairHash: string
  compatibilityNarrative: CompatibilityNarrative
  prompt?: string
}

const RELATIONSHIP_TYPES = [
  { value: 'romantic', label: 'Romantic' },
  { value: 'family', label: 'Family' },
  { value: 'friend', label: 'Friend' },
  { value: 'co-worker', label: 'Co-worker' },
]

export default function RelationshipsPage() {
  const relationships = useQuery(api.relationships.list) as RelationshipRecord[] | undefined
  const upsert = useMutation(api.relationships.upsert)
  const remove = useMutation(api.relationships.remove)

  const setNodes = useRelationshipsGraphStore((state) => state.setNodes)
  const selectedNode = useRelationshipsGraphStore(selectSelectedNode)

  const [submitting, setSubmitting] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!relationships) return
    const nodes: RelationshipNodeInput[] = [
      {
        id: SELF_NODE_ID,
        name: 'You',
        relationType: 'you',
        pairHash: SELF_NODE_ID,
        narrative: { synergy: [], conflict: [] },
        isSelf: true,
      },
      ...relationships.map((relationship) => ({
        id: relationship._id,
        name: relationship.name,
        relationType: relationship.relationType,
        pairHash: relationship.pairHash,
        narrative: relationship.compatibilityNarrative,
      })),
    ]
    setNodes(nodes)
  }, [relationships, setNodes])

  const [form, setForm] = useState({
    name: '',
    birthdate: '',
    relationType: RELATIONSHIP_TYPES[0]?.value ?? 'friend',
  })

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.name || !form.birthdate) {
      setError('Please provide a name and birthdate to generate compatibility guidance.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await upsert({
        name: form.name.trim(),
        birthdate: form.birthdate,
        relationType: form.relationType,
      })
      setForm((prev) => ({ ...prev, name: '', birthdate: '' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save relationship right now.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemove = async () => {
    if (!selectedNode) return
    setRemoving(true)
    setError(null)
    try {
      await remove({ id: selectedNode.id })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove this relationship at the moment.')
    } finally {
      setRemoving(false)
    }
  }

  const synergy = useMemo(() => selectedNode?.narrative.synergy ?? [], [selectedNode])
  const conflict = useMemo(() => selectedNode?.narrative.conflict ?? [], [selectedNode])

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Relationships Graph</h1>
        <p className="max-w-3xl text-sm text-[color:var(--color-sage-stone)]">
          Map up to twenty of your closest connections. Sage regenerates narratives whenever details change so you can keep
          synergy bright and conflict cues grounded.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <section>
          <RelationshipsGraph />
        </section>
        <aside className="relationship-detail-card" data-testid="relationship-detail">
          {selectedNode ? (
            <>
              <h2>{selectedNode.name}</h2>
              <p className="text-sm font-medium uppercase tracking-[0.08em] text-[color:var(--color-sage-jade)]">
                {selectedNode.relationType}
              </p>

              <section>
                <h3 className="text-base font-semibold">Synergy Highlights</h3>
                <ul data-testid="synergy-list">
                  {synergy.map((item) => (
                    <li key={`${item.title}-${item.action}`}>
                      <strong>{item.title}:</strong> {item.insight} <em>{item.action}</em>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="text-base font-semibold">Conflict Safeguards</h3>
                <ul data-testid="conflict-list">
                  {conflict.map((item) => (
                    <li key={`${item.title}-${item.action}`}>
                      <strong>{item.title}:</strong> {item.insight} <em>{item.action}</em>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="mt-6 flex gap-3">
                <Button variant="secondary" onClick={handleRemove} disabled={removing || !selectedNode}>
                  {removing ? 'Removing…' : 'Remove'}
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <h2>No relationship selected</h2>
              <p className="text-sm text-[color:var(--color-sage-stone)]">
                Add someone new or use the keyboard arrows to explore your graph.
              </p>
            </div>
          )}
        </aside>
      </div>

      <Card>
        <Card.Header>Add a connection</Card.Header>
        <Card.Body>
          <form className="grid gap-4 md:grid-cols-4" onSubmit={handleSubmit}>
            <FormField
              label="Name"
              input={
                <Input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Ada Lovelace"
                  required
                />
              }
            />
            <FormField
              label="Birthdate"
              input={
                <Input
                  type="date"
                  name="birthdate"
                  value={form.birthdate}
                  onChange={handleChange}
                  required
                />
              }
            />
            <Select label="Relationship Type" name="relationType" value={form.relationType} onChange={handleChange}>
              {RELATIONSHIP_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <div className="flex items-end">
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? 'Saving…' : 'Save Relationship'}
              </Button>
            </div>
          </form>
          {error ? <p className="mt-3 text-sm text-[color:var(--color-sage-red)]">{error}</p> : null}
        </Card.Body>
      </Card>
    </div>
  )
}
