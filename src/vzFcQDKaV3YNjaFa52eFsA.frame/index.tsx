import React, {useState} from 'react'
import {type Campaign} from '../shared/mms/data'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { PageHeader, DataTable, Status, Button, Modal } from '../shared/mms/ui'
import { useCampaigns } from '../shared/mms/workflow'
import { CampaignForm } from './components/CampaignForm'
import { CampaignTagging } from './components/CampaignTagging'
import { ViewCampaign } from './components/ViewCampaign'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function DiscountManagement(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'discount', props.onNavigate)
  const [campaigns] = useCampaigns()
  const [review,setReview]=useState<Campaign|null>(null)
  return (
    <Shell screen={screen} onNavigate={nav} onLogout={props.onLogout}>
      {screen === 'create-campaign' && (
        <>
          <PageHeader group="Discount Management" title="Create Campaign" />
          <CampaignForm key="create" initialStep={(props.formStep ?? args.formStep) - 1} onDone={() => nav('view-campaign')} />
        </>
      )}
      {screen === 'campaign-tagging' && <CampaignTagging />}
      {screen === 'view-campaign' && <ViewCampaign />}
      {screen === 'campaign-returned' && (
        <>
          <PageHeader group="Discount Management" title="Campaign Returned" />
          <DataTable title="Returned Campaigns" rows={campaigns.filter((c) => c.status === 'Returned')} rowKey={(r) => r.code} minWidth={760} emptyText="No returned campaigns"
            columns={[{key:'code',label:'Code'},{key:'operation',label:'Operation',render:r=>r.operation==='Add'?'CREATE CAMPAIGN':r.operation??'CREATE CAMPAIGN'},{key:'checkerComment',label:'Comment'},{key:'a',label:'Action',render:r=><Button size="sm" variant="outline" onClick={()=>setReview(r)}>Review</Button>}]}
          />
          <Modal open={!!review} title="Review Campaign" width="max-w-5xl" onClose={()=>setReview(null)}>{review&&<CampaignForm key={review.code} returned={review} onDone={()=>setReview(null)}/>}</Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'create-campaign',
  formStep: 1,
}

export const argTypes = {
  screen: { control: 'select', options: ['create-campaign', 'campaign-tagging', 'view-campaign', 'campaign-returned'] },
  formStep: { control: 'radio', options: [1, 2] },
}
