'use client';
import {useRouter} from 'next/navigation';
export default function MonitoringRefresh(){const router=useRouter();return <button type="button" onClick={()=>router.refresh()} className="text-sm text-accent underline">Refresh monitoring</button>;}
