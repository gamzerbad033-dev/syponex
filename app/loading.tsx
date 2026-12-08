import { BrandLogo } from '@/components/brand/brand-logo'

export default function Loading() {
  return <div role="status" aria-label="Loading Syponex" className="grid min-h-[55svh] place-items-center bg-background">
    <div aria-hidden="true" className="grid justify-items-center gap-5">
      <BrandLogo href={null}/>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-emerald-500/15">
        <span className="syponex-loading-bar block h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-600 to-lime-400"/>
      </div>
    </div>
  </div>
}
