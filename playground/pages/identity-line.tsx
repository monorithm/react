// The page of the Identity line: the two variants, a person and an organization, a link, a long name, and a verified account.
import { IdentityLine } from '@monorithm/react/components/identity-line'

export const title = 'Identity line'
export const group = 'Display'

export default function IdentityLinePage() {
  return (
    <div className="flex max-w-80 flex-col items-start gap-6">
      <IdentityLine name="Alex Kim" handle="@alexkim" />
      <IdentityLine name="North Studio" handle="@northstudio" kind="organization" />
      <IdentityLine name="Sam Rivera" handle="@sam" href="#sam" />
      <IdentityLine name="Alex Kim" handle="Administrator" variant="stacked" />
      <IdentityLine name="North Studio" handle="24 members" kind="organization" variant="stacked" href="#studio" />
      <IdentityLine name="Alex Kim" handle="@a-very-long-handle-that-does-not-fit-on-the-line" />
      <IdentityLine name="Alex Kim" handle="@alexkim" verified />
      <IdentityLine name="North Studio" handle="Bags and baskets" kind="organization" variant="stacked" href="#verified" verified verifiedLabel="Verified seller" />
      <IdentityLine name="The North Studio for bags, baskets, and small furniture" handle="@northstudio" kind="organization" verified />
    </div>
  )
}
