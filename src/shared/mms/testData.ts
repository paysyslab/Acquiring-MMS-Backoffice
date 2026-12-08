import { pipelineFor, reconcile, resolveProductCode, readValue, writeValue } from './onboarding'
import type { MerchantForm } from './workflow'
export function testSuffix(){return String(Date.now()).slice(-9)}
export function fillMerchantTestData(form: MerchantForm){
  const suffix=testSuffix()
  const schemes=form.schemes?.length?form.schemes:['RAAST-QR']
  const code=resolveProductCode(schemes,form.legacyPending)
  let next=reconcile({...form,schemes},code)
  const mobile='030'+suffix.slice(-8)
  const name=next.merchantName||'Anas Khan'
  const values:Record<string,string>={merchantName:name,dba:'Paysys',sicCode:'7371',merchantType:'Proximity',cnic:'00000-'+suffix.slice(-7)+'-1',cnicExpiry:'2031-12-31',cnicIssuance:'2021-01-01',contact:mobile,email:'anas.'+suffix+'@example.pk',signatory:name,signatoryNumber:mobile,limitType:'Micro',payee:name,branch:'0123',iban:'PK00BAHL'+suffix.padStart(16,'0'),revenue:'500000',city:'Karachi',settlement:'Instant',address:'Shahrah-e-Faisal, Karachi',aliasType:'TILL_CODE',legalEntity:'Sole Proprietor',status:'Active',mdrType:'Percentage',mdrValue:'1',gender:'Male',dob:'1990-01-01',placeOfBirth:'Karachi',establishedSince:'2020-01-01',website:'https://example.pk',premisesStatus:'Rented',residentialAddress:'Karachi, Pakistan',region:'South',outlets:'1',tills:'2',tidReq:'1',latitude:'24.86',longitude:'67.01',dailyTurnover:'20000',smsNotification:'Yes',contactPersonName:name,contactPersonNumber:mobile,altMobileSms:'No',bankName:'Bank AL Habib Limited',payeeBranch:'Karachi',paymentMode:'IBFT',payeeAddress:'Karachi, Pakistan',defaultMdr:'1.5',intlAllowed:'No',hoMdr:'0',bankCommission:'0.1',trxAmountLimit:'50000',autoSettlementTime:'18:00',occurence:'Daily',intervalMinutes:'60',paymentMethods:'Chip & PIN (EMV)|Contactless (NFC)'}
  for(let pass=0;pass<3;pass++){
    for(const a of pipelineFor(next,code).steps.flatMap(s=>s.fields)){
      if(a.readOnly||a.fetchFrom||['lookup','schemes','boolean','yesno'].includes(a.type)||readValue(next,a.key).trim())continue
      let v=values[a.key]||''
      if(a.type==='select'&&(!v||!a.options?.includes(v)))v=a.mandatory?(a.options?.find(x=>/bank al[- ]habib/i.test(x))||a.options?.[0]||''):''
      if(a.type==='paymentMethods'&&!v)v=a.options?.[0]||''
      if(v)next=writeValue(next,a.key,v)
    }
    next=reconcile(next,code)
  }
  return {form:next,code}
}
