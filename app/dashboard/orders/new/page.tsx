import OrderFlow from '@/components/OrderFlow';
import { requireSession } from '@/lib/session';
import DashboardLayout from '../../DashboardLayout';
export default async function NewClientOrder() {
  const {client} = await requireSession();
  const portalSession = {client: {id: client.id, name: client.name, email: client.email, phone: client.phone, roles: client.roles}};
  return <DashboardLayout clientName={client.name}><OrderFlow portalSession={portalSession}/></DashboardLayout>;
}
