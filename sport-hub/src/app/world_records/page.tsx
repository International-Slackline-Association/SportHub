import Link from 'next/link';
import type { Metadata } from 'next'
import PageLayout from '@ui/PageLayout'
import { Button } from '@slacklineinternational/onsight/react';
import { randomS3Image } from '@utils/images'
import { getWorldRecords, getWorldFirsts } from '@lib/data-services'
import { auth } from '@lib/auth'
import WorldRecordsPageContent from './components/WorldRecordsPageContent'

export const metadata: Metadata = {
  title: 'SportHub - Records & Firsts',
}

const CLAIM_PATH = '/world_records/claim';
const SIGN_IN_TO_CLAIM_PATH = `/auth/signin?callbackUrl=${encodeURIComponent(CLAIM_PATH)}`;

export default async function Page() {
  const [worldRecords, worldFirsts, session] = await Promise.all([
    getWorldRecords(),
    getWorldFirsts(),
    auth(),
  ]);

  return (
    <PageLayout title="Records & Firsts" heroImage={randomS3Image('WORLD_RECORDS')}>
      {/* Claiming needs an account: signed-out visitors see the same button,
          which takes them to sign in (or sign up) and then on to the claim form. */}
      <section className="flex gap-3 flex-wrap items-center">
        {session?.user ? (
          <>
            <Button as={Link} href={CLAIM_PATH} variant="primary">Claim World Record or World First</Button>
            <Button as={Link} href="/world_records/my-claims" variant="secondary">My Claims</Button>
          </>
        ) : (
          <>
            <Button as={Link} href={SIGN_IN_TO_CLAIM_PATH} variant="primary">Claim World Record or World First</Button>
            <span className="text-sm text-muted">Sign in or create an account to submit a claim.</span>
          </>
        )}
      </section>
      <section>
        <WorldRecordsPageContent worldRecords={worldRecords} worldFirsts={worldFirsts} />
      </section>
    </PageLayout>
  )
}