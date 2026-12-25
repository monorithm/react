// The page of the Identity line: the two variants, a person and an organization, a link, and a long name.
import { IdentityLine } from '@monorithm/react/components/identity-line'

export const title = 'Identity line'
export const group = 'Display'

export default function IdentityLinePage() {
  return (
    <div className="flex max-w-80 flex-col items-start gap-6">
      <IdentityLine name="Ama Mensah" handle="@amamensah" />
      <IdentityLine name="North Studio" handle="@northstudio" kind="organization" />
      <IdentityLine name="Sam Rivera" handle="@sam" href="#sam" />
      <IdentityLine name="Ama Mensah" handle="Administrator" variant="stacked" />
      <IdentityLine name="North Studio" handle="24 members" kind="organization" variant="stacked" href="#studio" />
      <IdentityLine name="Ama Mensah" handle="@a-very-long-handle-that-does-not-fit-on-the-line" />
    </div>
  )
}
