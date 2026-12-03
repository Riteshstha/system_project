// GET /api/orders/[id] - Get order detail (Public for tracking)
import { NextResponse } from 'next/server';
import { currentSession } from '@/lib/session';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      select: { id: true, status: true, createdAt: true, updatedAt: true, package: { select: { name: true, category: true, description: true, billingCycle: true, priceCents: true } }, totalCents: true, currency: true, selectionJson: true, clientId: true, clientName: true, clientEmail: true, clientPhone: true, notes: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Return limited fields for public tracking if needed,
    // but here we return most info since it's targeted by ID.
    const session = await currentSession();
    if (!session || (session.client.id !== order.clientId && !session.client.roles.split(',').map(r => r.trim()).includes('ADMIN'))) return NextResponse.json({ order: { id: order.id, status: order.status, createdAt: order.createdAt, updatedAt: order.updatedAt, package: order.package, totalCents: order.totalCents, currency: order.currency, selectionJson: '{}', clientName: '', clientEmail: '', clientPhone: null, notes: null } });
    return NextResponse.json({ order });
  } catch (e) {
    console.error('Fetch order failed', e);
    return NextResponse.json({ error: 'Could not fetch order' }, { status: 500 });
  }
}
