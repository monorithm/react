import { useEffect, useState } from 'react'
import { Button } from '@monorithm/react/components/button'
import { ProgressBar, Skeleton, SkeletonShape, Spinner } from '@monorithm/react/components/progress'
import { Section } from '../section'

export const title = 'Progress'
export const group = 'Feedback'

export default function ProgressPage() {
  const [value, setValue] = useState(20)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (value >= 100) return
    const timer = setTimeout(() => setValue((v) => Math.min(100, v + 4)), 400)
    return () => clearTimeout(timer)
  }, [value])
  return (
    <>
      <Section title="Bar" column>
        <ProgressBar label="Uploading 3 photos" value={value} resultLabel="Uploaded" />
        <ProgressBar label="Uploading a file" value={96} max={240} valueText="96 of 240 KB" />
        <ProgressBar label="Preparing the export" />
        <Button size="sm" className="self-start" onClick={() => setValue(0)}>
          Start again
        </Button>
      </Section>
      <Section title="Spinner">
        <Spinner label="Saving" />
      </Section>
      <Section title="Skeleton" column>
        <Skeleton
          label="Loading the profile"
          resultLabel="1 profile"
          loading={loading}
          shapes={
            <div className="flex items-center gap-(--mono-space-3)">
              <SkeletonShape kind="media" radius="full" className="size-(--mono-size-avatar-md)" />
              <div className="flex flex-1 flex-col gap-(--mono-space-2)">
                <SkeletonShape className="w-1/2" />
                <SkeletonShape className="w-3/4" />
              </div>
            </div>
          }
        >
          <p>The profile is ready.</p>
        </Skeleton>
        <Button size="sm" className="self-start" onClick={() => setLoading((v) => !v)}>
          {loading ? 'Show the content' : 'Show the skeleton'}
        </Button>
      </Section>
    </>
  )
}
